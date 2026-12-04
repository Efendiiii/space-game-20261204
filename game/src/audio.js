// STARWARD sound: every effect is synthesised live with WebAudio — no audio
// files, no network. A low thrust rumble, a scan sweep, a discovery chime, a
// pickup blip, a docking clunk and a win fanfare. Audio starts only after the
// player's first gesture, as browsers require, and M mutes it all.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (!ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioContext();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    osc.connect(amp);
    amp.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (!muted) this.blip(); return muted; },
    isMuted() { return muted; },
    blip() { tone(660, 0.09, 'sine', 0.12); },
    ore() { tone(520, 0.08, 'square', 0.07); tone(780, 0.12, 'square', 0.06); },
    scanTick(progress) { tone(420 + progress * 500, 0.05, 'sine', 0.05); },
    discovery() {
      tone(523, 0.16, 'sine', 0.14);
      setTimeout(() => tone(659, 0.16, 'sine', 0.14), 110);
      setTimeout(() => tone(784, 0.3, 'sine', 0.14), 220);
    },
    dock() { tone(220, 0.18, 'triangle', 0.16, 160); tone(330, 0.22, 'triangle', 0.1); },
    alarm() { tone(196, 0.25, 'sawtooth', 0.1, 147); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'sine', 0.15), i * 150));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 180));
    },
    /** A looping filtered-noise rumble while the engine burns. */
    setThrust(on) {
      const ac = ensure();
      if (!ac) return;
      if (on && !thrustNodes && !muted) {
        const buffer = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = ac.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const amp = ac.createGain();
        amp.gain.value = 0.05;
        src.connect(filter);
        filter.connect(amp);
        amp.connect(ac.destination);
        src.start();
        thrustNodes = { src, amp };
      } else if (!on && thrustNodes) {
        try { thrustNodes.src.stop(); } catch { /* already stopped */ }
        thrustNodes = null;
      }
    },
  };
}
