// Tiny synthesized sound: a few oscillator blips, no audio files, created
// lazily on the first user gesture so the page never autoplays.

export function createAudio() {
  let ac = null;
  const ensure = () => {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } }
    return ac;
  };
  const blip = (freq, dur, type = 'sine', gain = 0.08, slide = 0) => {
    const a = ensure();
    if (!a) return;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, a.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), a.currentTime + dur);
    g.gain.setValueAtTime(gain, a.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
    o.connect(g).connect(a.destination);
    o.start(); o.stop(a.currentTime + dur);
  };
  return {
    unlock() { ensure(); },
    chop() { blip(160, 0.09, 'square', 0.05, -60); },
    pickup() { blip(660, 0.08, 'sine', 0.06, 220); },
    eat() { blip(340, 0.12, 'sine', 0.06, -80); },
    craft() { blip(220, 0.1, 'triangle', 0.08, 60); setTimeout(() => blip(330, 0.12, 'triangle', 0.08, 40), 70); },
    bite() { blip(110, 0.18, 'sawtooth', 0.09, -50); },
    howl() { blip(520, 0.5, 'sine', 0.035, 180); },
  };
}
