import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';

let handleAnswerCallback = null;

export function setAnswerHandler(callback) {
    handleAnswerCallback = callback;
}

export function pollGameState() {
    const poll = () => {
        const url = `/api/state?userId=${STATE.userId}`;

        fetch(url)
            .then(r => {
                if (!r.ok) throw new Error("Server response not OK");
                return r.json();
            })
            .then(state => {
                // Global Synchronization: Player Count
                const count = state.total_players || 0;
                if (CONST.playersOnlineBadge) {
                    CONST.playersOnlineBadge.textContent = `Players Online: ${count}`;
                }

                // Feature: Only one host allowed & Live tracking
                if (CONST.startScreen && !CONST.startScreen.classList.contains('hidden')) {
                    checkHostAvailability(state);
                }

                if (STATE.gameMode === 'player' && CONST.playerRetryBtn) {
                    CONST.playerRetryBtn.classList.add('hidden');
                }

                if (STATE.gameMode === 'host') {
                    if (CONST.hostPlayerCount) CONST.hostPlayerCount.textContent = count;

                    if (state.status === 'voting') {
                        updateHostButtonCounts(state.vote_counts, count);
                    }
                }
                else if (STATE.gameMode === 'player') {
                    updatePlayerUI(state);
                }
            })
            .catch(e => {
                console.error("Poll Error:", e);
                if (STATE.gameMode === 'player') {
                    CONST.playerStatus.textContent = "Connection Error ❌";
                    if (CONST.playerRetryBtn) CONST.playerRetryBtn.classList.remove('hidden');
                }
            });
    };

    poll();
    return setInterval(poll, 1000);
}

export function checkHostAvailability(state) {
    if (!CONST.hostBtn) return;

    if (state.host_id) {
        if (state.host_id !== STATE.userId) {
            console.log(`DEBUG: Host already active: ${state.host_id}. My ID: ${STATE.userId}`);
            CONST.hostBtn.classList.add('hidden');
        } else {
            console.log("DEBUG: We are the active host.");
            CONST.hostBtn.classList.remove('hidden');
        }
    } else {
        CONST.hostBtn.classList.remove('hidden');
    }
}

export function updateHostButtonCounts(counts, totalPlayers) {
    const buttons = CONST.optionsContainer.querySelectorAll('.option-btn');
    buttons.forEach((btn, idx) => {
        const pill = btn.querySelector('.vote-pill');
        if (pill) {
            const count = counts[idx] || 0;
            pill.textContent = `${count} of ${totalPlayers}`;
        }
    });
}

export function updatePlayerButtonCounts(counts, totalPlayers) {
    if (!CONST.playerOptions) return;
    const buttons = CONST.playerOptions.querySelectorAll('.option-btn');
    buttons.forEach((btn, idx) => {
        const pill = btn.querySelector('.vote-pill');
        if (pill) {
            const count = counts[idx] || 0;
            pill.textContent = `${count} of ${totalPlayers}`;
        }
    });
}

export function updatePlayerUI(state) {
    // Feature: Global Broadcast
    if (state.broadcast) {
        if (CONST.playerBigMessage) {
            CONST.playerBigMessage.textContent = state.broadcast;
            CONST.playerBigMessage.classList.remove('hidden');
        }
    } else {
        if (CONST.playerBigMessage) {
            CONST.playerBigMessage.classList.add('hidden');
        }
    }

    // Feature: Host Connectivity Tracking
    if (CONST.hostStatusBadge) {
        if (state.host_id) {
            CONST.hostStatusBadge.textContent = "Host Online";
            CONST.hostStatusBadge.style.background = "rgba(52, 168, 83, 0.1)";
            CONST.hostStatusBadge.style.color = "var(--secondary)";
        } else {
            CONST.hostStatusBadge.textContent = "Host Offline";
            CONST.hostStatusBadge.style.background = "rgba(234, 67, 53, 0.1)";
            CONST.hostStatusBadge.style.color = "var(--error)";
        }
    }

    if (!state.question) {
        if (CONST.playerQuestionDisplay) CONST.playerQuestionDisplay.textContent = "";
        if (CONST.playerStatusBadge) {
            CONST.playerStatusBadge.textContent = "Waiting for Host... ⏳";
            CONST.playerStatusBadge.style.background = "rgba(66, 133, 244, 0.05)";
        }
        CONST.playerOptions.classList.add('hidden');
        CONST.playerResultContainer.classList.add('hidden');
        return;
    }

    if (CONST.playerQuestionDisplay) {
        CONST.playerQuestionDisplay.textContent = state.question.question;
    }

    if (state.status === 'voting') {
        if (CONST.playerStatusBadge) {
            CONST.playerStatusBadge.textContent = "Voting now! 🗳️";
            CONST.playerStatusBadge.style.background = "rgba(251, 188, 5, 0.1)";
        }

        CONST.playerResultContainer.classList.add('hidden');
        CONST.playerOptions.classList.remove('hidden');

        if (CONST.playerOptions.dataset.qid !== state.question.question) {
            CONST.playerOptions.innerHTML = '';
            CONST.playerOptions.dataset.qid = state.question.question;
            STATE.setPlayerVote(null);

            state.question.options.forEach((opt, idx) => {
                const btn = document.createElement('button');
                btn.className = 'option-btn';

                const textSpan = document.createElement('span');
                textSpan.className = 'option-text';
                textSpan.textContent = opt;
                btn.appendChild(textSpan);

                // Add vote pill (for participants too!)
                const pill = document.createElement('span');
                pill.className = 'vote-pill';
                pill.textContent = `0 of ${state.total_players}`;
                btn.appendChild(pill);

                btn.onclick = () => {
                    STATE.setPlayerVote(idx);
                    fetch('/api/vote', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: STATE.userId, voteIndex: idx })
                    });

                    Array.from(CONST.playerOptions.children).forEach(c => {
                        c.classList.remove('selected');
                        c.style.opacity = '0.5';
                    });
                    btn.classList.add('selected');
                    btn.style.opacity = '1';
                };
                CONST.playerOptions.appendChild(btn);
            });
        }

        // Sync counts
        updatePlayerButtonCounts(state.vote_counts, state.total_players);
    }
    else if (state.status === 'revealed') {
        if (CONST.playerStatusBadge) {
            CONST.playerStatusBadge.textContent = "Results in! ✅";
            CONST.playerStatusBadge.style.background = "rgba(52, 168, 83, 0.1)";
        }

        CONST.playerOptions.classList.add('hidden');
        CONST.playerResultContainer.classList.remove('hidden');

        const isCorrect = STATE.playerVote === state.question.correct;
        const emoji = document.getElementById('result-emoji');
        const rText = document.getElementById('result-text');
        const cText = document.getElementById('correct-answer-text');

        if (STATE.playerVote === null) {
            if (emoji) emoji.textContent = '😐';
            if (rText) rText.textContent = 'Did not vote';
        } else {
            if (emoji) emoji.textContent = isCorrect ? '✅' : '❌';
            if (rText) {
                rText.textContent = isCorrect ? 'Correct!' : 'Incorrect';
                rText.style.color = isCorrect ? 'var(--secondary)' : 'var(--error)';
            }
        }
        if (cText) {
            const letters = ['A', 'B', 'C', 'D'];
            const correctLetter = letters[state.question.correct];
            cText.textContent = `Correct answer was ${correctLetter}`;
        }
    }
}

export function acceptVote() {
    if (handleAnswerCallback) {
        handleAnswerCallback(STATE.questions[STATE.currentQuestionIndex].correct, null);
    } else {
        console.error("Answer handler not set in multiplayer module.");
    }
}
