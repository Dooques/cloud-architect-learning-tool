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
        // Initial setup
        MULTIPLAYER.setAnswerHandler(QUIZ.handleAnswer);
        await QUIZ.loadQuestions();
        SPEECH.initSpeech();
        STATE.updateScoreUI(CONST.scoreDisplay);

        // Routing: Sync mode with URL
        const path = window.location.pathname;
        if (path.startsWith('/host')) {
            STATE.setGameMode('host');
        } else if (path.startsWith('/join')) {
            STATE.setGameMode('player');
        } else if (path === '/singleplayer') {
            STATE.setGameMode('single');
        } else {
            STATE.setGameMode('single'); // Default or home
        }

        if (CONST.nicknameInput) {
            CONST.nicknameInput.value = STATE.nickname;
        }

        attachEventListeners();

        // Initial View Sync
        syncViewWithRoute();

        // Start polling only if in a multiplayer mode
        if (STATE.gameMode !== 'single' && path !== '/') {
            MULTIPLAYER.pollGameState();
        }

    } catch (error) {
        console.error("CRITICAL INITIALIZATION ERROR:", error);
    }
}

function syncViewWithRoute() {
    const path = window.location.pathname;
    console.log("Syncing view with path:", path);

    // Hide all main screens first
    const screens = [
        CONST.startScreen, CONST.quizScreen, CONST.playerView,
        CONST.waitingRoom, CONST.revisionScreen, CONST.joinNicknameScreen
    ];
    screens.forEach(s => {
        if (s) {
            s.classList.remove('active');
            s.classList.add('hidden');
        }
    });

    if (path.startsWith('/host')) {
        STATE.setGameMode('host');
        const hasConfirmed = sessionStorage.getItem('cdl_nickname_confirmed') === 'true';
        if (!hasConfirmed) {
            if (CONST.nicknameTitle) CONST.nicknameTitle.textContent = "Hosting as? 🏠";
            if (CONST.nicknameSubtitle) CONST.nicknameSubtitle.textContent = "Enter a nickname for your session.";
            if (CONST.confirmJoinBtn) CONST.confirmJoinBtn.textContent = "Confirm & Host ➜";

            CONST.joinNicknameScreen.classList.remove('hidden');
            setTimeout(() => CONST.joinNicknameScreen.classList.add('active'), 10);
            return;
        }

        const isAlreadyHosting = sessionStorage.getItem('cdl_is_hosting') === 'true';
        if (isAlreadyHosting) {
            CONST.quizScreen.classList.remove('hidden');
            setTimeout(() => CONST.quizScreen.classList.add('active'), 10);
        } else {
            CONST.waitingRoom.classList.remove('hidden');
            setTimeout(() => CONST.waitingRoom.classList.add('active'), 10);
        }
        MULTIPLAYER.pollGameState();
    } else if (path.startsWith('/join')) {
        STATE.setGameMode('player');
        const hasConfirmed = sessionStorage.getItem('cdl_nickname_confirmed') === 'true';
        if (hasConfirmed && STATE.nickname) {
            CONST.playerView.classList.remove('hidden');
            setTimeout(() => CONST.playerView.classList.add('active'), 100);
            MULTIPLAYER.pollGameState();
        } else {
            if (CONST.nicknameTitle) CONST.nicknameTitle.textContent = "What's your name? 🤔";
            if (CONST.nicknameSubtitle) CONST.nicknameSubtitle.textContent = "Enter a nickname to join the game.";
            if (CONST.confirmJoinBtn) CONST.confirmJoinBtn.textContent = "Confirm & Join ➜";

            CONST.joinNicknameScreen.classList.remove('hidden');
            setTimeout(() => CONST.joinNicknameScreen.classList.add('active'), 10);
        }
    } else if (path === '/singleplayer') {
        // For singleplayer, we usually start at the quiz screen
        CONST.quizScreen.classList.remove('hidden');
        setTimeout(() => CONST.quizScreen.classList.add('active'), 10);
    } else {
        // Default / Home
        CONST.startScreen.classList.remove('hidden');
        setTimeout(() => CONST.startScreen.classList.add('active'), 10);

        // Reset state visual if needed
        Array.from(CONST.startScreen.children).forEach(child => {
            if (child.id !== 'big-message' && !child.classList.contains('background-animation')) {
                child.style.display = '';
            }
        });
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
        sessionStorage.setItem('cdl_is_hosting', 'true');
        history.pushState({ mode: 'host' }, '', '/host');
        fetch('/api/broadcast', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: "Ok, let's get started!" })
        });
    } else if (STATE.gameMode === 'single') {
        history.pushState({ mode: 'single' }, '', '/singleplayer');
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

function returnToHome() {
    console.log("Returning to home screen...");
    SPEECH.stopSpeaking();

    // Reset UI Screens
    const screens = [CONST.quizScreen, CONST.playerView, CONST.waitingRoom, CONST.revisionScreen];
    screens.forEach(screen => {
        if (screen) {
            screen.classList.remove('active');
            screen.classList.add('hidden');
        }
    });

    if (CONST.startScreen) {
        CONST.startScreen.classList.remove('hidden');
        CONST.startScreen.classList.add('active');

        // Restore start screen children hidden during startGame
        Array.from(CONST.startScreen.children).forEach(child => {
            if (child.id === 'big-message') {
                child.classList.add('hidden');
                child.style.display = 'none';
            } else if (!child.classList.contains('background-animation')) {
                child.style.display = ''; // Restore default display (flex/block etc)
            }
        });

        // Move settings back if they were moved to quiz screen
        if (CONST.settingsContainer) {
            const settingsPlaceholder = CONST.startScreen.querySelector('.settings-container');
            if (!settingsPlaceholder) {
                // Insert before the "Turn up your volume" subtitle if possible
                const subtitle = CONST.startScreen.querySelector('.subtitle');
                if (subtitle) {
                    CONST.startScreen.insertBefore(CONST.settingsContainer, subtitle);
                } else {
                    CONST.startScreen.appendChild(CONST.settingsContainer);
                }
            }
        }
    }

    if (CONST.quizSettingsMount) {
        CONST.quizSettingsMount.classList.add('hidden');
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
                        sessionStorage.removeItem('cdl_is_hosting');
                        sessionStorage.removeItem('cdl_nickname_confirmed');
                        history.pushState({ mode: 'host' }, '', '/host');
                        syncViewWithRoute();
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
            history.pushState({ mode: 'join' }, '', '/join');
            syncViewWithRoute();
        };
    }

    if (CONST.confirmJoinBtn) {
        CONST.confirmJoinBtn.onclick = () => {
            const name = CONST.nicknameInput.value.trim();
            if (!name) {
                alert("Please enter a nickname!");
                return;
            }
            STATE.setNickname(name);
            sessionStorage.setItem('cdl_nickname_confirmed', 'true');
            MULTIPLAYER.registerNickname(name);

            // Redirection logic based on current path
            const path = window.location.pathname;
            if (path.startsWith('/host')) {
                STATE.setGameMode('host');
            } else if (path.startsWith('/join')) {
                STATE.setGameMode('player');
            }

            syncViewWithRoute();
        };
    }

    if (CONST.backToHomeBtn) {
        CONST.backToHomeBtn.onclick = () => {
            history.pushState({ mode: 'home' }, '', '/');
            syncViewWithRoute();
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
            history.pushState({ mode: 'home' }, '', '/');
            sessionStorage.removeItem('cdl_is_hosting');
            sessionStorage.removeItem('cdl_nickname_confirmed');
            returnToHome();
        };
    }

    if (CONST.exitQuizBtn) {
        CONST.exitQuizBtn.onclick = () => {
            sessionStorage.removeItem('cdl_nickname_confirmed');
            MULTIPLAYER.stopPolling();
            history.pushState({}, '', '/');
            syncViewWithRoute();
        };
    }

    // Handle back button
    window.onpopstate = () => {
        syncViewWithRoute();
    };
}

// Initialize the app when the DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
