import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';
import * as SPEECH from './speech.js';
import * as AUDIO from './audio.js';

export async function loadQuestions() {
    try {
        const response = await fetch('questions.json');
        const questions = await response.json();

        // Map "answer" (e.g. "A" or "A, B") to "correct" (array of indices)
        questions.forEach(q => {
            if (q.answer) {
                // Split by comma and space, map letters to indices
                q.correct = q.answer.split(/,?\s+/).map(letter => {
                    const firstLetter = letter[0].toUpperCase();
                    return firstLetter.charCodeAt(0) - 65;
                });
            } else {
                q.correct = [];
            }
        });

        STATE.setQuestions(questions);
        STATE.updateScoreUI(CONST.scoreDisplay);
    } catch (error) {
        console.error("Failed to load questions:", error);
        CONST.questionText.textContent = "Error loading questions. Please ensure the server is running.";
    }
}

export function showRandomQuestion() {
    if (STATE.questions.length === 0) return;

    let availableIndices = STATE.questions.map((_, i) => i).filter(i => !STATE.masteredIndices.has(i));

    if (availableIndices.length === 0) {
        CONST.questionText.textContent = "All questions mastered! Review or Reset.";
        CONST.optionsContainer.innerHTML = '';
        return;
    }

    const randomIndex = availableIndices[Math.floor(Math.random() * availableIndices.length)];
    STATE.setCurrentQuestionIndex(randomIndex);
    const questionObj = STATE.questions[STATE.currentQuestionIndex];

    CONST.questionText.textContent = questionObj.question;
    CONST.optionsContainer.innerHTML = '';
    CONST.feedbackArea.classList.add('hidden');
    STATE.setPlayerVote(null); // Reset selections for new question

    // Multiplayer: Host Broadcast
    if (STATE.gameMode === 'host') {
        CONST.acceptVoteBtn.classList.remove('hidden');
        fetch('/api/host', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: questionObj })
        });
    }

    questionObj.options.forEach((option, index) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';

        const textSpan = document.createElement('span');
        textSpan.className = 'option-text';
        textSpan.textContent = option;
        btn.appendChild(textSpan);

        if (STATE.gameMode === 'host') {
            btn.onclick = () => {
                const questionObj = STATE.questions[STATE.currentQuestionIndex];
                const isMulti = questionObj.correct.length > 1;
                // Feature: Host/Single Player toggling
                STATE.setPlayerVote(index, isMulti);
                AUDIO.playPopSound();

                // MULTIPLAYER: Send all toggled indices
                fetch('/api/vote', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: STATE.userId, voteIndices: STATE.playerVote })
                });

                // Highlight toggled state
                Array.from(CONST.optionsContainer.children).forEach((c, idx) => {
                    if (STATE.playerVote.includes(idx)) {
                        c.classList.add('selected');
                        c.style.opacity = '1';
                    } else {
                        c.classList.remove('selected');
                        c.style.opacity = '0.7';
                    }
                });
            };
        } else {
            btn.onclick = () => {
                AUDIO.playPopSound();
                handleAnswer(index, btn);
            };
        }
        CONST.optionsContainer.appendChild(btn);
    });

    if (STATE.gameMode !== 'player') {
        SPEECH.speak(questionObj.question);
    }

    STATE.updateScoreUI(CONST.scoreDisplay);
}

// js/modules/quiz.js
export function handleAnswer(selectedIndex, btnElement) {
    const questionObj = STATE.questions[STATE.currentQuestionIndex];
    // isCorrect if all correct indices are selected and no wrong ones are selected
    const correctIndices = questionObj.correct || [];
    const userIndices = STATE.playerVote;

    const isCorrect = correctIndices.length === userIndices.length &&
        correctIndices.every(val => userIndices.includes(val));

    if (STATE.gameMode === 'host') {
        fetch('/api/reveal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: questionObj, selectedIndices: userIndices })
        });
    }

    const options = CONST.optionsContainer.querySelectorAll('.option-btn');
    options.forEach((opt, idx) => {
        opt.disabled = true;
        if (correctIndices.includes(idx)) {
            opt.classList.add('correct');
        } else if (userIndices.includes(idx)) {
            opt.classList.add('wrong');
        }
    });

    let resultSpeech = isCorrect ? "Correct!" : "Incorrect.";
    if (!isCorrect) {
        const letters = ['A', 'B', 'C', 'D'];
        const correctLetters = correctIndices.map(i => letters[i]).join(" and ");
        resultSpeech += ` The answer is ${correctLetters}.`;
    }

    if (STATE.gameMode !== 'player') {
        SPEECH.speak(resultSpeech, () => {
            setTimeout(() => {
                if (questionObj.explanation) SPEECH.speak(questionObj.explanation);
            }, 300);
        });
    }

    if (STATE.gameMode === 'single' || STATE.gameMode === 'host') {
        if (isCorrect) {
            STATE.incrementScore();
            STATE.masteredIndices.add(STATE.currentQuestionIndex);
        }

        STATE.sessionHistory.push({
            questionText: questionObj.question,
            userSelection: questionObj.options[selectedIndex],
            correctAnswer: questionObj.options[questionObj.correct],
            isCorrect: isCorrect,
            explanation: questionObj.explanation,
            questionObj: questionObj,
            allOptions: questionObj.options
        });

        STATE.saveProgress();
    }

    STATE.updateScoreUI(CONST.scoreDisplay);

    CONST.feedbackTitle.textContent = isCorrect ? "Correct! 🎉" : "Incorrect ❌";
    CONST.feedbackText.textContent = questionObj.explanation;
    CONST.feedbackArea.classList.remove('hidden');

    if (CONST.acceptVoteBtn) CONST.acceptVoteBtn.classList.add('hidden');
}
