'use strict';
// Table sounds. Each one is made in the browser as it is needed, so there are no audio files to load.
const sound = (() => {
  // Where each chair is heard from, seen from yours: you, left, across, right.
  const SEATS = [{ pan: 0, level: 1 }, { pan: -.7, level: .8 }, { pan: 0, level: .6 }, { pan: .7, level: .8 }];

  // How loud each sound is against the others, set by measuring them.
  const LEVEL = { tap: 1.4, swish: 1.7, deal: 2.2, sweep: 1.9, point: 2.5, chip: 1.4, turn: 1.7, spades: 1.3, good: 2, bad: 2, win: 1.5, lose: 1.2, radio: 2.3, chair: 2.6, lift: 1.8 };

  // The instruments, playing into "out". Every one takes the moment to start on the context's own clock.
  function kit(ctx, out) {
    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    for (let d = noise.getChannelData(0), i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A small wood-panelled room, so nothing sounds like it is inside your ear.
    const tail = ctx.createBuffer(2, Math.floor(ctx.sampleRate * .4), ctx.sampleRate);
    for (let c = 0; c < 2; c++) for (let d = tail.getChannelData(c), i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const room = ctx.createConvolver(), wet = ctx.createGain();
    room.buffer = tail;
    wet.gain.value = .25;
    room.connect(wet);
    wet.connect(out);

    let level = 1;
    function send(node, pan = 0, echo = .3) {
      let end = node;
      if (ctx.createStereoPanner) {
        end = ctx.createStereoPanner();
        end.pan.value = pan;
        node.connect(end);
      }
      end.connect(out);
      const share = ctx.createGain();
      share.gain.value = echo;
      end.connect(share);
      share.connect(room);
    }
    function swell(t, gain, attack, hold, dur) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain, t + attack);
      g.gain.setValueAtTime(gain, t + attack + hold);
      g.gain.exponentialRampToValueAtTime(.001, t + Math.max(dur, attack + hold + .01));
      return g;
    }
    function filtered(type, f, q, t, to, dur) {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.Q.value = q;
      node.frequency.setValueAtTime(f, t);
      if (to) node.frequency.exponentialRampToValueAtTime(to, t + dur);
      return node;
    }
    // A burst of filtered noise: paper, felt, wood.
    function hiss(t, { type = 'bandpass', f, to, q = .8, gain, dur, attack = .002, pan, echo }) {
      const src = ctx.createBufferSource(), filter = filtered(type, f, q, t, to, dur), g = swell(t, gain * level, attack, 0, dur);
      src.buffer = noise;
      src.connect(filter);
      filter.connect(g);
      send(g, pan, echo);
      src.start(t, Math.random());
      src.stop(t + dur + .05);
    }
    // A note or a thump.
    function tone(t, { wave = 'sine', f, to, gain, dur, attack = .004, hold = 0, soften, pan, echo }) {
      const osc = ctx.createOscillator(), g = swell(t, gain * level, attack, hold, dur);
      osc.type = wave;
      osc.frequency.setValueAtTime(f, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      if (soften) {
        const filter = filtered('lowpass', soften, .7, t);
        osc.connect(filter);
        filter.connect(g);
      } else osc.connect(g);
      send(g, pan, echo);
      osc.start(t);
      osc.stop(t + Math.max(dur, attack + hold) + .05);
    }
    const horn = (t, f, dur, gain) => {
      for (const detune of [1, 1.006]) tone(t, { wave: 'sawtooth', f: f * detune, gain, attack: .03, hold: dur * .55, dur, soften: f * 4, echo: .7 });
    };
    const chime = (t, f, gain) => {
      tone(t, { f, gain, dur: .5, echo: .6 });
      tone(t, { f: f * 3, gain: gain * .18, dur: .2, echo: .6 });
    };

    const sounds = {
      // A card laid on the felt.
      tap(t, seat) {
        const { pan, level } = SEATS[seat];
        hiss(t, { f: 2400, q: .7, gain: .55 * level, dur: .05, pan });
        hiss(t, { type: 'lowpass', f: 700, gain: .6 * level, dur: .09, pan });
        tone(t, { f: 160, to: 70, gain: .2 * level, dur: .09, pan });
      },
      // A card thrown, spinning.
      swish(t, seat) {
        const { pan, level } = SEATS[seat];
        hiss(t, { f: 800, to: 3800, q: 1.5, gain: .4 * level, dur: .24, attack: .1, pan });
      },
      // The big one: the arm coming down, the blow, the table ringing and everything on it rattling.
      slam(t, seat) {
        const { pan, level } = SEATS[seat], k = .5 + level / 2;
        hiss(Math.max(0, t - .2), { f: 260, to: 1500, q: 1.2, gain: .3 * k, dur: .21, attack: .18, pan });
        tone(t, { f: 120, to: 36, gain: .95 * k, dur: .5, pan });
        hiss(t, { type: 'lowpass', f: 1600, to: 180, gain: .9 * k, dur: .28, pan, echo: .6 });
        hiss(t, { type: 'highpass', f: 2600, gain: .6 * k, dur: .05, pan, echo: .6 });
        tone(t, { wave: 'triangle', f: 196, gain: .28 * k, dur: .2, pan });
        tone(t, { wave: 'triangle', f: 293, gain: .16 * k, dur: .13, pan });
        for (let i = 0; i < 7; i++) hiss(t + .07 + i * .035 + Math.random() * .02, { f: 3200 + Math.random() * 1800, q: 6, gain: .3 * k * (1 - i / 8), dur: .025, pan: pan * .5 });
      },
      // Two riffles, the deck knocked square, then cards going round the table.
      deal(t) {
        for (const start of [0, .42]) {
          for (let i = 0; i < 22; i++) hiss(t + start + .3 * (i / 22) ** .8, { f: 2200 + Math.random() * 1400, q: 1.5, gain: .2 + Math.random() * .08, dur: .018 });
        }
        hiss(t + .8, { type: 'lowpass', f: 900, gain: .5, dur: .07 });
        for (let i = 0; i < 12; i++) {
          const { pan, level } = SEATS[(i + 1) % 4], at = t + .92 + i * .065;
          hiss(at, { f: 1800, to: 3600, q: 1.2, gain: .2 * level, dur: .05, attack: .015, pan });
          hiss(at + .04, { type: 'lowpass', f: 900, gain: .25 * level, dur: .04, pan });
        }
      },
      // A trick pulled in toward whoever took it.
      sweep(t, seat) {
        const { pan } = SEATS[seat];
        hiss(t, { f: 1500, to: 500, q: .9, gain: .35, dur: .4, attack: .14, pan: pan * .5 });
        for (let i = 0; i < 4; i++) hiss(t + .24 + i * .03, { f: 2600, q: 1.5, gain: .16, dur: .025, pan });
      },
      // Your side took it.
      point(t) { chime(t, 1175, .07); },
      // A bid, like a chip set down. Nil gets a low note under it.
      chip(t, seat, nil) {
        const { pan, level } = SEATS[seat];
        for (const [after, f] of [[0, 2300], [.07, 1900]]) {
          tone(t + after, { wave: 'triangle', f, gain: .22 * level, dur: .05, pan });
          hiss(t + after, { type: 'highpass', f: 4200, gain: .2 * level, dur: .02, pan });
        }
        if (nil) tone(t + .08, { f: 165, gain: .3 * level, dur: .35, pan });
      },
      turn(t) { chime(t, 660, .2); chime(t + .13, 880, .2); },
      // Spades are broken.
      spades(t) {
        tone(t, { f: 90, to: 45, gain: .5, dur: .3 });
        horn(t, 147, .3, .09);
        horn(t + .22, 110, .6, .1);
      },
      good(t) { [392, 494, 587].forEach((f, i) => horn(t + i * .12, f, i < 2 ? .16 : .55, .08)); },
      bad(t) { horn(t, 330, .25, .08); horn(t + .24, 262, .6, .08); },
      // A drum roll and a short fanfare.
      win(t) {
        for (let i = 0; i < 16; i++) hiss(t + i * .035, { type: 'highpass', f: 1800, gain: .1 + i * .018, dur: .05, echo: .5 });
        const go = t + .58;
        for (const [after, f, dur] of [[0, 523, .16], [.15, 659, .16], [.3, 784, .26], [.6, 659, .14], [.75, 784, .9]]) horn(go + after, f, dur, .09);
        for (const f of [523, 659]) horn(go + .75, f, .9, .06);
        for (const after of [0, .3, .75]) tone(go + after, { f: 100, to: 50, gain: .5, dur: .3 });
      },
      lose(t) {
        for (const [after, f, dur] of [[0, 262, .4], [.38, 233, .4], [.76, 196, .9]]) horn(t + after, f, dur, .08);
        for (const after of [0, .76]) tone(t + after, { f: 85, to: 45, gain: .45, dur: .4 });
      },
      // Table chat coming in over the radio.
      radio(t) {
        hiss(t, { f: 1900, q: 2.5, gain: .25, dur: .1, echo: .1 });
        tone(t + .1, { f: 1400, gain: .07, dur: .06, echo: .1 });
      },
      // Someone pulls up a chair.
      chair(t, seat) {
        const { pan, level } = SEATS[seat];
        hiss(t, { f: 320, to: 520, q: 3, gain: .5 * level, dur: .32, attack: .08, pan });
        tone(t + .24, { wave: 'sawtooth', f: 95, to: 140, gain: .07 * level, dur: .18, soften: 700, pan });
        hiss(t + .42, { type: 'lowpass', f: 500, gain: .5 * level, dur: .1, pan });
      },
      click(t) { hiss(t, { type: 'highpass', f: 3000, gain: .14, dur: .018, echo: 0 }); },
      // A card drawn up out of your fan.
      lift(t) { hiss(t, { f: 2600, to: 5200, q: 1.2, gain: .2, dur: .08, attack: .03, echo: .1 }); },
    };
    return Object.fromEntries(Object.entries(sounds).map(([name, make]) => [name, (t, ...args) => { level = LEVEL[name] || 1; make(t, ...args); }]));
  }

  // Everything goes through one volume knob and a limiter, so a pile-up of sounds cannot blare.
  function mixer(ctx) {
    const master = ctx.createGain(), limit = ctx.createDynamicsCompressor(), headroom = ctx.createGain();
    headroom.gain.value = .65; // the limiter turns itself up, so bring it back under full scale
    limit.threshold.value = -10;
    limit.ratio.value = 8;
    limit.release.value = .2;
    master.connect(limit);
    limit.connect(headroom);
    headroom.connect(ctx.destination);
    return master;
  }

  let volume = .7, ctx = null, master = null, band = null, before = null;
  let talking = () => false, played = () => {};
  // Turned down while your microphone is open, so it picks up less of the table.
  const loudness = () => { if (master) master.gain.value = volume * (talking() ? .45 : 1); };

  // Browsers only allow sound once you have touched the page.
  function unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    if (!ctx) {
      ctx = new Context();
      master = mixer(ctx);
      band = api.kit(ctx, master);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  function play(name, after = 0, ...args) {
    if (!volume || !ctx || ctx.state !== 'running') return;
    loudness();
    band[name](ctx.currentTime + .02 + after, ...args);
    played(name, after);
  }

  // A card on its way to the table is heard when it lands. Says how long until it has.
  function laid(trick, n, seat) {
    const moving = typeof world !== 'undefined' && world && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!moving) { play('tap', 0, seat); return .15; }
    const name = lay.pick(trick, n), style = lay.styles[name], land = style.land * style.ms / 1000;
    if (name === 'flick') play('swish', style.release * style.ms / 1000 - .05, seat);
    play(name === 'slam' ? 'slam' : 'tap', land, seat);
    return land + (name === 'slam' ? .35 : .1);
  }

  // Given each new state of the table (null on leaving it), plays whatever just happened.
  function hear(v) {
    const was = before;
    before = v;
    if (!v) return;
    const me = v.you, seat = i => (i - me + 4) % 4;
    const dealt = v.phase === 'bidding' && v.bids.every(b => b === null);
    if (!was || was.id !== v.id || was.you !== me) {
      if (dealt) { play('deal'); if (v.turn === me) play('turn', 1.8); }
      return;
    }
    let after = 0; // when what is happening now will be over
    if (dealt && was.phase !== 'bidding') { play('deal'); after = 1.7; }
    v.trick.forEach((t, n) => {
      if (!was.trick.some(o => o.card === t.card)) after = Math.max(after, laid(v.trick, n, seat(t.seat)));
    });
    if (was.trick.length === 4 && !v.trick.length) {
      const took = v.tricks.findIndex((n, i) => n > was.tricks[i]);
      if (took >= 0) {
        play('sweep', 0, seat(took));
        if (took % 2 === me % 2) play('point', .32);
        after = .55;
      }
    }
    v.bids.forEach((b, i) => {
      if (b !== null && was.bids[i] === null) { play('chip', 0, seat(i), b === 0); after = Math.max(after, .2); }
    });
    if (v.spadesBroken && !was.spadesBroken) { play('spades', after + .1); after += .7; }
    if (v.phase === 'handover' && was.phase === 'playing') play(v.summary[me % 2].points >= 0 ? 'good' : 'bad', after + .2);
    if (v.phase === 'gameover' && was.phase !== 'gameover') play(v.winner === me % 2 ? 'win' : 'lose', after + .3);
    if (v.turn === me && (was.turn !== me || was.phase !== v.phase) && (v.phase === 'bidding' || v.phase === 'playing')) play('turn', after + .15);
    v.seats.forEach((s, i) => {
      if (i !== me && s && !s.bot && (!was.seats[i] || was.seats[i].bot)) play('chair', 0, seat(i));
    });
    const last = v.chat[v.chat.length - 1], old = was.chat[was.chat.length - 1];
    if (last && last.from && last.from !== v.seats[me].name && JSON.stringify([v.chat.length, last]) !== JSON.stringify([was.chat.length, old])) play('radio');
  }

  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(type, unlock, true);
  addEventListener('click', e => {
    const button = e.target.closest && e.target.closest('button');
    if (button && !button.disabled) play(button.classList.contains('card') ? 'lift' : 'click');
  }, true);

  const api = { kit, mixer, hear, duckWhile: test => { talking = test; }, onPlay: tell => { played = tell; },
    setVolume(v) { volume = v; loudness(); },
    preview() { unlock(); play('chip', 0, 0); },
    context: () => ctx };
  return api;
})();
