'use strict';
// What a seated player does between plays, so nobody sits like a statue: breathing, shifting weight,
// leaning back or in, looking about, nodding, flinching at a slam and fiddling with their cards.
const idle = (() => {
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Ways of sitting: [bend forward, lean sideways, turn, slide sideways, slide forward].
  const POSTURES = [
    [0, 0, 0, 0, 0], // upright
    [-.085, 0, 0, 0, -.02], // back in the chair
    [.028, 0, 0, 0, .03], // up to the table
    [-.01, .06, .04, -.035, 0], // weight on one side
    [-.01, -.06, -.04, .035, 0], // and on the other
    [-.02, .02, .13, 0, 0], // turned in the seat
    [-.02, -.02, -.13, 0, 0],
    [-.07, .045, -.06, -.025, -.02], // slouched
  ];
  const BODY = ['pitch', 'roll', 'yaw', 'x', 'z'], HEAD = ['headYaw', 'headPitch', 'headRoll'];

  // ---------- the hands and the fan ----------
  // All in the chair's own space. k is which hand: -1 the right (the one that sorts), 1 the left.
  const SPREAD = .09, LIFT = .12, SORT = 2.3, SQUARE = .9;
  const PIVOT = -1.13; // the height the cards fan out about, just below the hands
  const ELBOW = [.5, -.55, .7]; // which way the right elbow points while that arm is raised
  const ease = (a, b, t) => { const u = clamp((t - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);

  // A hand holding the fan from below: the fingers pass under every card and come up in front of them,
  // the thumb stays behind.
  function hold(k) {
    return {
      palm: [k * .2, -1.038, .74], roll: k * .1,
      fingers: [-1.035, -1.048, -1.058, -1.062].map((low, n) => {
        const x = k * (.125 + n * .05);
        return [[x, -1.035, .8, .032], [x, low, .882, .029], [x, low + .008, .98, .025], [x, -.945 - (n === 3 ? .02 : 0), .996, .022]];
      }),
      thumb: [[k * .17, -1.03, .71, .05], [k * .12, -1, .8, .037], [k * .08, -.93, .87, .027]],
    };
  }

  // Where the right hand goes on its way to a card and back. It lets go downwards, comes up behind the fan
  // and takes the card by its top edge, so it never has to pass through any of them.
  const REST_HAND = hold(-1);
  const under = (palmZ, zs) => ({
    ...REST_HAND, palm: [-.2, -1.04, palmZ],
    fingers: REST_HAND.fingers.map(f => {
      const [x, low] = f[1];
      return f.map((p, j) => (j ? [x, j === 3 ? low - .004 : low, zs[j - 1], p[3]] : p));
    }),
  });
  const DOWN = under(.74, [.885, .955, .995]), LOW = under(.72, [.83, .86, .882]);
  LOW.thumb = REST_HAND.thumb.map(([x, y, z, r]) => [x, y, z - .03, r]);
  const WIDTH = [.031, .029, .025, .022];
  const BEHIND = (() => {
    const P = [-.2, -.96, .62], off = (x, y, z, r) => [P[0] + x, P[1] + y, P[2] + z, r];
    return {
      palm: P, roll: -.1,
      fingers: [0, 1, 2, 3].map(n => [[0, 0, .06], [0, .025, .12], [0, .06, .16], [0, .1, .18]].map((p, j) => off(.075 - n * .05, p[1], p[2], WIDTH[j]))),
      thumb: [off(.03, 0, -.02, .05), off(.07, .03, .05, .037), off(.1, .07, .1, .026)],
    };
  })();
  // The hand at the top of a card leaning at angle a: "over" reaches above it, "pinch" has the fingers
  // down its face and the thumb on its back.
  function atTop(a, up, pinch, z = .92) {
    const c = Math.cos(a), s = Math.sin(a), R = .73 + up, x = R * s, y = PIVOT + R * c;
    const back = .872 + (z - .025 - .872) * ease(.5, 1, up / LIFT); // where the thumb tip goes
    const at = (t, u, z, r) => (r === undefined ? [x + t * c + u * s, y - t * s + u * c, z] : [x + t * c + u * s, y - t * s + u * c, z, r]);
    const over = [[.055, .83], [.072, .87], [.074, .9], [.068, .915]], down = [[.055, .86], [.072, .935], [.04, .99], [-.035, .992]];
    return {
      palm: at(0, pinch ? .065 : .07, pinch ? .78 : .76), roll: -a,
      fingers: [0, 1, 2, 3].map(n => (pinch ? down : over).map(([u, z], j) => at(.066 - n * .044, u, z, WIDTH[j]))),
      thumb: pinch ? [at(.07, .045, .765, .05), at(.085, 0, back - .034, .037), at(.088, -.055, back - .004, .026)]
        : [at(.07, .05, .75, .05), at(.085, .01, .808, .037), at(.09, -.03, .861, .026)],
    };
  }
  const slotAngle = (slot, cards) => (slot - (cards - 1) / 2) * SPREAD;
  // How the card being sorted stands at this moment: which place it has reached and how far it is drawn up.
  const moving = f => ({ slide: ease(.52, .68, f.done), up: LIFT * (ease(.42, .53, f.done) - ease(.67, .76, f.done)) });

  // Every card of the fan, in order: its lean, how far out from the pivot it is and how near the table.
  function fan(cards, f) {
    const sorting = f && f.kind === 'sort';
    const spread = f && f.kind === 'square' ? 1 - .55 * Math.sin(Math.PI * f.done) : 1;
    const { slide, up } = sorting ? moving(f) : { slide: 0, up: 0 };
    return Array.from({ length: cards }, (_, i) => {
      let slot = i, held = false;
      if (sorting) {
        if (i === f.from) { slot = f.from + (f.to - f.from) * slide; held = true; }
        else if (i > f.from && i <= f.to) slot = i - slide; // the others close up behind it and make room
        else if (i < f.from && i >= f.to) slot = i + slide;
      }
      return { a: slotAngle(slot, cards) * spread, reach: .47 + (held ? up : 0), z: .92 + slot * .0028 + (held ? .008 * Math.min(1, up / .05) : 0) };
    });
  }

  // The right hand while it sorts, and how far from its usual place it has gone (away: 0 to 1).
  function grip(cards, f) {
    if (!f || f.kind !== 'sort') return null;
    const t = f.done, start = slotAngle(f.from, cards), end = slotAngle(f.to, cards);
    const { slide, up } = moving(f);
    const taken = () => atTop(start + (end - start) * slide, up, true, fan(cards, f)[f.from].z);
    const keys = [[0, REST_HAND], [.07, DOWN], [.13, LOW], [.22, BEHIND], [.34, atTop(start, 0, false)], [.42, atTop(start, 0, true)],
      [.76, atTop(end, 0, true)], [.82, atTop(end, 0, false)], [.9, BEHIND], [.95, LOW], [.98, DOWN], [1, REST_HAND]];
    let n = 1;
    while (n < keys.length - 1 && t > keys[n][0]) n++;
    const [t0, a] = keys[n - 1], [t1, b] = keys[n], u = ease(t0, t1, t);
    const pose = t >= .42 && t <= .76 ? taken() : {
      palm: mix(a.palm, b.palm, u), roll: mix(a.roll, b.roll, u), fingers: mix(a.fingers, b.fingers, u), thumb: mix(a.thumb, b.thumb, u),
    };
    pose.d = pose.palm.map((v, i) => v - REST_HAND.palm[i]);
    pose.away = ease(.1, .34, t) - ease(.82, .95, t);
    return pose;
  }

  // An arm whose wrist has moved by "shift": the upper arm and forearm keep their lengths and the elbow
  // goes wherever that puts it, coming forward round the body the further the hand is from the fan.
  // "rest" is the arm's path of [x, y, z, radius]: shoulder first, elbow fourth, wrist last.
  function bend(rest, k, shift, away, out2 = ELBOW) {
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const by = (v, s) => [v[0] * s, v[1] * s, v[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const unit = v => by(v, 1 / (Math.hypot(...v) || 1));
    const socket = rest[1], elbow = rest[3], wrist = rest[6];
    const upper = Math.hypot(...sub(elbow, socket)), fore = Math.hypot(...sub(wrist, elbow));
    // A long reach takes the shoulder with it, as far as a shoulder goes.
    const to = add(wrist, shift), span = Math.hypot(...sub(to, socket));
    const give = by(unit(sub(to, socket)), clamp(span - (upper + fore) * .93, 0, .34));
    const shoulder = add(socket, give), reach = sub(to, shoulder), line = unit(reach);
    const far = Math.max(Math.abs(upper - fore) + .01, Math.min(upper + fore - .005, Math.hypot(...reach)));
    const along = (upper * upper - fore * fore + far * far) / (2 * far), out = Math.sqrt(Math.max(0, upper * upper - along * along));
    const usual = unit(sub(elbow, socket)), raised = unit([k * out2[0], out2[1], out2[2]]);
    const pole = add(usual, by(sub(raised, usual), away));
    const bent = add(add(shoulder, by(line, along)), by(unit(sub(pole, by(line, dot(pole, line)))), out));
    // Points along a bone keep their place along it.
    const carry = (p, a, b, a2, b2) => {
      const bone = sub(b, a), t = dot(sub(p, a), bone) / dot(bone, bone), off = sub(p, add(a, by(bone, t)));
      return add(add(a2, by(sub(b2, a2), t)), off);
    };
    return rest.map((p, n) => {
      let q = p;
      if (n === 0) q = add(p, by(give, .45));
      else if (n === 1) q = shoulder;
      else if (n === 2) q = carry(p, socket, elbow, shoulder, bent);
      else if (n === 3) q = bent;
      else if (n === 4) q = carry(p, elbow, wrist, bent, to);
      else if (n === 5) q = add(by(carry(p, elbow, wrist, bent, to), .5), by(add(p, shift), .5)); // the wrist stays fairly straight
      else if (n === 6) q = to;
      return [q[0], q[1], q[2], p[3]];
    });
  }

  function body() {
    const at = {}, speed = {}, want = {};
    for (const k of [...BODY, ...HEAD]) at[k] = speed[k] = want[k] = 0;
    let clock = 0, posture = 0, shiftAt = rand(.5, 5), lookAt = rand(.3, 2), fiddleAt = rand(3, 12), fiddle = null, nodding = 0, watching = false;
    let blinkAt = rand(1, 4), shut = 0, dartAt = rand(.4, 2), dart = [0, 0], noticeAt = null, neck = .42, turned = 0;
    const pace = rand(1.45, 1.85), phase = rand(0, 7);

    // A spring that never bounces: moves start gently and arrive gently.
    const follow = (k, time, dt) => {
      const w = 2 / time;
      speed[k] += (w * w * (want[k] - at[k]) - 2 * w * speed[k]) * dt;
      at[k] += speed[k] * dt;
    };
    function sit() {
      let next = Math.floor(rand(0, POSTURES.length - 1));
      if (next >= posture) next++; // always a different one
      posture = next;
      POSTURES[next].forEach((v, i) => { want[BODY[i]] = v * rand(.75, 1.1); });
    }
    const blink = () => { shut = clock + rand(.11, .16); blinkAt = clock + (Math.random() < .14 ? .3 : rand(2.8, 7)); }; // now and then twice
    function gaze(yaw, pitch) {
      const sweep = Math.abs(clamp(yaw, -.95, .95) - at.headYaw);
      neck = .3 + .24 * Math.min(1, sweep); // a long look takes longer than a glance
      if (sweep > .45) blink(); // eyes close over a big shift
      want.headYaw = clamp(yaw, -.95, .95);
      want.headPitch = pitch;
      want.headRoll = Math.random() < .35 ? rand(-.09, .09) : 0;
    }
    // views: angles to the other players, the middle of the table, whoever's turn it is, and any card being laid.
    function think(views, cards) {
      if (clock >= shiftAt) { sit(); shiftAt = clock + rand(4, 10); }
      // Nobody turns to a card the instant it moves.
      if (views.play === null) noticeAt = null;
      else if (noticeAt === null) noticeAt = clock + rand(.08, .45);
      if (views.play !== null) { if (clock >= noticeAt) { watching = true; gaze(views.play, .22); } }
      else if (watching) { watching = false; lookAt = clock + rand(.4, 1.1); }
      else if (clock >= lookAt) {
        const roll = Math.random(), myTurn = views.turn === 'own';
        if (roll < (myTurn ? .65 : .24)) gaze(rand(-.1, .1), .3); // down at their cards
        else if (!myTurn && views.turn !== null && roll < .6) gaze(views.turn, 0);
        else if (roll < .72) gaze(views.table + rand(-.12, .12), .23);
        else if (roll < .9) gaze(views.others[Math.floor(rand(0, views.others.length))], -.05);
        else gaze(rand(-.8, .8), rand(-.27, -.12)); // up and about the room
        lookAt = clock + rand(1.3, 4);
      }
      if (clock >= fiddleAt) {
        if (cards > 2 && views.play === null && views.turn !== 'own') {
          // The right hand only sorts among the cards it can comfortably reach.
          const reachable = Math.min(cards, Math.floor((cards - 1) / 2 + 1.5) + 1), pairs = [];
          for (let a = 0; a < reachable; a++) for (let b = 0; b < reachable; b++) if (Math.abs(a - b) > 1) pairs.push([a, b]);
          const [from, to] = pairs[Math.floor(rand(0, pairs.length))] || [0, 0];
          fiddle = { kind: pairs.length && Math.random() < .65 ? 'sort' : 'square', start: clock, from, to };
          gaze(rand(-.06, .06), .28);
          lookAt = clock + 2.4;
        }
        fiddleAt = clock + rand(7, 17);
      }
    }
    return {
      // Moves on by dt seconds and says how the player is sitting now.
      step(dt, views, cards) {
        for (let left = Math.min(dt, .25); left > 1e-4; left -= 1 / 60) {
          const d = Math.min(left, 1 / 60);
          clock += d;
          think(views, cards);
          for (const k of BODY) follow(k, .85, d);
          for (const k of HEAD) follow(k, neck, d);
          // the shoulders come a little way round after the head
          turned += (at.headYaw * .2 - turned) * Math.min(1, d * 2.2);
          if (clock >= blinkAt) blink();
          if (clock >= dartAt) { dart = Math.random() < .35 ? [0, 0] : [rand(-.14, .14), rand(-.08, .08)]; dartAt = clock + rand(.5, 2.4); }
        }
        // Never quite still, and the head stays level while the body under it leans.
        const sway = .011 * Math.sin(clock * .71 + phase) + .006 * Math.sin(clock * 1.87 + phase * 3);
        const bobble = .008 * Math.sin(clock * .53 + phase * 2) + .005 * Math.sin(clock * 1.31);
        const breath = Math.sin(clock * pace + phase);
        let done = 0, nod = 0;
        if (fiddle) {
          if (views.turn === 'own') fiddle.start -= 2 * Math.min(dt, .25); // their turn: finish up quickly
          done = (clock - fiddle.start) / (fiddle.kind === 'sort' ? SORT : SQUARE);
          if (done >= 1 || cards <= Math.max(fiddle.from, fiddle.to)) fiddle = null;
        }
        if (clock < nodding) nod = .15 * Math.sin((nodding - clock) / .9 * Math.PI * 4) ** 2;
        return {
          // Never so far forward that the hands reach the felt.
          pitch: clamp(at.pitch - .007 * breath, -.11, .034), roll: at.roll, yaw: at.yaw + turned,
          x: at.x, y: .006 * breath, z: at.z,
          head: {
            yaw: at.headYaw - turned + sway, pitch: clamp(at.headPitch - at.pitch * .7 + .012 * breath + bobble + nod, -.3, .33), roll: at.headRoll - at.roll * .8,
            // the eyes get there first, then settle back as the head catches up
            eyes: [clamp(want.headYaw - at.headYaw + dart[0], -.45, .45), clamp(want.headPitch - at.headPitch + dart[1], -.25, .25)],
          },
          blink: clock < shut,
          fiddle: fiddle && { ...fiddle, done },
        };
      },
      // Somebody slammed a card down: rock back and look up.
      jolt() { speed.pitch -= .55; speed.headPitch -= 1.3; speed.roll += rand(-.18, .18); want.pitch = -.07; },
      // Their hands are wanted for a card: forget the fiddling, so it doesn't pick up again half way.
      drop() { fiddle = null; },
      // Pleased with themselves: two quick nods.
      nod() { nodding = clock + .9; },
    };
  }
  const REST = { pitch: 0, roll: 0, yaw: 0, x: 0, y: 0, z: 0, head: null, fiddle: null };
  return { body, REST, hold, fan, grip, bend, PIVOT };
})();
if (typeof module !== 'undefined') module.exports = idle;
