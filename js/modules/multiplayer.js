import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';
import * as AUDIO from './audio.js';

let handleAnswerCallback = null;
let lastTotalVotes = 0;
let pollInterval = null;

export function setAnswerHandler(callback) {
    handleAnswerCallback = callback;
}

export async function registerNickname(nickname) {
    console.log("Registering nickname:", nickname);
    try {
        await fetch('/api/set_nickname', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: STATE.userId, nickname: nickname })
        });
    } catch (e) {
        console.error("Failed to register nickname:", e);
    }
}

export function pollGameState() {
    if (pollInterval) {
        console.log("Polling already active.");
        return pollInterval;
    }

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
                    if (CONST.hostPlayerCount) {
                        // Use participant_count for the "waiting room" feel
                        CONST.hostPlayerCount.textContent = state.participant_count || 0;
                    }

                    // Update Player List
                    if (CONST.playerList && state.nicknames) {
                        renderPlayerList(state.nicknames, state.host_id, CONST.playerList);
                    }

                    if (state.status === 'voting' || state.status === 'revealed') {
                        updateHostButtonCounts(state.vote_counts, count, state.votes, state.nicknames);

                        // Live Summary for Host
                        if (state.status === 'voting') {
                            renderLiveSummary(state.votes, state.nicknames, state.host_id, CONST.hostLiveSummary);
                        } else {
                            if (CONST.hostLiveSummary) CONST.hostLiveSummary.classList.add('hidden');
                        }

                        // Sound for host: If total vote count increased
                        const currentTotalVotes = Object.keys(state.votes || {}).length;
                        if (currentTotalVotes > lastTotalVotes) {
                            console.log(`DEBUG: New vote detected (${currentTotalVotes}). Triggering sound.`);
                            AUDIO.playPopSound();
                        }
                        lastTotalVotes = currentTotalVotes;
                    } else {
                        lastTotalVotes = 0; // Reset for next question
                    }
                }
                else if (STATE.gameMode === 'player') {
                    updatePlayerUI(state);

                    // Live Summary for Player
                    if (state.status === 'voting') {
                        renderLiveSummary(state.votes, state.nicknames, state.host_id, CONST.playerLiveSummary);
                    } else {
                        if (CONST.playerLiveSummary) CONST.playerLiveSummary.classList.add('hidden');
                    }
                    if (CONST.participantPlayerList && state.nicknames) {
                        renderPlayerList(state.nicknames, state.host_id, CONST.participantPlayerList);
                    }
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
    pollInterval = setInterval(poll, 1000);
    return pollInterval;
} export function stopPolling() {
    if (pollInterval) {
        clearInterval(pollInterval);
        pollInterval = null;
        console.log("Polling stopped.");
    }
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

export function updateHostButtonCounts(counts, totalPlayers, votes, nicknames) {
    // Votes are now only shown in the live summary at the bottom.
}

export function updatePlayerButtonCounts(counts, totalPlayers, votes, nicknames) {
    // Votes are now only shown in the live summary at the bottom.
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
            CONST.hostStatusBadge.textContent = STATE.nickname ? `${STATE.nickname} (Online)` : "Host Online";
            CONST.hostStatusBadge.style.background = "rgba(52, 168, 83, 0.1)";
            CONST.hostStatusBadge.style.color = "var(--secondary)";
        } else {
            CONST.hostStatusBadge.textContent = "Host Offline";
            CONST.hostStatusBadge.style.background = "rgba(234, 67, 53, 0.1)";
            CONST.hostStatusBadge.style.color = "var(--error)";
        }
    }

    if (!state.question || state.status === 'waiting') {
        if (CONST.playerQuestionDisplay) CONST.playerQuestionDisplay.classList.add('hidden');
        if (CONST.participantWaitingRoom) CONST.participantWaitingRoom.classList.remove('hidden');

        if (CONST.playerStatusBadge) {
            CONST.playerStatusBadge.textContent = "Waiting for Host... ⏳";
            CONST.playerStatusBadge.style.background = "rgba(66, 133, 244, 0.05)";
        }
        CONST.playerOptions.classList.add('hidden');
        CONST.playerResultContainer.classList.add('hidden');
        return;
    }

    if (CONST.participantWaitingRoom) CONST.participantWaitingRoom.classList.add('hidden');
    if (CONST.playerQuestionDisplay) {
        CONST.playerQuestionDisplay.classList.remove('hidden');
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

                btn.onclick = () => {
                    const isMulti = state.question.correct.length > 1;
                    STATE.setPlayerVote(idx, isMulti);
                    AUDIO.playPopSound();

                    fetch('/api/vote', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: STATE.userId, voteIndices: STATE.playerVote })
                    });

                    // Highlight all selected
                    Array.from(CONST.playerOptions.children).forEach((c, i) => {
                        if (STATE.playerVote.includes(i)) {
                            c.classList.add('selected');
                            c.style.opacity = '1';
                        } else {
                            c.classList.remove('selected');
                            c.style.opacity = '0.6';
                        }
                    });
                };
                CONST.playerOptions.appendChild(btn);
            });
        }

        // Sync counts and names
        updatePlayerButtonCounts(state.vote_counts, state.total_players, state.votes, state.nicknames);
    }
    else if (state.status === 'revealed') {
        // Show options but disabled, and show names
        CONST.playerOptions.classList.remove('hidden');
        updatePlayerButtonCounts(state.vote_counts, state.total_players, state.votes, state.nicknames);
        Array.from(CONST.playerOptions.children).forEach(btn => btn.disabled = true);

        if (CONST.playerStatusBadge) {
            CONST.playerStatusBadge.textContent = "Results in! ✅";
            CONST.playerStatusBadge.style.background = "rgba(52, 168, 83, 0.1)";
        }

        CONST.playerOptions.classList.add('hidden');
        CONST.playerResultContainer.classList.remove('hidden');

        const correctIndices = state.question.correct || [];
        const userIndices = STATE.playerVote || [];
        const isCorrect = correctIndices.length === userIndices.length &&
            correctIndices.every(val => userIndices.includes(val));

        const emoji = document.getElementById('result-emoji');
        const rText = document.getElementById('result-text');
        const cText = document.getElementById('correct-answer-text');

        if (userIndices.length === 0) {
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
            const correctLetters = correctIndices.map(i => letters[i]).join(" and ");
            cText.textContent = `Correct answer was ${correctLetters}`;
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

function renderPlayerList(nicknames, hostId, container) {
    if (!container) return;
    container.innerHTML = '';
    const entries = Object.entries(nicknames);

    if (entries.length <= 1) {
        if (container === CONST.participantPlayerList) {
            container.innerHTML = '<span style="color: var(--text-light); font-size: 0.8rem;">You are the first to join! 🌟</span>';
        } else {
            container.innerHTML = '<span style="color: var(--text-light); font-size: 0.9rem; font-style: italic;">Waiting for participants to join... ⏳</span>';
        }
        return;
    }

    entries.forEach(([uid, name]) => {
        if (uid === hostId) {
            if (CONST.hostNameDisplay) {
                CONST.hostNameDisplay.textContent = `Host: ${name}`;
            }
            return; // Don't show host in participant list
        }

        const tag = document.createElement('span');
        tag.className = 'badge';
        tag.style.background = uid === STATE.userId ? 'rgba(66, 133, 244, 0.2)' : 'rgba(66, 133, 244, 0.1)';
        tag.style.margin = '0.2rem';
        tag.style.fontSize = '0.85rem';
        tag.textContent = uid === STATE.userId ? `${name} (You)` : name;
        container.appendChild(tag);
    });
}

export function renderLiveSummary(votes, nicknames, hostId, container) {
    if (!container) return;
    if (!votes || !nicknames) {
        container.classList.add('hidden');
        return;
    }

    container.classList.remove('hidden');
    container.innerHTML = `<p style="font-weight: bold; font-size: 0.8rem; margin-bottom: 0.5rem; color: var(--primary);">Votes:</p>`;

    const list = document.createElement('div');
    list.style.display = 'flex';
    list.style.flexDirection = 'column';
    list.style.gap = '0.3rem';
    list.style.fontSize = '0.75rem';

    const letters = ['A', 'B', 'C', 'D'];

    Object.entries(nicknames).forEach(([uid, name]) => {
        const item = document.createElement('div');
        item.style.display = 'flex';
        item.style.justifyContent = 'space-between';

        const nameSpan = document.createElement('span');
        let displayName = name;
        if (uid === STATE.userId) displayName += " (Me)";
        if (uid === hostId) displayName += " (Host)";
        nameSpan.textContent = displayName;

        const voteSpan = document.createElement('span');
        const userVotes = votes[uid];
        if (userVotes && (Array.isArray(userVotes) ? userVotes.length > 0 : true)) {
            const indices = Array.isArray(userVotes) ? userVotes : [userVotes];
            const labels = indices.map(i => letters[parseInt(i)] || i).sort().join(', ');
            voteSpan.textContent = labels;
            voteSpan.style.color = 'var(--secondary)';
            voteSpan.style.fontWeight = 'bold';
        } else {
            voteSpan.textContent = 'Waiting...';
            voteSpan.style.color = 'var(--text-light)';
            voteSpan.style.fontStyle = 'italic';
        }

        item.appendChild(nameSpan);
        item.appendChild(voteSpan);
        list.appendChild(item);
    });

    container.appendChild(list);
}
