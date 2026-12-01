// Emberfall Vale — tiny synthesized sounds. No audio files: every blip is an
// oscillator, so the game loads nothing over the network.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (!context) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function blip(freq, duration, type = 'sine', gain = 0.08) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  return {
    unlock() { ensure(); },
    chop() { blip(190, 0.09, 'triangle', 0.1); },
    pickup() { blip(660, 0.08, 'sine', 0.07); blip(880, 0.1, 'sine', 0.06); },
    build() { blip(320, 0.12, 'square', 0.05); blip(420, 0.14, 'square', 0.05); },
    hurt() { blip(120, 0.2, 'sawtooth', 0.09); },
    wolf() { blip(90, 0.35, 'sawtooth', 0.06); },
    toggleMute() { muted = !muted; return muted; },
  };
}
