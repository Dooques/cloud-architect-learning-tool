// js/core/state.js
// Global application state and persistence logic.

export let questions = [];
export let currentQuestionIndex = 0;
export let score = 0;
export let gameMode = 'single'; // 'single', 'host', 'player'
// User Identity Persistence (Per-tab session)
let storedUserId = sessionStorage.getItem('cdl_userId');
if (!storedUserId) {
    storedUserId = 'user_' + Math.random().toString(36).substr(2, 9);
    sessionStorage.setItem('cdl_userId', storedUserId);
}
export const userId = storedUserId;
export let playerVote = null;

// Persistence
let storedHistory = localStorage.getItem('cdl_sessionHistory');
let storedMastered = localStorage.getItem('cdl_masteredIndices');

export let sessionHistory = storedHistory ? JSON.parse(storedHistory) : [];
export let masteredIndices = storedMastered ? new Set(JSON.parse(storedMastered)) : new Set();

export let isMuted = false;

// Helpers to update state
export function setQuestions(q) { questions = q; }
export function setCurrentQuestionIndex(index) { currentQuestionIndex = index; }
export function setScore(s) { score = s; }
export function incrementScore() { score++; }
export function setGameMode(mode) { gameMode = mode; }
export function setPlayerVote(vote) { playerVote = vote; }
export function setIsMuted(muted) { isMuted = muted; }

export function saveProgress() {
    localStorage.setItem('cdl_sessionHistory', JSON.stringify(sessionHistory));
    localStorage.setItem('cdl_masteredIndices', JSON.stringify(Array.from(masteredIndices)));
}

export function resetState() {
    sessionHistory = [];
    masteredIndices.clear();
    score = 0;
    saveProgress();
}

export function updateScoreUI(scoreDisplay) {
    if (!scoreDisplay) return;
    const total = questions.length > 0 ? questions.length : '?';
    scoreDisplay.innerHTML = `
        <span style="font-size: 1.2rem; font-weight: 800; color: var(--primary);">Score: ${score}</span>
        <span style="font-size: 0.85rem; color: var(--text-light); margin-top: 0.2rem;">Answered: ${sessionHistory.length}/${total}</span>
    `;
}

// Initialize score based on mastered indices
score = masteredIndices.size;
