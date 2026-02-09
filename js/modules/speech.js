import * as CONST from '../core/constants.js';
import * as STATE from '../core/state.js';

let synth = window.speechSynthesis;
let voices = [];
let currentTextToSpeak = "";
let currentUtterance = null;

export function initSpeech() {
    populateVoices();
    if (speechSynthesis.onvoiceschanged !== undefined) {
        speechSynthesis.onvoiceschanged = populateVoices;
    }
}

export function populateVoices() {
    voices = synth.getVoices();
    if (!CONST.voiceSelect) return;

    CONST.voiceSelect.innerHTML = '';

    voices.sort((a, b) => {
        const aUK = isUK(a);
        const bUK = isUK(b);
        if (aUK && !bUK) return -1;
        if (!aUK && bUK) return 1;
        return 0;
    });

    let selectedIndex = 0;

    voices.forEach((voice, index) => {
        const option = document.createElement('option');
        let label = `${voice.name} (${voice.lang})`;
        if (isUK(voice)) label = `🇬🇧 ${label}`;

        option.textContent = label;
        option.value = index;

        if (voice.default) option.textContent += ' -- DEFAULT';

        CONST.voiceSelect.appendChild(option);

        // Prefer certain UK voices
        if (isUK(voice) && (voice.name.includes('Hazel') || voice.name.includes('George') || voice.name.includes('Susan'))) {
            selectedIndex = index;
        }
    });

    if (voices.length > 0) {
        CONST.voiceSelect.selectedIndex = selectedIndex;
    }
}

function isUK(voice) {
    return voice.lang === 'en-GB' || voice.name.includes('United Kingdom') || voice.name.includes('UK');
}

export function speak(text, callback) {
    if (synth.speaking || STATE.isMuted) {
        if (currentUtterance && !STATE.isMuted) {
            let vol = currentUtterance.volume;
            const fadeInterval = setInterval(() => {
                vol = Math.max(0, vol - 0.1);
                currentUtterance.volume = vol;
                if (vol <= 0) {
                    clearInterval(fadeInterval);
                    synth.cancel();
                    startSpeaking();
                }
            }, 30);
        } else {
            synth.cancel();
            startSpeaking();
        }
    } else {
        startSpeaking();
    }

    function startSpeaking() {
        if (STATE.isMuted) {
            if (callback) callback();
            return;
        }

        currentTextToSpeak = text;
        const utterance = new SpeechSynthesisUtterance(text);
        currentUtterance = utterance;

        if (voices.length > 0) {
            const selectedOption = CONST.voiceSelect.selectedIndex;
            if (selectedOption >= 0) {
                utterance.voice = voices[CONST.voiceSelect.options[selectedOption].value];
            }
        }

        utterance.pitch = CONST.pitchRange.value;
        utterance.rate = CONST.rateRange.value;

        utterance.onend = () => {
            if (callback) callback();
        };

        synth.speak(utterance);
    }
}

export function stopSpeaking() {
    if (synth.speaking) {
        synth.cancel();
    }
}

export function togglePause() {
    if (synth.speaking && !STATE.isMuted) {
        if (synth.paused) {
            synth.resume();
            CONST.pauseBtn.textContent = "⏯";
        } else {
            synth.pause();
            CONST.pauseBtn.textContent = "▶";
        }
    }
}

export function toggleMute() {
    STATE.setIsMuted(!STATE.isMuted);
    if (STATE.isMuted) {
        CONST.muteBtn.textContent = "🔇";
        if (CONST.startMutedChk) CONST.startMutedChk.checked = true;
        if (synth.speaking) synth.cancel();
    } else {
        CONST.muteBtn.textContent = "🔊";
        if (CONST.startMutedChk) CONST.startMutedChk.checked = false;
    }
}

export function replay() {
    if (currentTextToSpeak && !STATE.isMuted) {
        speak(currentTextToSpeak);
        CONST.pauseBtn.textContent = "⏯";
    }
}

export function testVoice() {
    const wasMuted = STATE.isMuted;
    STATE.setIsMuted(false);
    speak("Hello there. Can you hear me clearly?", () => {
        STATE.setIsMuted(wasMuted);
    });
}
