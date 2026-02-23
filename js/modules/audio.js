// js/modules/audio.js
import * as STATE from '../core/state.js';

let audioCtx = null;

/**
 * Lazy initialization of AudioContext to satisfy browser autoplay policies.
 */
function getAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
}

/**
 * Plays a short, programmatic "pop" sound effect.
 */
export function playPopSound() {
    // Respect the global mute state
    if (STATE.isMuted) return;

    try {
        const ctx = getAudioContext();

        // Handle suspended state (common in browsers until user interaction)
        if (ctx.state === 'suspended') {
            ctx.resume();
        }

        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();

        // Frequency sweep for a "pop" character
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(400, ctx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.12);

        // Quick volume envelope
        gainNode.gain.setValueAtTime(0.4, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);

        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);

        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.12);

        console.log("DEBUG: Audio - Pop sound played.");
    } catch (e) {
        console.warn("Web Audio API - Could not play sound:", e);
    }
}
