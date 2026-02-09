import * as CONST from './core/constants.js';
import * as STATE from './core/state.js';
import * as SPEECH from './modules/speech.js';
import * as MULTIPLAYER from './modules/multiplayer.js';
import * as QUIZ from './modules/quiz.js';
import * as REVIEW from './modules/review.js';

console.log("App Module Loading...");

// --- Initialization ---
async function init() {
    console.log("Initializing App...");
    try {
        // Decouple Multiplayer from Quiz
        MULTIPLAYER.setAnswerHandler(QUIZ.handleAnswer);
        console.log("Multiplayer handler set.");

        await QUIZ.loadQuestions();
        console.log("Questions loaded.");

        SPEECH.initSpeech();
        console.log("Speech initialized.");

        // Initial UI Sync
        STATE.updateScoreUI(CONST.scoreDisplay);
        console.log("UI synced.");

        // Attach listeners after init is successful
        attachEventListeners();
        console.log("Event listeners attached.");

        // Start polling for host availability early
        MULTIPLAYER.pollGameState();

    } catch (error) {
        console.error("CRITICAL INITIALIZATION ERROR:", error);
    }
}

// --- High Level Transitions ---
function startGame() {
    if (STATE.questions.length === 0) {
        alert("Questions not loaded yet!");
        return;
    }

    if (CONST.startMutedChk) {
        STATE.setIsMuted(CONST.startMutedChk.checked);
        CONST.muteBtn.textContent = STATE.isMuted ? "🔇" : "🔊";
    }

    if (CONST.quizSettingsMount && CONST.settingsContainer) {
        CONST.quizSettingsMount.appendChild(CONST.settingsContainer);
    }

    console.log("Starting game. Mode:", STATE.gameMode, "Muted:", STATE.isMuted);

    if (STATE.gameMode === 'host') {
        fetch('/api/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: "Ok, let's get started!" })
        });
    }

    SPEECH.speak("Ok, let's get started!", () => {
        QUIZ.showRandomQuestion();
        CONST.startScreen.classList.remove('active');

        setTimeout(() => {
            CONST.startScreen.classList.add('hidden');
            CONST.quizScreen.classList.remove('hidden');
            setTimeout(() => CONST.quizScreen.classList.add('active'), 50);
        }, 300);
    });

    // Visual cleanup of start screen
    if (CONST.startScreen) {
        CONST.startScreen.classList.remove('hidden');
        CONST.startScreen.classList.add('active');
        Array.from(CONST.startScreen.children).forEach(child => {
            if (child.id !== 'big-message' && !child.classList.contains('background-animation')) {
                child.style.display = 'none';
            }
        });
    }

    if (CONST.bigMessage) {
        CONST.bigMessage.classList.remove('hidden');
        CONST.bigMessage.style.display = 'block';
    }
}

// --- Event Listeners ---
function attachEventListeners() {
    console.log("Attaching event listeners...");

    // Navigation & Global Actions
    if (CONST.startBtn) CONST.startBtn.onclick = () => {
        console.log("Start Button Clicked");
        STATE.setGameMode('single');
        startGame();
    };

    if (CONST.nextBtn) CONST.nextBtn.onclick = () => {
        QUIZ.showRandomQuestion();
    };

    // Multiplayer
    if (CONST.hostBtn) {
        CONST.hostBtn.onclick = () => {
            console.log("Host Button Clicked");

            // Feature: Register host on server
            fetch('/api/register_host', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId: STATE.userId })
            })
                .then(r => {
                    if (r.ok) {
                        STATE.setGameMode('host');
                        CONST.startScreen.classList.remove('active');
                        CONST.startScreen.classList.add('hidden');
                        CONST.waitingRoom.classList.remove('hidden');
                        CONST.waitingRoom.classList.add('active');

                        // Reset game state for the new session
                        fetch('/api/reset', { method: 'POST' });
                    } else {
                        r.json().then(data => {
                            const hostTag = data.hostId ? `(ID: ${data.hostId})` : "";
                            alert(`Someone else is already hosting! ${hostTag}`);
                        }).catch(() => {
                            alert("Someone else is already hosting!");
                        });
                    }
                })
                .catch(e => {
                    console.error("Host registration failed:", e);
                    alert("Could not connect to server to host.");
                });
        };
    }

    if (CONST.beginSessionBtn) {
        CONST.beginSessionBtn.onclick = () => {
            CONST.waitingRoom.classList.remove('active');
            CONST.waitingRoom.classList.add('hidden');
            startGame();
        };
    }

    if (CONST.joinBtn) {
        CONST.joinBtn.onclick = () => {
            console.log("Join Button Clicked");
            STATE.setGameMode('player');
            CONST.startScreen.classList.remove('active');
            CONST.startScreen.classList.add('hidden');
            CONST.playerView.classList.remove('hidden');
            CONST.playerView.classList.add('active');
            MULTIPLAYER.pollGameState();
        };
    }

    if (CONST.acceptVoteBtn) CONST.acceptVoteBtn.onclick = MULTIPLAYER.acceptVote;

    if (CONST.playerRetryBtn) {
        CONST.playerRetryBtn.onclick = () => {
            CONST.playerRetryBtn.classList.add('hidden');
            CONST.playerStatus.textContent = "Retrying... ⏳";
        };
    }

    // Audio Controls
    if (CONST.pauseBtn) CONST.pauseBtn.onclick = SPEECH.togglePause;
    if (CONST.replayBtn) CONST.replayBtn.onclick = SPEECH.replay;
    if (CONST.muteBtn) CONST.muteBtn.onclick = SPEECH.toggleMute;
    if (CONST.testVoiceBtn) CONST.testVoiceBtn.onclick = SPEECH.testVoice;

    if (CONST.startMutedChk) {
        CONST.startMutedChk.onchange = (e) => {
            STATE.setIsMuted(e.target.checked);
            CONST.muteBtn.textContent = STATE.isMuted ? "🔇" : "🔊";
            if (STATE.isMuted) SPEECH.stopSpeaking();
        };
    }

    // Review & History
    if (CONST.reviewToggle) CONST.reviewToggle.onclick = REVIEW.toggleReview;
    if (CONST.closeReviewBtn) CONST.closeReviewBtn.onclick = REVIEW.toggleReview;
    if (CONST.exportBtn) CONST.exportBtn.onclick = REVIEW.exportToCSV;
    if (CONST.resetHistoryBtn) CONST.resetHistoryBtn.onclick = REVIEW.resetHistory;
    if (CONST.resetProgressBtn) CONST.resetProgressBtn.onclick = REVIEW.resetHistory;

    // Settings
    if (CONST.settingsToggle) {
        CONST.settingsToggle.onclick = () => {
            if (CONST.quizSettingsMount) {
                CONST.quizSettingsMount.classList.toggle('hidden');
            }
            if (CONST.revisionScreen) {
                CONST.revisionScreen.classList.add('hidden');
            }
        };
    }

    if (CONST.appTitle) {
        CONST.appTitle.style.cursor = 'pointer';
        CONST.appTitle.onclick = () => {
            if (CONST.revisionScreen && !CONST.revisionScreen.classList.contains('hidden')) {
                REVIEW.toggleReview();
            }
        };
    }
}

// Initialize the app when the DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
