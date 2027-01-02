'use strict';
// The clubhouse: one camera, one room, a table on the floor and four people sitting round it.
const world = (() => {
  const canvas = document.createElement('canvas');
  const r = renderer(canvas);
  if (!r) return null; // the page falls back to a flat layout
  const R = 3.45, TOP = -1.22, FLOOR = -3.55;
  // Seats as seen by the viewer: you (near), left, across, right.
  const SEATS = [[[0, 0, R], Math.PI], [[-R, 0, 0], Math.PI / 2], [[0, 0, -R], 0], [[R, 0, 0], -Math.PI / 2]];
  const textures = new Map();
  let state = null, labels = [], lastCam = null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Cards on their way from a hand to the table: card -> who is laying it, how, and since when.
  const anims = new Map();
  const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
  const progress = a => Math.min(1, (performance.now() - a.start) / lay.styles[a.style].ms);
  // The right hand starts in the fan and ends behind where the card is to lie, both in the chair's space.
  const SPOT = [-.15, 2.7], DOWN = [-.2, -1.14, 2.14];
  const rest = holding => [-(holding ? .2 : .37), -1.038, .74];
  const handAt = (style, u, holding) => {
    const [swing, lift, s] = style.hand(u), from = rest(holding), at = from.map((v, i) => v + (DOWN[i] - v) * s);
    return { at: [at[0] + swing, at[1] + lift, at[2]], s, swing, lift };
  };
  // What a player's body is doing, if they are laying a card.
  const acting = (p, holding) => {
    let act = null;
    for (const a of anims.values()) if (a.spot === p) {
      const u = progress(a), style = lay.styles[a.style], hand = handAt(style, u, holding);
      const nod = style.lean(u)[0], pitch = nod * style.bend, from = rest(holding), left = [-from[0], from[1], from[2]];
      // Lead with the right shoulder and bend, then work out where each hand has to be so it still lands where it should.
      const twist = .35 * reachOf(nod), [x, y, z] = hand.at, c = Math.cos(twist), s = Math.sin(twist);
      const tuck = [.14 * reachOf(nod), -.02 * reachOf(nod), .15 * reachOf(nod)];
      act = {
        // How much of their own fidgeting is left: none while the card is carried over.
        calm: Math.max(1 - ease(0, .14, u), ease(style.release + (1 - style.release) * .5, 1, u)),
        nod, pitch, twist, pinch: u < style.release, away: Math.min(1, Math.hypot(...hand.at.map((v, i) => v - from[i])) * 5),
        right: r.unbend([c * x - s * z, y, s * x + c * z], pitch).map((v, i) => v - from[i]),
        tuck, left: r.unbend(left.map((v, i) => v + tuck[i]), pitch).map((v, i) => v - left[i]),
      };
    }
    return act;
  };
  // How hard the table is ringing from a slam: 1 at the blow, fading to nothing.
  const blow = a => {
    if (a.style !== 'slam') return null;
    const t = (progress(a) - lay.styles.slam.release) / .3;
    return t >= 0 && t < 1 ? t : null;
  };
  // A device that cannot animate smoothly in high definition drops to its ordinary resolution, and one
  // that still cannot keep up sits its players still between plays.
  let sharp = true, lively = !still, seen = true;
  // Choices from the settings menu.
  let sensitivity = 1, upward = 1, quality = 'high', shake = !still;
  let frame = 0, last = 0, drawn = 0, painted = false, slow = 0;
  const bodies = [null, idle.body(), idle.body(), idle.body()], moves = [null, idle.REST, idle.REST, idle.REST];
  const company = () => lively && seen && !document.hidden && canvas.offsetParent && state && state.players.some((p, i) => i && p.seat);

  // Which way, from a player's chair, to look to face a point of the room.
  const toward = (p, x, z) => {
    const [pos, yaw] = pose(p), dx = x - pos[0], dz = z - pos[2], c = Math.cos(yaw), s = Math.sin(yaw);
    return Math.atan2(c * dx - s * dz, s * dx + c * dz);
  };
  function views(p) {
    const face = q => (q ? toward(p, SEATS[q][0][0], SEATS[q][0][2]) : toward(p, EYE[0], EYE[2])); // you are the camera
    const turn = state.players.findIndex(o => o.turn);
    let play = null;
    for (const a of anims.values()) if (a.spot !== p) {
      const [x, , z] = lies(a.spot, TOP);
      play = progress(a) < .45 ? face(a.spot) : toward(p, x, z);
    }
    return { others: [1, 2, 3].filter(q => q !== p && state.players[q].seat).concat(0).map(face), table: toward(p, 0, 0), turn: turn < 0 ? null : turn === p ? 'own' : face(turn), play };
  }
  // A real player's head shows where they are looking. Theirs arrives as [sideways, down].
  const person = p => { const s = state.players[p].seat; return !!s && !s.bot && !s.away; };
  function heading(p) {
    const [x, y] = state.players[p].seat.look || [0, 0];
    // Chairs at the sides are turned towards you a little, so straight ahead is a turn of the head from there.
    return { yaw: SEATS[p][1] - pose(p)[1] - x, pitch: within(.1 + y * .75, -.34, .33) };
  }
  const eased = [null, null, null, null];
  function live(dt) {
    for (let p = 1; p < 4; p++) if (state.players[p].seat) {
      moves[p] = bodies[p].step(dt, views(p), state.players[p].cards);
      if (!person(p)) { eased[p] = null; continue; }
      const to = heading(p), k = 1 - Math.exp(-dt * 9);
      eased[p] = eased[p] ? { yaw: eased[p].yaw + (to.yaw - eased[p].yaw) * k, pitch: eased[p].pitch + (to.pitch - eased[p].pitch) * k } : to;
    }
  }

  function step(now) {
    frame = 0;
    const gap = last ? now - last : 0;
    last = now;
    // Only the wait after a drawing says how long drawing takes.
    if (painted && gap) slow = gap > 45 ? slow + 1 : 0;
    if (sharp && slow >= 4) { sharp = false; slow = 0; }
    if (!sharp && slow >= 30) { lively = false; slow = 0; moves.fill(idle.REST, 1); paint(); }
    const playing = anims.size > 0;
    for (const [card, a] of anims) {
      if (blow(a) !== null && !a.felt) { a.felt = true; if (lively) bodies.forEach((b, p) => b && p !== a.spot && b.jolt()); }
      if (progress(a) >= 1) anims.delete(card);
    }
    // Cards in flight and a turning head are drawn every frame; sitting about needs only half as many.
    const looking = turning();
    if (looking) turn(Math.min(.1, (gap || 16) / 1000));
    painted = playing || looking || now - drawn > 30;
    if (painted) {
      if (company()) live(drawn ? (now - drawn) / 1000 : 0);
      drawn = now;
      paint();
    }
    if (anims.size || company() || turning()) run(); else last = drawn = 0;
  }
  function run() { if (!frame) frame = requestAnimationFrame(step); }
  // Nothing moves while the table is out of sight.
  const wake = () => { last = drawn = slow = 0; painted = false; if (state && (anims.size || company())) run(); };
  document.addEventListener('visibilitychange', wake);
  if (window.IntersectionObserver) new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(canvas);

  // Turns our SVG art (or an optional PNG) into a texture once it has loaded.
  function tex(key, svg, w, h, png) {
    if (textures.has(key)) return textures.get(key);
    textures.set(key, null);
    const load = (src, fail) => {
      const img = new Image();
      img.onload = () => { textures.set(key, r.texture(img, w, h)); paint(); };
      img.onerror = fail;
      img.src = src;
    };
    const own = () => load('data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" preserveAspectRatio="none" `)));
    if (png) load(png, own); else own();
    return null;
  }

  // Where you are looking, on top of straight ahead: sideways (+ to your right) and down (- is up).
  const LOOK_SIDE = 1, LOOK_UP = .6, LOOK_DOWN = .45;
  const within = (v, low, high) => Math.max(low, Math.min(high, v));
  let lookX = 0, lookY = 0, aimX = 0, aimY = 0, steered = false, locked = false, looked = () => {};
  const gazing = () => [lookX, lookY].map(v => Math.round(v * 100) / 100);
  const turning = () => aimX !== lookX || aimY !== lookY;
  // Brings your head round to where it is being steered, smoothly unless motion is turned down.
  function turn(seconds) {
    const k = still ? 1 : 1 - Math.exp(-seconds * 14);
    lookX += (aimX - lookX) * k; lookY += (aimY - lookY) * k;
    if (Math.abs(aimX - lookX) < .004) lookX = aimX;
    if (Math.abs(aimY - lookY) < .004) lookY = aimY;
    looked(...gazing(), steered && !!(aimX || aimY));
  }

  // First person: the camera is your own head, looking across the table. It stays put and only turns.
  const EYE = [0, .62, 2.58], PITCH = 15 * Math.PI / 180; // sat right up to the table with your head up, where it would be
  function camera(W, H) {
    const narrow = W < 600;
    // Right up against the rim where the window is tall. A wide one would stretch the table out of shape from
    // there, so the chair goes back a little and the view is closer in instead.
    const wide = within((W / H - 1.05) / .55, 0, 1);
    EYE[1] = .62 + .1 * wide; EYE[2] = 2.58 + .4 * wide;
    let yaw = 0, c = Math.cos(PITCH), s = Math.sin(PITCH);
    const view = p => { // world point to camera space
      const cy = Math.cos(yaw), sy = Math.sin(yaw), d = p.map((v, i) => v - EYE[i]);
      const x = cy * d[0] + sy * d[2], z = -sy * d[0] + cy * d[2];
      return [x, c * d[1] - s * z, s * d[1] + c * z];
    };
    // Frame the three faces, some of the room above them, and the cards in the middle of the table. The near side
    // runs on down behind your hand, as it does when you sit at one. You sit in close, so the outer shoulders run off the sides.
    const edge = narrow ? -.3 : -.6;
    const pts = [[-R - edge, .9, 0], [R + edge, .9, 0], [0, 1.05, -R], [-.5, TOP, 1.3], [.5, TOP, 1.3]].map(view);
    const us = pts.map(p => p[0] / -p[2]), vs = pts.map(p => p[1] / -p[2]);
    const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    const side = narrow ? 0 : 10, top = H < 400 ? 52 : Math.max(62, H * .15), bottom = Math.max(48, +canvas.parentElement.parentElement.dataset.hand + (H < 400 ? 12 : 44) || 0); // room for your hand and the line of text over it
    const f = Math.min((W - side * 2) / (u1 - u0), (H - top - bottom) / (v1 - v0));
    const sx = f / (W / 2), sv = f / (H / 2);
    const ox = -(u0 + u1) / 2 * sx, oy = (bottom - top) / H - (v0 + v1) / 2 * sv;
    const near = .3, far = 60, P = [sx, 0, 0, 0, 0, sv, 0, 0, -ox, -oy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0];
    // the framing is fixed first, so turning your head looks around instead of zooming
    yaw = lookX;
    c = Math.cos(PITCH + lookY); s = Math.sin(PITCH + lookY);
    const o = view([0, TOP, 0]);
    const cols = [[1, TOP, 0], [0, TOP + 1, 0], [0, TOP, 1]].map(p => view(p).map((v, i) => v - o[i]));
    const origin = view([0, 0, 0]);
    const V = [...cols[0], 0, ...cols[1], 0, ...cols[2], 0, ...origin, 1];
    const vp = [];
    for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
      vp.push([0, 1, 2, 3].reduce((sum, k) => sum + P[k * 4 + row] * V[col * 4 + k], 0));
    }
    const eye = [-Math.sin(yaw) * c, s, Math.cos(yaw) * c];
    const project = p => {
      const v = view(p);
      if (v[2] > -.4) return [v[0] > 0 ? 2 * W : -W, -H]; // beside or behind you: its tag waits in the top corner on that side
      return [(sx * v[0] / -v[2] + ox + 1) * W / 2, (1 - (sv * v[1] / -v[2] + oy)) * H / 2];
    };
    const covers = pts => { // null if none of it is in front of you
      const vs = pts.map(view);
      if (vs.every(v => v[2] > -.2)) return null;
      const xs = vs.map(v => (sx * v[0] / Math.max(.2, -v[2]) + ox + 1) * W / 2), ys = vs.map(v => (1 - (sv * v[1] / Math.max(.2, -v[2]) + oy)) * H / 2);
      return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    };
    return { vp, eye, project, covers };
  }

  // The pictures for this lobby's room, painted on the first visit. Only one lobby's are kept at a time.
  let dressed = null;
  function dress(id) {
    if (dressed && dressed.id === id) return dressed.tex;
    if (dressed) Object.values(dressed.tex).forEach(r.drop);
    const sheets = briefing.paint(id);
    const now = dressed = { id, tex: Object.fromEntries(Object.entries(sheets).map(([k, c]) => [k, r.texture(c, c.width, c.height)])) };
    briefing.finer(id, better => { // the sharp view out of the door and windows, when it is ready
      if (dressed !== now) return;
      for (const [k, c] of Object.entries(better)) { r.drop(now.tex[k]); now.tex[k] = r.texture(c, c.width, c.height); }
      redraw();
    });
    return dressed.tex;
  }

  function room(v) {
    const sheets = dress(v.id);
    briefing.room(r, v.id, sheets, FLOOR, EYE);
    const art = tex('emblem-' + v.id, emblem(v.id, v.lobby), 1024, 1024, `/insignia/${v.id}.png`);
    if (art) { r.mood(1); r.draw('plane', '#fff', [-4.5, 1, -7.53], [1.65, 1, 1.65], Math.PI / 2, 0, 0, { tex: art, unlit: .85 }); r.mood(0); }
  }

  function table(v) {
    // Things on the table jump when a card is slammed down.
    let hop = 0;
    for (const a of anims.values()) {
      const t = blow(a);
      if (t !== null) hop = .11 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t);
    }
    briefing.table(r, v.id, dress(v.id), TOP, FLOOR, hop);
    r.place();
    const badge = tex('emblem-' + v.id, emblem(v.id, v.lobby), 1024, 1024, `/insignia/${v.id}.png`);
    if (badge) r.draw('plane', '#fff', [0, TOP + .006, 0], [2.4, 1, 2.4], 0, 0, 0, { tex: badge, unlit: .7 });
  }

  // Where a player sits and which way they face. The players at your sides turn a little your way,
  // and swing back square to the table (reach: 0..1) as they lean in to lay a card.
  function pose(p, reach = 0) {
    const [pos, facing] = SEATS[p];
    return [pos, facing + (p === 1 ? -.42 : p === 3 ? .42 : 0) * (1 - reach)];
  }
  const reachOf = nod => Math.max(0, Math.min(1, nod));

  function seatPlayer(p) {
    const { seat, cards } = state.players[p];
    const [pos, yaw] = pose(p);
    r.place(pos, yaw);
    briefing.chair(r, state.id, dress(state.id), FLOOR);
    if (!seat) return;
    const [, , , , , , shirt] = PEOPLE[seat.avatar] || PEOPLE[0];
    const uniform = UNIFORMS[seat.avatar] || UNIFORMS[0];
    for (const x of [-.32, .32]) {
      r.sweep(uniform.trousers, [[x, -1.6, -.1, .28], [x * 1.15, -1.66, .38, .26], [x * 1.3, -1.69, .8, .205], [x * 1.3, -1.92, .98, .17],
        [x * 1.3, -2.6, 1.02, .158], [x * 1.3, -3.2, 1, .12]], .08, { pattern: uniform.camo === 'ocp' ? 5 : uniform.camo ? 2 : 1 });
      r.draw('ball', '#17120d', [x * 1.3, -3.4, 1.15], [.22, .16, .36], 0, 0, .4);
      r.draw('ball', '#070504', [x * 1.3, -3.5, 1.15], [.235, .07, .38]); // sole
      r.draw('tube', '#211a12', [x * 1.3, -3.19, 1.0], [.14, .24, .14], 0, 0, .3); // boot top
      for (const z of [1.17, 1.26, 1.35]) r.limb('#8d7a52', [x * 1.3 - .07, -3.27 - (z - 1.17) * .25, z], [x * 1.3 + .07, -3.27 - (z - 1.17) * .25, z], .014);
    }
    const holding = (cards > 0 || [...anims.values()].some(a => a.spot === p));
    const act = acting(p, holding);
    // How they are sitting of their own accord, which gives way while they lay a card.
    const own = moves[p], calm = act ? act.calm : 1, shift = [own.x * calm, own.y * calm, own.z * calm];
    let body = (act ? pose(p, reachOf(act.nod))[1] + act.twist : yaw) + own.yaw * calm;
    let head = own.head && { yaw: own.head.yaw * calm, pitch: own.head.pitch * calm, roll: own.head.roll * calm, eyes: own.head.eyes.map(v => v * calm) };
    if (person(p)) {
      const seen = (company() && eased[p]) || heading(p), far = within(seen.yaw, -1.3, 1.3), neck = within(far, -.85, .85);
      const ahead = heading(p); // their eyes are already where their head is going
      head = { yaw: neck * calm, pitch: seen.pitch * calm, roll: 0, eyes: [within(ahead.yaw - seen.yaw, -.45, .45) * calm, within(ahead.pitch - seen.pitch, -.25, .25) * calm] };
      body += (far - neck - own.yaw) * calm; // past what a neck can do, the shoulders come round
    }
    if (act) { // eyes on the card they are playing
      const down = reachOf(act.nod);
      head = head || { yaw: 0, pitch: 0, roll: 0 };
      head = { ...head, pitch: head.pitch + .14 * down, eyes: [0, .2 * down] };
    }
    // Fiddling: one card is drawn up out of the fan and slid back somewhere else, or the fan is squared up.
    const fiddle = !act && holding && own.fiddle && Math.max(own.fiddle.from, own.fiddle.to) < cards ? own.fiddle : null;
    const grip = idle.grip(cards, fiddle); // the right hand goes to fetch the card being moved
    const busy = grip && { nod: 0, keep: true, left: [0, 0, 0], right: grip.d, grip };
    r.place(pos, body, (act ? act.pitch : 0) + own.pitch * calm, own.roll * calm, shift);
    r.person(seat.avatar, holding, act || busy, !!own.blink, head);
    r.place(pos, body, own.pitch * calm, own.roll * calm, shift); // the fan goes with their hands, but not into a reach
    // Opponents hold their cards facing themselves, so the table sees only the backs.
    if (cards) {
      const back = tex('back', cardBack(), 512, 1024);
      if (!back) return;
      const aside = act ? act.away : 0, tuck = act ? act.tuck : [0, 0, 0];
      // Fanned about a point below the hands, so the bottoms stay together and clear the table.
      for (const card of idle.fan(cards, fiddle)) {
        const a = card.a * (1 - .35 * aside), reach = card.reach;
        r.draw('plane', shirt, [.2 * aside + reach * Math.sin(a) + tuck[0], idle.PIVOT + reach * Math.cos(a) + tuck[1], card.z + tuck[2]], [.36, 1, .52], Math.PI / 2, -a, 0, { tex: back, unlit: .6 });
      }
    }
  }

  // A point of a player's chair space, in the room.
  const inRoom = (p, [x, y, z], reach = 0) => {
    const [pos, yaw] = pose(p, reach), c = Math.cos(yaw), s = Math.sin(yaw);
    return [pos[0] + c * x + s * z, y, pos[2] - s * x + c * z];
  };
  // Each card lies near the middle of the table, on the side of whoever played it. The one from across
  // the table comes on towards you, squarely in front of you, where you can make it out, and your own
  // lies a little further back to leave it room.
  const NEARER = .85, BACK = .25;
  const lies = (p, y, slid = 1) => {
    const s = p === 2 ? slid : 0;
    return inRoom(p, [SPOT[0] * (1 - s), y, SPOT[1] + NEARER * s - (p === 0 ? BACK : 0)], 1);
  };

  function trick() {
    r.place();
    const turns = [0, -.18, 0, .18];
    state.trick.forEach(({ spot, card }, n) => {
      const face = tex('card-' + card, cardFace(card), 512, 1024);
      const turn = turns[spot];
      if (!face) return;
      let at = lies(spot, TOP + .035 + n * .004), size = [.59, 1, .825], tilt = 0, ry = turn;
      const a = anims.get(card);
      // Cards already lying there jump when another is slammed down beside them.
      if (!a) for (const other of anims.values()) {
        const t = blow(other);
        if (t !== null) at = [at[0], at[1] + .2 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - t), at[2]];
      }
      if (a) {
        const u = progress(a), style = lay.styles[a.style];
        const mine = spot === 0; // your own card comes up from your hand
        // A hand can only reach so far: the far card is put down, then slid on over the felt.
        const lying = lies(spot, at[1], style.land > style.release ? 1 : ease(style.release, 1, u));
        const grown = ease(.08, style.release, u), v = Math.min(u, style.release);
        size = [.36 + .23 * grown, 1, .52 + .305 * grown];
        tilt = style.tilt(v)[0];
        if (mine) {
          const [swing, lift, s] = style.hand(v), from = [0, -1, 2.55];
          at = from.map((p, i) => p + (lying[i] - p) * s);
          at[0] += swing; at[1] += lift * .9;
          tilt *= .75;
        } else { // pinched by its near edge, between thumb and fingers
          const hand = handAt(style, v, spot > 0), [x, y, z] = hand.at, half = size[2] / 2;
          const held = [x + .05, y - .02 - .025 * hand.s + half * Math.sin(tilt), z + .15 + half * Math.cos(tilt)];
          const inFan = [rest(spot > 0)[0], -.86, .98], out = ease(0, .14, u);
          at = inRoom(spot, inFan.map((p, i) => p + (held[i] - p) * out), reachOf(style.lean(v)[0]));
        }
        // square to whoever holds it at first, then turned the way it will lie
        const facing = pose(spot, reachOf(style.lean(v)[0]))[1] - Math.PI - turn;
        ry = turn + (1 - ease(.04, style.release, u)) * Math.atan2(Math.sin(facing), Math.cos(facing));
        if (u >= style.release) { // let go
          const t = style.land > style.release ? Math.min(1, (u - style.release) / (style.land - style.release)) : 1;
          const glide = 1 - (1 - t) ** 3;
          at = at.map((p, i) => p + (lying[i] - p) * glide);
          tilt *= 1 - t;
          ry = turn;
          if (a.style === 'flick') { at[1] += .3 * Math.sin(Math.PI * t); ry += Math.PI * 2 * glide; }
        }
        at[1] = Math.max(at[1], TOP + .035 + n * .004 + Math.abs(Math.sin(tilt)) * size[2] / 2); // never through the felt
      }
      r.draw('plane', '#fff', at, size, tilt, 0, 0, { tex: face, unlit: .8, ry });
    });
  }

  function impacts() {
    r.place();
    for (const [card, a] of anims) {
      const t = blow(a);
      if (t === null) continue;
      const [x, , z] = lies(a.spot, TOP, 0); // where it was slammed down
      const spread = 1 - (1 - t) ** 2;
      for (let i = 0; i < 14; i++) { // dust thrown outward
        const angle = i * 2.4, reach = .3 + (.7 + (i % 3) * .2) * spread, size = .045 * (1 - t);
        r.draw('ball', i % 2 ? '#d9c9a0' : '#fff3c4', [x + Math.cos(angle) * reach, TOP + .05 + Math.sin(Math.PI * t) * (.15 + (i % 4) * .08), z + Math.sin(angle) * reach], [size, size, size], 0, 0, 0, { unlit: .8 });
      }
    }
  }

  function paint() {
    const box = canvas.parentElement;
    if (!state || !box || !box.clientWidth) return;
    const W = box.clientWidth, H = box.clientHeight;
    // High definition: always at least two samples per screen pixel, up to three, within what a graphics chip can take.
    const own = devicePixelRatio || 1;
    const dpr = quality === 'low' ? .75 : quality === 'medium' || !sharp ? Math.min(own, 1.5) : Math.min(3, Math.max(2, own), Math.sqrt(7e6 / (W * H)));
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    }
    const cam = camera(W, H);
    let vp = cam.vp;
    for (const a of anims.values()) { // the whole view jolts with a slam
      const t = blow(a);
      if (!shake || t === null || t > .6) continue;
      const jolt = .16 * (1 - t / .6) ** 2;
      vp = vp.slice(); vp[12] += jolt * .5 * Math.sin(t * 70); vp[13] += jolt * Math.cos(t * 55);
    }
    r.begin(vp, cam.eye, [.07, .04, .03, 1]);
    room(state);
    table(state);
    for (let p = 1; p < 4; p++) seatPlayer(p); // you are behind the camera
    trick();
    impacts();
    lastCam = { ...cam, W, H };
    place();
  }

  // What a name must not cover: everyone's cards and hands, the cards on the table and your own, what you are
  // being asked, and less so a face.
  // Each is [left, top, right, bottom, how much it matters, and whose face it is].
  const corners = (x, y0, y1, z0, z1) => [-x, x].flatMap(a => [y0, y1].flatMap(b => [z0, z1].map(c => [a, b, c])));
  const FAN = corners(.72, -1.2, -.3, .7, 1), FACE = corners(.42, -.1, .8, -.2, .4), TRICK = corners(.9, TOP, TOP, -.9, .9);
  function inTheWay({ W, H, covers }, scene, cards) {
    const boxes = [], add = (box, matters, whose) => box && box[2] > 0 && box[0] < W && box[3] > 0 && box[1] < H && boxes.push([...box, matters, whose]);
    for (const p of [1, 2, 3]) if (state.players[p].seat) {
      const [pos, yaw] = pose(p), c = Math.cos(yaw), s = Math.sin(yaw), at = pts => covers(pts.map(([x, y, z]) => [pos[0] + c * x + s * z, y, pos[2] - s * x + c * z]));
      if (state.players[p].cards) add(at(FAN), 10);
      add(at(FACE), 1, p);
    }
    if (state.trick.length) add(covers(TRICK), 10);
    if (cards) { const reach = +scene.dataset.reach || 0; add([W / 2 - reach, H - cards, W / 2 + reach, H], 10); }
    const from = canvas.getBoundingClientRect();
    for (const el of scene.querySelectorAll('#dock.over, #status, #actions')) { const r = el.getBoundingClientRect(); if (r.width && r.height) add([r.left - from.left, r.top - from.top, r.right - from.left, r.bottom - from.top], 8); }
    return boxes;
  }
  // Slides a tag to where it covers the least, no further than it must and never far to the side, so it stays by its
  // owner. min is the highest it may go at a given x.
  function settle(x, y, w, h, W, H, min, boxes) {
    const price = (left, top) => boxes.reduce((sum, b) => sum + b[4] * Math.max(0, Math.min(left + w, b[2]) - Math.max(left, b[0])) * Math.max(0, Math.min(top + h, b[3]) - Math.max(top, b[1])), 12 * Math.hypot(left - x, top - y));
    let best = [x, y], least = price(x, y);
    if (!least) return best;
    for (const to of [x, ...boxes.flatMap(b => [b[0] - w - 6, b[2] + 6])]) {
      const left = within(to, 2, Math.max(2, W - w - 2));
      if (Math.abs(left - x) > W * .2) continue;
      for (const up of [y, min(left), ...boxes.flatMap(b => [b[1] - h - 4, b[3] + 4])]) {
        const top = Math.max(min(left), Math.min(H - h - 2, up)), cost = price(left, top);
        if (cost < least) { least = cost; best = [left, top]; }
      }
    }
    return best;
  }

  // Name tags follow their chairs: above each head, and yours beside your cards.
  function place() {
    if (!lastCam) return;
    const { W, H, project } = lastCam;
    const scene = canvas.parentElement.parentElement, cards = +scene.dataset.hand || 0;
    const boxes = state ? inTheWay(lastCam, scene, cards) : [], waiting = [];
    labels.forEach((label, p) => {
      const [pos] = SEATS[p];
      // Yours ends just left of your fan where there is room, so a long name grows away from your cards. Otherwise it
      // is in the corner. Either way it wraps before it gets to them; on an upright phone it lies below your hands.
      const free = W / 2 - (cards ? +scene.dataset.reach || 0 : 0) - 14;
      if (!p) label.style.maxWidth = `${W < 600 ? W - 16 : free - 8}px`;
      const w = label.offsetWidth, h = label.offsetHeight;
      const mine = W >= 900 && cards ? [free - w / 2, H - .6 * cards] : [w / 2 + 8, H - 8 - h];
      if (!p) scene.style.setProperty('--mine', `${h + 14}px`); // what is asked of you goes above it on a sideways phone
      // On a phone the tag across the table sits closer to its head, clear of the banner.
      const [x, y] = p ? project([pos[0], p === 2 && W < 600 ? 1.02 : 1.45, pos[2]]) : mine, left = Math.max(2, Math.min(W - w - 2, x - w / 2));
      label.style.left = `${left}px`;
      const min = at => (!p ? 2 : at + w > W - 200 ? 48 : 8); // clear of the buttons in the corner
      const top = Math.max(min(left), Math.min(H - h - 2, p ? y - h : y));
      label.style.top = `${top}px`;
      if (!p) boxes.push([left, top, left + w, top + h, 6]);
      else waiting.push({ label, p, left, top, w, h, min, aside: Math.abs(x - W / 2) }); // whoever you are looking at is placed first
    });
    for (const { label, p, left, top, w, h, min } of waiting.sort((a, b) => a.aside - b.aside)) {
      const [x, y] = settle(left, top, w, h, W, H, min, boxes.filter(b => b[5] !== p));
      if (x !== left) label.style.left = `${x}px`;
      if (y !== top) label.style.top = `${y}px`;
      boxes.push([x, y, x + w, y + h, 6]);
    }
  }

  // A single redraw, for when something changes while nothing is moving.
  let queued = false;
  const redraw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; if (canvas.offsetParent && !frame) paint(); });
  };
  // byHand: turned by a finger or the keys, so it stays there and a button offers the way back.
  function look(x, y, byHand) {
    if (locked) return;
    aimX = within(x, -LOOK_SIDE, LOOK_SIDE); aimY = within(y, -LOOK_UP, LOOK_DOWN);
    steered = byHand;
    if (turning()) run();
  }
  // Free look: your head follows the mouse, no button needed. Over your cards it settles back on the table.
  const beyondRest = v => Math.sign(v) * within((Math.abs(v) - .12) / .88, 0, 1); // the middle holds still
  function follow(e) {
    if (!state || !canvas.offsetParent) return;
    if (e.target.closest?.('#chatbox, #camera, #actions, dialog')) return; // reading, typing or choosing: hold still
    const r = canvas.getBoundingClientRect(), cards = +canvas.parentElement.parentElement.dataset.hand || 0;
    const floor = r.bottom - cards;
    if (e.clientY > floor) return look(0, 0, false);
    const x = beyondRest(within(((e.clientX - r.left) / r.width * 2 - 1) / .9, -1, 1));
    const y = beyondRest(within((e.clientY - r.top) / (floor - r.top) * 2 - 1, -1, 1));
    const down = y * upward;
    look(x * LOOK_SIDE * sensitivity, down * (down < 0 ? LOOK_UP : LOOK_DOWN) * sensitivity, false);
  }
  // A finger has nothing to hover with, so on a touch screen a swipe turns your head.
  let grab = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') return follow(e);
    if (!grab || e.pointerId !== grab.id) return;
    const k = 2 / Math.max(320, canvas.clientWidth) * sensitivity;
    look(grab.lx - (e.clientX - grab.x) * k, grab.ly - (e.clientY - grab.y) * k * upward, true);
  });
  let moving = false, held = null, felt = () => {};
  const HEADING = Math.PI * 2, nearest = a => a - HEADING * Math.round(a / HEADING);
  function tilted(e) {
    if (e.alpha === null || e.beta === null || e.gamma === null) return; // a computer, with nothing to feel
    felt();
    if (!moving || locked || grab || !state || !canvas.offsetParent || document.querySelector('dialog[open]')) { held = null; return; }
    const [a, b, g] = [e.alpha, e.beta, e.gamma].map(v => v * Math.PI / 180);
    const east = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), north = Math.cos(a) * Math.sin(b) * Math.cos(g) - Math.sin(a) * Math.sin(g), up = -Math.cos(b) * Math.cos(g);
    const flat = Math.hypot(east, north);
    if (flat < .15) return; // pointing straight up or down it has no left or right
    const yaw = Math.atan2(east, north), rise = Math.atan2(up, flat);
    if (!held) held = { yaw: yaw - aimX / sensitivity, rise: rise + aimY / sensitivity };
    const x = nearest(yaw - held.yaw) * sensitivity, y = (held.rise - rise) * sensitivity;
    // Past the furthest you can look the starting point comes along, so turning back answers at once.
    const inX = within(x, -LOOK_SIDE, LOOK_SIDE), inY = within(y, -LOOK_UP, LOOK_DOWN);
    held.yaw += (x - inX) / sensitivity; held.rise -= (y - inY) / sensitivity;
    if (Math.abs(inX - aimX) + Math.abs(inY - aimY) > .008) look(inX, inY, Math.hypot(inX, inY) > .3);
  }
  matchMedia('(orientation: portrait)').addEventListener?.('change', () => { held = null; if (moving) look(0, 0, false); }); // held another way up now
  canvas.style.touchAction = 'none';
  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: aimX, ly: aimY };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
  });
  const release = () => { grab = null; };
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  canvas.addEventListener('keydown', e => {
    const by = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }[e.key];
    if (!by || locked) return;
    e.preventDefault();
    look(aimX + by[0] * sensitivity, aimY + by[1] * sensitivity * upward, true);
  });
  addEventListener('resize', redraw);

  return {
    canvas,
    repaint() { paint(); },
    gaze: gazing,
    prefs(want) {
      sensitivity = want.sensitivity / 100;
      upward = want.invert ? -1 : 1;
      shake = want.shake;
      if (quality !== want.quality) { quality = want.quality; sharp = true; slow = 0; }
      if (lively !== want.movement) {
        lively = want.movement; slow = 0;
        if (!lively) moves.fill(idle.REST, 1);
        wake();
      }
      redraw();
    },
    onLook(fn) { looked = fn; },
    // Holds your eyes on the table: your head comes back round and stays there until this is turned off.
    lock(on) {
      locked = !!on;
      canvas.style.touchAction = locked ? 'pan-y' : 'none'; // a swipe that cannot turn your head scrolls the page
      if (!locked) return;
      grab = null; aimX = aimY = 0; steered = false;
      if (turning()) run();
    },
    // Looking around by moving the phone. Gives back why it cannot, if it cannot. iPhones ask the player first, and
    // only after a tap.
    async motion(on) {
      removeEventListener('deviceorientation', tilted);
      moving = false; held = null;
      if (!on) { look(0, 0, false); return ''; }
      const Sensor = window.DeviceOrientationEvent;
      if (!Sensor) return 'Not available here';
      try { if (Sensor.requestPermission && await Sensor.requestPermission() !== 'granted') return 'Not allowed'; } catch { return 'Tap to allow'; }
      moving = true;
      const works = new Promise(done => { felt = () => done(true); setTimeout(done, 1500, false); });
      addEventListener('deviceorientation', tilted);
      if (await works) return '';
      removeEventListener('deviceorientation', tilted);
      moving = false;
      return 'Not available here';
    },
    lookAhead() { held = null; lookX = lookY = aimX = aimY = 0; looked(0, 0, false); redraw(); },
    // Someone else at the table has turned their head.
    look(spot, at) {
      const seat = state && state.players[spot].seat;
      if (!seat) return;
      seat.look = at;
      redraw();
    },
    // Moves everyone on by so many seconds and draws them.
    advance(seconds) { if (state) { for (let t = 0; t < seconds; t += .05) live(.05); paint(); } },
    show(next, tags) {
      // Chat messages also arrive as updates: skip the drawing when the table looks the same.
      const changed = JSON.stringify(next) !== JSON.stringify(state);
      // Anything newly on the table gets laid there; a first look at a table just shows it.
      for (const card of anims.keys()) if (!next.trick.some(t => t.card === card)) anims.delete(card);
      if (state && state.id === next.id && !still && !document.hidden) {
        next.trick.forEach(({ spot, card }, n) => {
          if (state.trick.some(t => t.card === card)) return;
          anims.set(card, { spot, start: performance.now(), style: lay.pick(next.trick, n) });
          if (bodies[spot]) bodies[spot].drop();
        });
      }
      // Whoever takes a trick nods.
      if (state && state.id === next.id && state.trick.length > 2 && !next.trick.length) next.players.forEach((o, p) => { if (p && o.turn) bodies[p].nod(); });
      state = next; labels = tags;
      if (changed) paint(); else place();
      if (anims.size || company()) run();
    },
  };
})();
