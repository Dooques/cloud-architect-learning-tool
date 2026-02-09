import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';
import * as SPEECH from './speech.js';

export async function loadQuestions() {
    try {
        const response = await fetch('questions.json');
        const questions = await response.json();

        // Map "answer" (e.g. "A") to "correct" (index 0)
        questions.forEach(q => {
            if (q.answer) {
                const firstLetter = q.answer[0].toUpperCase();
                q.correct = firstLetter.charCodeAt(0) - 65;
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
            const pill = document.createElement('span');
            pill.className = 'vote-pill';
            pill.textContent = '0 of 0';
            btn.appendChild(pill);

            btn.onclick = () => {
                // Feature: Host can now vote
                STATE.setPlayerVote(index); // Reuse playerVote for visual feedback
                fetch('/api/vote', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ userId: STATE.userId, voteIndex: index })
                });

                // Highlight choice
                Array.from(CONST.optionsContainer.children).forEach(c => {
                    c.classList.remove('selected');
                    c.style.opacity = '0.5';
                });
                btn.classList.add('selected');
                btn.style.opacity = '1';
            };
        } else {
            btn.onclick = () => handleAnswer(index, btn);
        }
        CONST.optionsContainer.appendChild(btn);
    });

    if (STATE.gameMode !== 'player') {
        SPEECH.speak(questionObj.question);
    }

    STATE.updateScoreUI(CONST.scoreDisplay);
}

export function handleAnswer(selectedIndex, btnElement) {
    const questionObj = STATE.questions[STATE.currentQuestionIndex];
    const isCorrect = selectedIndex === questionObj.correct;

    if (STATE.gameMode === 'host') {
        fetch('/api/reveal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question: questionObj, selectedIndex })
        });
    }

    const options = CONST.optionsContainer.querySelectorAll('.option-btn');
    options.forEach((opt, idx) => {
        opt.disabled = true;
        if (idx === questionObj.correct) opt.classList.add('correct');
        else if (idx === selectedIndex) opt.classList.add('wrong');
    });

    let resultSpeech = isCorrect ? "Correct!" : "Incorrect.";
    if (!isCorrect) {
        const letters = ['A', 'B', 'C', 'D'];
        resultSpeech += ` The answer is ${letters[questionObj.correct]}.`;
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
