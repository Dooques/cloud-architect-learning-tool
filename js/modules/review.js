import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';
import { showRandomQuestion } from './quiz.js';

export function updateReviewList() {
    if (!CONST.reviewList) return;
    CONST.reviewList.innerHTML = '';

    if (STATE.sessionHistory.length === 0) {
        CONST.reviewList.innerHTML = '<p>No questions answered yet.</p>';
        return;
    }

    [...STATE.sessionHistory].reverse().forEach(item => {
        const div = document.createElement('div');
        div.className = `review-item ${item.isCorrect ? 'correct' : 'incorrect'}`;

        const optionsHtml = item.allOptions.map(opt => {
            const letter = opt.split('.')[0].trim();
            const correctLetters = item.questionObj.answer.split(',').map(s => s.trim());
            const isCorrectOption = correctLetters.includes(letter);
            const isUserSelection = item.userSelection.startsWith(letter);

            let style = 'padding: 4px 8px; margin: 2px 0; border-radius: 4px; border: 1px solid transparent;';
            let icon = '';

            if (isCorrectOption) {
                style += ' background: rgba(52, 168, 83, 0.2); border-color: var(--secondary); font-weight: bold;';
                icon = ' ✅';
            }
            if (isUserSelection) {
                style += ' border-color: var(--primary);';
                if (!isCorrectOption) {
                    style += ' background: rgba(234, 67, 53, 0.1); border-color: var(--error);';
                    icon = ' ❌ (Your Choice)';
                } else {
                    icon = ' ✅ (Your Choice)';
                }
            }

            return `<div style="${style}">${opt}${icon}</div>`;
        }).join('');

        div.innerHTML = `
            <div class="status">${item.isCorrect ? '✅ Correct' : '❌ Incorrect'}</div>
            <h4>${item.questionText}</h4>
            <div style="margin: 0.5rem 0; font-size: 0.9rem;">
                <strong>Options:</strong>
                <div style="margin-left: 0.5rem;">${optionsHtml}</div>
            </div>
            <p style="margin-top: 0.5rem;"><strong>Explanation:</strong> ${item.explanation}</p>
        `;
        CONST.reviewList.appendChild(div);
    });
}

export function toggleReview() {
    const isShowingReview = !CONST.revisionScreen.classList.contains('hidden');

    if (!isShowingReview) {
        // Switch to Review Screen
        updateReviewList();

        // Hide other screens
        CONST.quizScreen.classList.remove('active');
        CONST.quizScreen.classList.add('hidden');
        CONST.startScreen.classList.remove('active');
        CONST.startScreen.classList.add('hidden');

        // Show Revision Screen
        CONST.revisionScreen.classList.remove('hidden');
        CONST.revisionScreen.classList.add('active');
    } else {
        // Go back to where we came from
        CONST.revisionScreen.classList.remove('active');
        CONST.revisionScreen.classList.add('hidden');

        if (STATE.gameMode === 'single' || STATE.gameMode === 'host') {
            CONST.quizScreen.classList.remove('hidden');
            CONST.quizScreen.classList.add('active');
        } else {
            CONST.startScreen.classList.remove('hidden');
            CONST.startScreen.classList.add('active');
        }
    }
}

export function exportToCSV() {
    if (STATE.sessionHistory.length === 0) {
        alert("No history to export!");
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Question,Result,User Answer,Correct Answer,Explanation\n";

    STATE.sessionHistory.forEach(row => {
        const safeText = (text) => `"${(text || '').replace(/"/g, '""')}"`;
        const rowData = [
            safeText(row.questionText),
            row.isCorrect ? "Correct" : "Incorrect",
            safeText(row.userSelection),
            safeText(row.correctAnswer),
            safeText(row.explanation)
        ].join(",");
        csvContent += rowData + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "cloud_digital_leader_review.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

export function resetHistory() {
    if (confirm("Are you sure you want to delete all history and progress? This cannot be undone.")) {
        STATE.resetState();
        STATE.updateScoreUI(CONST.scoreDisplay);
        updateReviewList();
        alert("History cleared!");
        showRandomQuestion();
    }
}
