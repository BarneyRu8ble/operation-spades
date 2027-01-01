'use strict';
// Quiet background music for the card room: fingerpicked guitar, soft chords and a low bass, written for this game
// and played live by the browser, so there is no recording to load. It is off until its volume is turned up.
const music = (() => {
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  const BEAT = 60 / 72, BAR = BEAT * 4;
  // Each chord is its bass note, then four notes above it.
  const G = [43, 59, 62, 67, 71], Em = [40, 59, 64, 67, 71], C = [36, 60, 64, 67, 72], D = [38, 57, 62, 66, 69],
    Am = [45, 57, 60, 64, 69], Bm = [47, 59, 62, 66, 71];
  const SONG = [G, Em, C, D, G, Bm, C, D, Am, D, Bm, Em, C, G, Am, D];
  // Which of the four notes the fingers pick on each half beat.
  const PICKING = [[0, 2, 1, 3, 2, 1, 3, 2], [0, 1, 2, 3, 1, 2, 3, 1]];
  // A tune over the second half: [bar, beat, note, beats].
  const TUNE = [[8, 0, 76, 2], [8, 2, 72, 2], [9, 0, 74, 3], [10, 0, 74, 2], [10, 2, 71, 2], [11, 0, 76, 3],
    [12, 0, 79, 2], [12, 2, 76, 2], [13, 0, 74, 3], [14, 0, 72, 2], [14, 2, 76, 2], [15, 0, 74, 4]];

  // A plucked string: a burst of noise going round a delay line, losing its brightness as it rings.
  const strings = new Map();
  function string(ctx, note) {
    let buffer = strings.get(note);
    if (buffer) return buffer;
    const sr = ctx.sampleRate, period = Math.round(sr / hz(note)), ring = new Float32Array(period);
    buffer = ctx.createBuffer(1, Math.floor(sr * 2.4), sr);
    const out = buffer.getChannelData(0);
    for (let i = 0, soft = 0; i < period; i++) { soft += (Math.random() * 2 - 1 - soft) * .5; ring[i] = soft; }
    const keep = Math.pow(.02, period / sr / 2.2);
    for (let i = 0, at = 0; i < out.length; i++) {
      const next = (at + 1) % period;
      out[i] = ring[at] * Math.min(1, (out.length - i) / (sr * .2));
      ring[at] = (ring[at] + ring[next]) * .5 * keep;
      at = next;
    }
    strings.set(note, buffer);
    return buffer;
  }

  // Schedules bar n of the song, starting at time t, into "out".
  function bar(ctx, out, n, t) {
    const i = n % SONG.length, [bass, ...chord] = SONG[i], round = Math.floor(n / SONG.length);
    const gain = (level, at, attack, hold, release) => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(level, at + attack);
      g.gain.setValueAtTime(level, at + attack + hold);
      g.gain.linearRampToValueAtTime(0, at + attack + hold + release);
      g.connect(out);
      return g;
    };
    const voice = (wave, f, at, end, into) => {
      const osc = ctx.createOscillator();
      osc.type = wave;
      osc.frequency.value = f;
      osc.connect(into);
      osc.start(at);
      osc.stop(end);
    };
    const pluck = (note, at, level) => {
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = string(ctx, note);
      g.gain.value = level;
      src.connect(g);
      g.connect(out);
      src.start(Math.max(t, at + (Math.random() - .5) * .012));
    };
    // Soft chords that swell in and out under everything.
    const pad = gain(.022, t, 1.1, BAR - 1.1, .9);
    for (const note of chord.slice(0, 3)) for (const detune of [.998, 1.002]) voice('triangle', hz(note) * detune, t, t + BAR + 1, pad);
    for (const beat of [0, 2]) {
      const at = t + beat * BEAT;
      voice('sine', hz(bass), at, at + BEAT * 2, gain(beat ? .09 : .13, at, .02, .1, BEAT * 1.7));
    }
    PICKING[(i >> 2) % 2].forEach((pick, k) => pluck(chord[pick], t + k * BEAT / 2, (k % 2 ? .16 : .23)));
    // The tune comes in the first time round and every other time after.
    if (round % 2 === 0) for (const [at, beat, note, beats] of TUNE) {
      if (at !== i) continue;
      const start = t + beat * BEAT, soft = gain(.05, start, .04, beats * BEAT * .5, beats * BEAT * .6);
      voice('sine', hz(note), start, start + beats * BEAT * 1.2, soft);
      pluck(note, start, .14);
    }
  }

  let volume = 0, ducked = () => false, context = () => null;
  let ctx = null, out = null, next = 0, count = 0, timer = 0;
  const level = () => volume * .5 * (ducked() ? .35 : 1);
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    out.gain.setTargetAtTime(level(), ctx.currentTime, .1);
    if (next < ctx.currentTime) next = ctx.currentTime + .1;
    while (next < ctx.currentTime + 1.6) { bar(ctx, out, count++, next); next += BAR; }
  }
  // Starts, turns or stops the music to match the volume. Safe to call at any time.
  function update() {
    if (!volume) {
      clearInterval(timer);
      timer = 0;
      if (out) { out.disconnect(); out = null; }
      return;
    }
    ctx = context();
    if (!ctx) return; // browsers only allow sound once you have touched the page
    if (!out) {
      out = ctx.createGain();
      out.gain.value = level();
      out.connect(ctx.destination);
      next = 0;
    }
    out.gain.setTargetAtTime(level(), ctx.currentTime, .05);
    if (!timer) { timer = setInterval(tick, 250); tick(); }
  }
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(type, () => { if (volume && !timer) update(); }, true);

  return {
    bar,
    set(v) { volume = v; update(); },
    // from: hands over the page's audio context once it exists. quieter: says when to turn down.
    connect(from, quieter) { context = from; ducked = quieter; },
    get playing() { return !!timer; },
  };
})();
