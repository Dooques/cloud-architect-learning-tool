import http.server
import socketserver
import webbrowser
import os
import json
import threading
from http import HTTPStatus

PORT = int(os.environ.get("PORT", 8000))
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

# Global Game State
GAME_STATE = {
    "question": None, # { text, options, correctAnswerIndex }
    "status": "waiting", # waiting, voting, revealed
    "votes": {}, # { "user_id": "0" }
    "vote_counts": { "0": 0, "1": 0, "2": 0, "3": 0 },
    "players": {}, # { "user_id": timestamp }
    "host_id": None, # Track who is the host
    "broadcast": None # Synchronized message
}

STATE_LOCK = threading.RLock()

def prune_players():
    import time
    now = time.time()
    with STATE_LOCK:
        # Prune players
        to_remove = [uid for uid, ts in GAME_STATE["players"].items() if now - ts > 5]
        for uid in to_remove:
            del GAME_STATE["players"][uid]
        
        # Prune host if they are inactive
        if GAME_STATE["host_id"] and GAME_STATE["host_id"] not in GAME_STATE["players"]:
            print(f"DEBUG: Host {GAME_STATE['host_id']} timed out.")
            GAME_STATE["host_id"] = None

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIRECTORY, **kwargs)

    def do_GET(self):
        if self.path.startswith('/api/state'):
            import time
            from urllib.parse import urlparse, parse_qs
            query = parse_qs(urlparse(self.path).query)
            user_id = query.get('userId', [None])[0]
            
            with STATE_LOCK:
                if user_id:
                    GAME_STATE["players"][user_id] = time.time()
                    print(f"DEBUG: Registered player {user_id}")
                
                prune_players()
                
                # Full deep copy for safety during serialization
                resp_state = json.loads(json.dumps(GAME_STATE))
                resp_state["total_players"] = len(GAME_STATE["players"])
                if len(GAME_STATE["players"]) > 0:
                    print(f"DEBUG: Active players: {list(GAME_STATE['players'].keys())}")
            
            self.send_response(HTTPStatus.OK)
            self.send_header('Content-type', 'application/json')
            self.end_headers()
            self.wfile.write(json.dumps(resp_state).encode('utf-8'))
        else:
            super().do_GET()

    def do_POST(self):
        length = int(self.headers.get('content-length', 0))
        body = self.rfile.read(length)
        data = json.loads(body) if body else {}

        with STATE_LOCK:
            if self.path == '/api/host':
                # Host updates question
                GAME_STATE["question"] = data.get("question")
                GAME_STATE["status"] = "voting"
                GAME_STATE["votes"] = {}
                GAME_STATE["vote_counts"] = { "0": 0, "1": 0, "2": 0, "3": 0 }
                GAME_STATE["broadcast"] = None # Clear broadcast when question starts
                print("DEBUG: Host started quiz")
                
                self.send_response(HTTPStatus.OK)
                self.end_headers()
                self.wfile.write(b'{"status": "ok"}')

            elif self.path == '/api/broadcast':
                # Global broadcast
                msg = data.get("message")
                with STATE_LOCK:
                    GAME_STATE["broadcast"] = msg
                print(f"DEBUG: Global broadcast: {msg}")
                self.send_response(HTTPStatus.OK)
                self.end_headers()
                self.wfile.write(b'{"status": "ok"}')

            elif self.path == '/api/vote':
                # Player votes
                user_id = data.get("userId")
                vote_idx = str(data.get("voteIndex")) # "0", "1", "2", "3"
                
                if GAME_STATE["status"] == "voting":
                    with STATE_LOCK:
                        GAME_STATE["votes"][user_id] = vote_idx
                        # Recalculate counts
                        counts = { "0": 0, "1": 0, "2": 0, "3": 0 }
                        for v in GAME_STATE["votes"].values():
                            if v in counts:
                                counts[v] += 1
                        GAME_STATE["vote_counts"] = counts
                
                is_host = (user_id == GAME_STATE["host_id"])
                print(f"DEBUG: Player {user_id} voted for {vote_idx} (Is Host: {is_host})")
                
                self.send_response(HTTPStatus.OK)
                self.end_headers()
                self.wfile.write(json.dumps({"status": "ok", "counts": GAME_STATE["vote_counts"]}).encode('utf-8'))

            elif self.path == '/api/reveal':
                # Host reveals answer
                GAME_STATE["status"] = "revealed"
                print("DEBUG: Answer revealed")
                self.send_response(HTTPStatus.OK)
                self.end_headers()
                self.wfile.write(b'{"status": "revealed"}')

            elif self.path == '/api/register_host':
                # Register a unique host
                user_id = data.get("userId")
                with STATE_LOCK:
                    if GAME_STATE["host_id"] is None or GAME_STATE["host_id"] == user_id:
                        GAME_STATE["host_id"] = user_id
                        print(f"DEBUG: Host registered: {user_id}")
                        self.send_response(HTTPStatus.OK)
                        self.end_headers()
                        self.wfile.write(b'{"status": "ok"}')
                    else:
                        print(f"DEBUG: Host registration denied for {user_id} (Already hosted by {GAME_STATE['host_id']})")
                        self.send_response(HTTPStatus.FORBIDDEN)
                        self.end_headers()
                        self.wfile.write(b'{"status": "busy", "hostId": "' + GAME_STATE["host_id"].encode('utf-8') + b'"}')

            elif self.path == '/api/reset':
                # Reset state (but keep host)
                GAME_STATE["question"] = None
                GAME_STATE["status"] = "waiting"
                GAME_STATE["votes"] = {}
                GAME_STATE["vote_counts"] = { "0": 0, "1": 0, "2": 0, "3": 0 }
                # Do NOT clear players or host_id here, as that kicks the current session
                print("DEBUG: Game state reset (session preserved)")
                self.send_response(HTTPStatus.OK)
                self.end_headers()
                self.wfile.write(b'{"status": "reset"}')
                
            else:
                self.send_error(HTTPStatus.NOT_FOUND)

def run_server():
    socketserver.TCPServer.allow_reuse_address = True
    # Use ThreadingTCPServer for concurrent requests
    with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), Handler) as httpd:
        print(f"Serving HTTP on http://0.0.0.0:{PORT}")
        print("Press Ctrl+C to stop the server.")
        
        # Only open browser if NOT running in Docker/Cloud
        if os.environ.get("K_SERVICE") is None and os.environ.get("DOCKER_ENV") is None:
            webbrowser.open(f"http://localhost:{PORT}")
        
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")

if __name__ == "__main__":
    run_server()
