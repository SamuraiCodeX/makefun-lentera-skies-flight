// Synthesised sound, no audio files: a propeller hum that follows the
// throttle, chimes for rings, a soft thud for arrivals. Starts only after
// the first user gesture; M mutes.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    engine(throttle, speed, running) {
      if (!ctx || !engineOsc) return;
      const target = muted || !running ? 0 : 0.028 + throttle * 0.075;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.35, ctx.currentTime, 0.08);
    },
    ring() { tone(880, 0.5); tone(1318, 0.7, 'sine', 0.13, 0.09); },
    drop() { tone(523, 0.4, 'triangle', 0.14); tone(784, 0.6, 'triangle', 0.12, 0.12); },
    thud(hard) { tone(hard ? 58 : 84, hard ? 0.5 : 0.3, 'sine', 0.3); },
    stall() { tone(1180, 0.16, 'square', 0.05); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.6, 'triangle', 0.15, i * 0.14)); },
  };
}
