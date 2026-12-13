// Tiny synthesized sounds: no audio files, everything is WebAudio oscillators
// and filtered noise, built on the first user gesture so browsers allow it.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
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
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    cast() { noise(0.25, 0.25, 900); tone(420, 0.18, 'sine', 0.08, 180); },
    splash() { noise(0.35, 0.4, 1400); },
    nibble() { tone(660, 0.09, 'sine', 0.12); },
    bite() { tone(880, 0.12, 'sine', 0.18, 1320); noise(0.2, 0.2, 2000); },
    hook() { tone(520, 0.15, 'triangle', 0.16, 780); },
    caught() {
      tone(523, 0.14, 'triangle', 0.16);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.16), 120);
      setTimeout(() => tone(784, 0.28, 'triangle', 0.18), 240);
    },
    snap() { noise(0.3, 0.35, 500); tone(180, 0.25, 'sawtooth', 0.1, 60); },
    buy() { tone(740, 0.1, 'triangle', 0.14); setTimeout(() => tone(988, 0.18, 'triangle', 0.14), 90); },
    dusk() { tone(392, 0.4, 'sine', 0.1, 311); setTimeout(() => tone(311, 0.6, 'sine', 0.1), 300); },
  };
}
