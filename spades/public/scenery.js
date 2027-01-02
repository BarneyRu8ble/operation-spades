'use strict';
// What is outside each room, rendered in the browser to look like a view rather than a drawing. Each room
// stands in one stretch of country that goes round it, and the door and both windows look out on their own
// parts of it: one skyline, one sun, one scale. Every view is built in depth: things close to the door, a middle distance with roads, water and
// buildings, and country going off into the haze, with the sun throwing shadows across all of it.
// Nothing is downloaded. A small picture is made at once, and a sharp one follows from a background thread.

// Everything that renders is inside this one function, because its source is also what the thread runs.
// Q is the number of picture dots for each unit of a view. The door looks at the units round 512 across, and the
// windows at what lies further round: to the left of that where the door is on the right, and the other way about.
function sceneryKit(Q) {
  const MID = 512, HOR = 460, F = 900, TAU = Math.PI * 2;
  // What each opening shows: from and to, across and down. HOR is the skyline in all of them.
  const OPENINGS = {
    1: { door: [304, 721, 312, 1136], back: [6, 264, 62, 548], window: [-452, -34, 262, 688] },
    '-1': { door: [304, 721, 312, 1136], back: [760, 1018, 62, 548], window: [1060, 1478, 262, 688] },
  };
  let spans = OPENINGS[1]; // those of the room being drawn
  const canvas = (w, h) => (typeof document === 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  const lattice = (() => { const rand = seeded(131), d = new Float32Array(65536); for (let i = 0; i < d.length; i++) d[i] = rand(); return d; })();
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
    const a = lattice[y0 | x0] + (lattice[y0 | x1] - lattice[y0 | x0]) * u, b = lattice[y1 | x0] + (lattice[y1 | x1] - lattice[y1 | x0]) * u;
    return a + (b - a) * v;
  }
  // Noise on noise, each finer and fainter: 0 to 1, mostly round the middle.
  function fbm(x, y, n = 4) {
    let sum = 0, amp = .5;
    for (let i = 0; i < n; i++) { sum += amp * noise(x, y); x = x * 2.03 + 17.3; y = y * 2.03 + 9.1; amp *= .5; }
    return sum + amp;
  }
  // The same, folded so that it swells into round heads with creases between them, as a tall cloud does.
  function billow(x, y, n = 5) {
    let sum = 0, amp = .5;
    for (let i = 0; i < n; i++) { sum += amp * Math.abs(2 * noise(x, y) - 1); const t = x * 1.66 - y * 1.24 + 11.7; y = x * 1.24 + y * 1.66 + 5.3; x = t; amp *= .52; } // turned each time, so no grid shows
    return sum;
  }
  // How much of a line so wide still shows z away, lying across the view or running away from you: none once it is finer than a dot.
  const acrossView = (z, wide) => clamp(wide * 4600 / (z * z)), alongView = (z, wide, x = 0) => Math.min(clamp(wide * 1100 / z), clamp(wide * 4600 / (z * Math.abs(x) + .001)));
  // Stones and crumbs on bare earth, each lit on the left and with its shade on the right: what to add to the ground's brightness.
  function pebbles(x, z, size, share) {
    if (z > size * 130) return 0;
    const u = x / size, w = z / size, i = Math.floor(u), j = Math.floor(w), k = ((j & 255) << 8) | (i & 255), a = lattice[k];
    if (a > share) return 0;
    const b = lattice[(k + 7919) & 65535], r = .15 + .2 * lattice[(k + 3571) & 65535], ex = u - i - .36 - .28 * b, ez = w - j - .36 - .28 * (1 - b), d = Math.hypot(ex, ez * 1.2) / r;
    if (d < 1) return .1 + .3 * (1 - d) - ex / r * .24;
    return d < 1.7 && ex > -r * .3 ? -.3 * (1.7 - d) : 0;
  }
  // Trodden earth or gravel, from its pale top to its darker hollows, with its stones.
  function earth(x, z, a, b, stones = .17) {
    const c = mix(a, b, smooth(.34, .68, fbm(x * .9 + 5, z * .9, 4)));
    return times(c, 1 + pebbles(x, z, .38, stones) * .62 + pebbles(x + 3.3, z + 7.1, .17, stones + .12) * .55);
  }
  let bare = 0; // set by a view's ground where it is earth, stone or paving rather than grass: 0 to 1

  // Sharp crests and round hollows, for mountains.
  const crest = (x, y) => { const a = 1 - Math.abs(2 * noise(x, y) - 1); return a * a; };

  // ---------- the sky ----------
  function sky(v, x, y) {
    const up = (HOR - y) / F, t = Math.pow(clamp(up / .5), .6);
    let c = t < .35 ? mix(v.sky[2], v.sky[1], t / .35) : mix(v.sky[1], v.sky[0], (t - .35) / .65);
    if (v.night) {
      const sx = Math.floor(x * .8), sy = Math.floor(y * .8), star = lattice[((sy & 255) << 8 | (sx & 255)) ^ ((sx >> 8) * 7919 + (sy >> 8) * 3571) & 65535];
      if (star > .9955 && up > .01) c = mix(c, [255, 255, 255], (star - .9955) * 210 * Math.max(0, 1 - Math.hypot(x * .8 - sx - .5, y * .8 - sy - .5) * 1.6));
      // the northern lights: curtains, bright along the lower hem and streaked upward
      for (const [base, ripple, color, much] of v.aurora) {
        const hem = base + (fbm(x / 260 + ripple, ripple, 3) - .5) * .2, above = up - hem;
        if (above > -.05) {
          const fold = noise(x / 46 + noise(x / 90, ripple) * 3, ripple + 4), ray = .45 + .55 * noise(x / 7 + fold * 2, ripple);
          const k = smooth(-.035, .02, above) * Math.exp(-Math.max(0, above) * 8) * (.35 + .9 * fold) * ray * much;
          c = mix(c, mix(color, [150, 90, 220], smooth(.08, .26, above) * .7), clamp(k));
        }
      }
    }
    if (v.sun) {
      const [sx, sy, color, glow, size] = v.sun, d = Math.hypot(x - sx, (y - sy) * 1.15);
      c = mix(c, color, clamp(Math.exp(-d / 210) * glow * .75 + Math.exp(-d / 60) * glow * .45));
      if (size) c = mix(c, v.disc || [255, 252, 232], smooth(size + 1.5, size - 1.5, d));
    }
    // thin high cloud, drawn out by the wind, or a whole lid of it on a dull day
    const cl = v.clouds;
    if (cl && up > -.004) {
      const k = 1 / (Math.max(up, 0) + .11), u = ((x - MID) / F) * k * cl.scale + cl.seed, w = k * cl.scale * 1.7;
      const thick = fbm(u, w, 5), cover = smooth(cl.from, cl.from + (cl.soft || .16), thick);
      if (cover > 0) {
        const sunward = fbm(u + cl.toward * .12, w - .2, 4), light = clamp(.55 + (thick - sunward) * 3.4 - smooth(cl.from + .12, cl.from + .4, thick) * .35);
        c = mix(c, mix(cl.dark, cl.lit, light), cover * smooth(-.004, .05, up) * (cl.much || .96));
      }
    }
    // heaped clouds with flat bases, bank behind bank down to the horizon: [base, height, width, how many, seed]
    for (const [base, tall, size, many, seed] of v.heaps || []) {
      if (up < base - .012 || up > base + tall * 1.15) continue;
      const px = x / size + seed, mass = smooth(1 - many, 1.16 - many * .75, fbm(px * .55, seed * 1.7, 2));
      if (mass < .03) continue;
      const body = (q, e) => 1 - (e - base) / (tall * (.25 + .75 * mass)) + (billow(q * 2.1, (e * F / size) * 2.5 + seed, 5) - .42) * 1.5;
      const thick = body(px, up), edge = smooth(.02, .2, thick) * smooth(-.008, .006, up - base + (noise(px * 5, seed) - .5) * .008) * smooth(.03, .2, mass);
      if (edge <= 0) continue;
      const side = v.light[0] < 0 ? -1 : 1, toward = body(px + side * .085, up + 13 * size / F / 190);
      const light = clamp(.46 + (thick - toward) * 1.35 + .36 * clamp((up - base) / tall));
      const k = v.cumulus || cl, far = clamp(1 - base / .09) * .45; // those near the horizon are far off, and hazy
      c = mix(c, mix(mix(k.dark, k.lit, light), v.sky[2], far), edge * (v.heapy || .97));
    }
    return c;
  }

  // ---------- the ground and what is built on it ----------
  let under = null; // the building the last height came from
  function surface(v, x, z) {
    under = null;
    let h = v.height(x, z);
    if (v.sea !== undefined && h < v.sea) h = v.sea;
    if (z > v.built) return h;
    for (const s of v.builds) {
      const dx = x - s.x, dz = z - s.z;
      if (dz < 0 || dz > s.d || dx < -s.w / 2 || dx > s.w / 2) continue;
      let top = s.base + s.h;
      if (s.roof === 'gable') top += s.rise * (1 - Math.abs(dx) / (s.w / 2));
      else if (s.roof === 'ridge') top += s.rise * (1 - Math.abs(dz - s.d / 2) / (s.d / 2));
      else if (s.roof === 'arch') top = s.base + s.h * Math.sqrt(Math.max(0, 1 - (2 * dx / s.w) ** 2));
      else if (s.roof === 'spire') top += s.rise * Math.max(0, 1 - Math.max(Math.abs(dx) / (s.w / 2), Math.abs(dz - s.d / 2) / (s.d / 2)));
      else if (s.rough) top += (noise(x * 2.3, z) - .5) * s.rough;
      if (top > h) { h = top; under = s; }
    }
    return h;
  }

  // The face of a building at u along it and v up it. near: 0 far off to 1 close by, where fine lines show.
  function facing(v, s, u, up, side, near) {
    const wide = side ? s.D : s.W;
    let c;
    if (s.style === 'brick') {
      const row = Math.floor(up / .3), along = u / .62 + (row % 2) * .5;
      c = times(s.color, .8 + .3 * noise(Math.floor(along) * 3.7, row * 5.1) + .18 * (fbm(u * .3, up * .4, 3) - .5));
      if (near > .2 && (up / .3 - row < .16 || along - Math.floor(along) < .08)) c = mix(c, [176, 164, 150], .45 * near);
      c = mix(c, [44, 42, 44], smooth(.45, .75, fbm(u * .9 + 3, up * .12, 3)) * .4); // soot, run down by the rain
    } else if (s.style === 'stone') {
      const row = Math.floor(up / .45 + noise(u * .8, 3) * .6), along = u / .9 + noise(row * 7.3, 1) * 3;
      c = times(s.color, .8 + .32 * noise(Math.floor(along) * 5.3, row * 3.9) + .22 * (fbm(u * .7, up * .7, 3) - .5));
      const joint = up / .45 + noise(u * .8, 3) * .6 - row;
      if (near > .2 && (along - Math.floor(along) < .08 || joint < .12)) c = times(c, 1 - .3 * near);
    } else if (s.style === 'metal') {
      c = times(s.color, .84 + .22 * Math.sin(u * 9) * near + .14 * noise(u * .7, up * .9));
      c = mix(c, [138, 92, 60], smooth(.6, .72, noise(u * 1.4 + 40, up * .35)) * .5);
      if (!side && s.roof === 'arch') {
        const a = Math.abs(u - wide / 2), b = Math.abs(a - 2.5);
        if (a < 1.05 && up < 2.5) return a > .9 || up > 2.36 ? times([196, 190, 168], .9) : a < .05 ? [30, 30, 28] : times([74, 84, 66], .8 + .3 * noise(u * 9, up) - (Math.abs(up - 1.2) < .05 ? .25 : 0));
        if (b < .62 && up > 1.15 && up < 2.25) return b > .5 || up < 1.27 || up > 2.13 || b < .05 || Math.abs(up - 1.7) < .05 ? times([206, 200, 180], .9) : mix([26, 34, 44], v.sky[1], clamp((up - 1.2) * .7));
        if (Math.abs(Math.hypot((u - wide / 2) / (s.W / 2), up / s.H) - .965) < .035) return times(s.color, .6); // the rim
      }
    } else if (s.style === 'planks') {
      const row = Math.floor(up / .32);
      c = times(s.color, .78 + .34 * noise(row * 5.7, Math.floor(u / 3.1 + row * .37) * 3.1) + .16 * (noise(u * 1.3, up * 22) - .5));
      if (near > .2 && up / .32 - row < .14) c = times(c, 1 - .42 * near);
    } else if (s.style === 'canvas') {
      c = times(s.color, .82 + .36 * fbm(u * 1.3, up * 1.3, 3) + .08 * Math.sin(u * 3.1 + up));
      const flap = (1 - up / (s.H + s.R)) * wide * .2 - Math.abs(u - wide / 2);
      if (!side && flap > 0) c = s.lit ? mix([470, 330, 170], [250, 128, 56], clamp(up / s.H * .5 + noise(u * 4, up * 4) * .4)) : times(s.color, .2 + .14 * smooth(.5, 0, flap));
      else if (s.lit) c = mix(c, [330, 214, 118], .42 * clamp(1.15 - Math.abs(u - wide / 2) / (wide * .55)) * clamp(1.25 - up / (s.H + s.R)));
      if (!side && flap < 0 && flap > -.16) c = times(c, 1.2); // the flap, tied back
      if (near > .3 && Math.abs((u * .8) % 1 - .5) < .03) c = times(c, .86); // seams
      return c;
    } else {
      c = times(s.color, .86 + .22 * fbm(u * .55, up * .55, 4));
      c = mix(c, [110, 92, 70], clamp((1.3 - up) * .5) * fbm(u * 2, up * 2, 3));
      c = mix(c, times(s.color, .72), smooth(.56, .72, fbm(u * .8 + 7, up * .25, 3)) * .5);
    }
    if (s.ivy) { // creeper from the ground up one corner
      const climb = fbm(u * .9 + s.x, up * .9, 4) - up / (s.H * 1.5) - u / wide * .45;
      if (climb > .1) return times(mix([34, 60, 24], [96, 126, 48], noise(u * 7, up * 7)), .75 + .4 * noise(u * 3, up * 3 + 5));
    }
    // windows and a door
    if (s.glass !== false && s.style !== 'metal' && up > .2 && up < s.H - .35) {
      const cols = Math.max(1, Math.round(wide / 2.6)), cw = wide / cols, col = Math.floor(u / cw), row = Math.floor(up / 2.9);
      const fx = u / cw - col, fy = up / 2.9 - row, across = Math.abs(fx - .5);
      if (!side && s.door && row === 0 && col === Math.floor(cols / 2) && across < .23 && fy < .84) {
        if (across > .18 || fy > .78) return times([214, 204, 182], .8);
        return times(s.doorway || [92, 62, 40], .62 + .4 * noise(u * 14, up) - (fy > .7 ? .2 : 0));
      }
      if (across < .23 && fy > .3 && fy < .82) {
        const chance = noise(col * 7.7 + s.x, row * 3.3 + s.z), lamp = chance < (s.lit || 0);
        let pane = mix([24, 30, 40], v.sky[1], clamp((fy - .5) * 1.3 + noise(u * 1.3 + up, up * .8) * .35) * .8);
        if (lamp) pane = mix([255, 214, 130], [206, 126, 50], clamp(noise(u * 4, up * 4) * .8 + (fy - .5)));
        if (near > .15 && (across < .02 || Math.abs(fy - .56) < .022 || across > .195 || fy < .34 || fy > .782)) pane = times([214, 206, 186], lamp ? .7 : .86);
        else if (fy > .74 || fx < .32) pane = times(pane, .7); // the glass lies back in the wall
        return pane;
      }
      if (s.boxes && across < .29 && fy > .22 && fy < .34) { const n = noise(u * 11, up * 11); return n > .62 ? [212, 56, 60] : n > .52 ? [236, 168, 176] : times([62, 96, 40], .6 + n); }
      if (across < .28 && fy > .24 && fy <= .3) c = times([205, 195, 172], .9); // sill
      if (across < .27 && fy >= .82 && fy < .87) c = times(c, .78);
      if (s.shutters && across >= .23 && across < .35 && fy > .3 && fy < .82) c = times(s.shutters, (up * 11) % 1 < .3 ? .66 : 1);
    }
    return c;
  }
  function roofing(s, u, up, near) {
    if (s.style === 'canvas') { // stretched over the ridge, sagging a little between the ropes
      const c = times(s.roofColor, .84 + .26 * fbm(u * .9, up * 1.3, 3) + .07 * Math.sin(u * 2.4)), seam = Math.abs((u * .5) % 1 - .5) < .02;
      return s.lit ? mix(c, [300, 196, 110], .16 + .2 * clamp(1 - up / s.R)) : seam && near > .3 ? times(c, .84) : c;
    }
    const c = times(s.roofColor, .72 + .44 * noise(Math.floor(u / .34) * 3.1, Math.floor(up / .28) * 5.7) * near + .2 * (1 - near) + .26 * (fbm(u * .4, up * .4, 3) - .3));
    if (s.snowy) return times(s.roofColor, .94 + .08 * fbm(u, up, 2));
    const old = mix(c, [112, 112, 74], smooth(.55, .72, fbm(u * .6 + 9, up * .7, 3)) * .4); // lichen
    return near > .2 && (up / .28) % 1 < .22 ? times(old, .7) : old;
  }

  // ---------- the picture ----------
  // How wide a shadow each kind of thing throws, and how high up it is carried, as parts of its height.
  const THROWS = { tree: [.33, .6], olive: [.42, .55], pine: [.15, .45], snowpine: [.15, .45], cypress: [.08, .5], palm: [.3, .8], trunk: [.05, .5], bush: [.7, .4], rock: [.7, .3], haystack: [.5, .4], cow: [.6, .5], grass: [0], flowers: [0], fern: [0], smoke: [0], chute: [0], gull: [0] };

  // How far each kind of thing takes part in standing taller near by: those that are tall already hardly do.
  const GROWS = { tree: .2, olive: .25, pine: .2, snowpine: .2, cypress: .25, palm: .22, trunk: 0, grass: .5, flowers: .5, fern: .5, bush: .6, rock: .7, windpump: .3, tower: .4, crane: .45, colors: .5, sailboat: .3, lst: 0, destroyer: 0, carrier: 0, ribs: .8, sock: .6, canoe: .3, cutter: 0 };
  const LOOSE = new Set(['crate', 'sandbags', 'smoke']); // may stand on something, at a height of their own

  // side: which wall has the door, 1 the right and -1 the left. Gives the pictures for the door, the back window and the side window.
  function render(kind, side) {
    spans = OPENINGS[side]; big = .8;
    const v = VIEWS[kind](), f = F * Q, all = v.builds = (v.builds || []).map(s => (s.g ? s : s.thin ? { ...s, g: 1, W: s.w, D: s.d, H: s.h, R: 0 } : grown(s)));
    for (const s of v.builds) s.base = s.base ?? v.height(s.x, s.z + s.d / 2);
    const len = Math.hypot(...v.light), L = v.light.map(a => a / len), sunny = v.sunlight[0] > .4 && !v.flat;
    const lit = (c, sun, open = 1) => [c[0] * (v.ambient[0] * open + v.sunlight[0] * sun), c[1] * (v.ambient[1] * open + v.sunlight[1] * sun), c[2] * (v.ambient[2] * open + v.sunlight[2] * sun)];
    // Distance: everything fades into the colour of the air, sooner where mist lies low, and warmer toward the sun.
    let left_ = 0, walls = []; // where the picture in hand begins, and the walls that may shade it
    const airColor = x => (v.sun && v.sunhaze ? mix(v.haze, v.sunhaze, Math.exp(-Math.abs(x / Q + left_ - v.sun[0]) / 230)) : v.haze);
    const thickness = (z, up) => {
      let a = 1 - Math.exp(-Math.max(0, z - 30) / v.fog);
      if (v.mist) a += (1 - a) * v.mist.much * smooth(v.mist.top, v.mist.low, up) * (1 - Math.exp(-Math.max(0, z - 40) / v.mist.depth));
      return a;
    };
    const hazy = (c, z, up, x) => mix(c, airColor(x), thickness(z, up));

    // everything standing in the view
    nearest = v.eye * 1.24;
    const things = (v.things ? v.things() : []).flat(3);
    for (const t of things) {
      if (t.a) { // a beam or a wire, from a to b
        if (!t.fixed && !t.sized) {
          const g = grow((t.a[2] + t.b[2]) / 2), m = (t.a[0] + t.b[0]) / 2;
          for (const p of [t.a, t.b]) { p[0] = m + (p[0] - m) * g; p[1] *= g; }
          t.w *= g; if (t.w2) t.w2 *= g;
        }
        if (!t.fixed) for (const p of [t.a, t.b]) p[1] += Math.max(v.height(p[0], p[2]), v.sea ?? -Infinity);
        t.x = (t.a[0] + t.b[0]) / 2; t.z = (t.a[2] + t.b[2]) / 2; continue;
      }
      t.z = Math.max(t.z, 3.4);
      if (t.y === undefined || t.kind === 'light' || LOOSE.has(t.kind)) {
        const g = 1 + (grow(t.z) - 1) * (GROWS[t.kind] ?? 1);
        t.h *= g; if (t.y !== undefined) t.y *= g; if (t.r) t.r *= 1 + (g - 1) * .3;
      }
      const level = Math.max(v.height(t.x, t.z), v.sea ?? -Infinity);
      t.base = t.kind === 'light' ? level + t.y : t.y ?? level;
    }
    things.sort((a, b) => b.z - a.z);

    // where their shadows fall, kept by squares of ground so that few need looking at for any one spot
    const CELL = 12, squares = new Map(), leanX = -L[0] / Math.max(L[1], .16), leanZ = -L[2] / Math.max(L[1], .16), lean = Math.hypot(leanX, leanZ) || 1e-6;
    if (sunny) for (const t of things) {
      if (t.a || t.y !== undefined || t.z > 1100 || t.glow || t.kind === 'light') continue;
      const [broad, carried] = THROWS[t.kind] || [DRAW[t.kind][0] / DRAW[t.kind][1] * .4, .35];
      if (!broad) continue;
      const r = t.h * broad, high = t.h * carried, q = { t, x: t.x, z: t.z, cx: t.x + leanX * high, cz: t.z + leanZ * high, b: r, a: r * (1 + lean * .55), long: lean * high, stem: Math.max(.12, t.h * .022), low: !!THROWS[t.kind] && t.kind !== 'bush' && t.kind !== 'rock' };
      const reach = q.a * 1.25;
      for (let i = Math.floor((Math.min(t.x, q.cx - reach)) / CELL); i <= Math.floor(Math.max(t.x, q.cx + reach) / CELL); i++)
        for (let j = Math.floor((Math.min(t.z, q.cz - reach)) / CELL); j <= Math.floor(Math.max(t.z, q.cz + reach) / CELL); j++) {
          const key = (i + 4096) * 8192 + j + 1024;
          if (squares.has(key)) squares.get(key).push(q); else squares.set(key, [q]);
        }
    }
    // How much of the sun reaches a spot on the ground: 0 to 1.
    const sunAt = (x, z, up, self) => {
      if (!sunny) return 1;
      let s = 1;
      const near = z < 1100 && squares.get((Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 1024);
      if (near) for (const q of near) {
        if (q.t === self) continue;
        const ex = x - q.cx, ez = z - q.cz, along = (ex * leanX + ez * leanZ) / lean, across = (ez * leanX - ex * leanZ) / lean, d = (along / q.a) ** 2 + (across / q.b) ** 2;
        if (d < 1.7) s = Math.min(s, smooth(.6, 1.15, d + (noise(x * 1.6 + q.x, z * 1.6) - .5) * 1.1));
        if (q.low) { const run = along + q.long; if (run > 0 && run < q.long && Math.abs(across) < q.stem) s = 0; }
      }
      if (z < 620) for (const b of walls) { // is a wall or a roof in the way?
        if (x < b.reach[0] || x > b.reach[1] || z < b.reach[2] || z > b.reach[3]) continue;
        let t0 = 0, t1 = 400;
        const top = b.roof === 'arch' ? b.h * .8 : b.h + (b.rise || 0) * .5;
        const slab = (p, d, lo, hi) => { if (Math.abs(d) < 1e-5) { if (p < lo || p > hi) t1 = -1; return; } const a = (lo - p) / d, c = (hi - p) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); };
        slab(x, L[0], b.x - b.w / 2, b.x + b.w / 2); slab(z, L[2], b.z, b.z + b.d); slab(up, L[1], b.base - 1, b.base + top);
        if (t1 > t0) return .04;
      }
      if (v.drift) s *= 1 - v.drift * smooth(.49, .6, fbm(x * .0026 + 3.1, z * .0019 + (v.clouds ? v.clouds.seed : 0), 3)) * smooth(60, 220, z); // the shade of clouds going over
      return s;
    };

    return ['door', 'back', 'window'].map(name => {
    const [X0, X1, Y0, Y1] = spans[name], w = Math.round((X1 - X0) * Q), h = Math.round((Y1 - Y0) * Q), pic = canvas(w, h), g = pic.getContext('2d', { willReadFrequently: true });
    const image = g.createImageData(w, h), px = image.data, far = new Float32Array(w * h).fill(Infinity), wet = new Uint8Array(w * h);
    // Dots along an edge are partly covered by what is nearer: how much, by what colour, and how far off that is.
    const rim = new Float32Array(w * h), rimC = new Float32Array(w * h * 3), rimZ = new Float32Array(w * h);
    const behindRim = (i, c) => { const a = rim[i], k = i * 3; return a ? [c[0] + (rimC[k] - c[0]) * a, c[1] + (rimC[k + 1] - c[1]) * a, c[2] + (rimC[k + 2] - c[2]) * a] : c; };
    const x0 = 0, x1 = w, y0 = 0, y1 = h, hor = (HOR - Y0) * Q, mid = (MID - X0) * Q;
    const put = (i, c) => { px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; };
    const reaches = (s, pad) => { const ps = [[s.x - s.w / 2, s.z], [s.x + s.w / 2, s.z], [s.x - s.w / 2, s.z + s.d], [s.x + s.w / 2, s.z + s.d]].map(([x, z]) => MID + x / z * F); return Math.max(...ps) > X0 - pad && Math.min(...ps) < X1 + pad; };
    left_ = X0;
    v.builds = all.filter(s => reaches(s, 4));
    v.built = Math.max(0, ...v.builds.map(s => s.z + s.d));
    walls = sunny ? all.filter(s => s.z < 500 && !s.thin && reaches(s, 260)) : [];
    for (const b of walls) { // as far as its shade can fall, with something over for sloping ground
      const long = Math.min(400, (b.h + (b.rise || 0) + 14) / Math.max(.05, L[1])), dx = L[0] * long, dz = L[2] * long;
      b.reach = [b.x - b.w / 2 - Math.max(0, dx), b.x + b.w / 2 - Math.min(0, dx), b.z - Math.max(0, dz), b.z + b.d - Math.min(0, dz)];
    }

    // the land, a column at a time from the near ground out to the horizon
    const fineness = Q >= 1.5 ? .0062 : Q >= 1 ? .0075 : .011;
    for (let x = x0; x < x1; x++) {
      const kx = (x + .5 - mid) / f;
      let low = y1, lowest = y1, z = 2.6, before = z, inside = null, face = false, last = null, ends = [], paint = null, zA = 0, eA = -1e9, zB = 0, eB = -1e9, done = 0;
      const mark = (edge, c) => { // the dot above what has just been laid down is partly covered too
        const i = (low - 1) * w + x, a = low - edge;
        if (low < 1 || a <= rim[i] || a > 1 || !c) return;
        if (!rim[i]) { rimC[i * 3] = c[0]; rimC[i * 3 + 1] = c[1]; rimC[i * 3 + 2] = c[2]; rimZ[i] = z; }
        rim[i] = a;
      };
      const lay = (y, c, at) => { const i = y * w + x; paint = c; put(i, rim[i] ? behindRim(i, c) : c); far[i] = at; };
      while (z < (v.far || 5000) && low > 0) {
        let wx = kx * z, up = surface(v, wx, z), s = under, began = false;
        if (s && s !== inside) { // into a building: just where, by its front or by the side turned to you?
          const ahead = Math.abs(kx * s.z - s.x) <= s.w / 2, at = ahead ? s.z : (s.x - Math.sign(kx) * s.w / 2) / kx;
          face = ahead; began = true;
          if (at > before && at < z) { const h = surface(v, kx * (at + .002), at + .002); if (under === s) { z = at + .002; wx = kx * z; up = h; } }
          ends = [s.z + s.d / 2, s.x / kx, (s.x + Math.sign(kx) * (s.w / 2 - .001)) / kx, s.z + s.d - .002].filter(e => e > z && e < s.z + s.d); // where its roof turns
        }
        inside = s;
        const edge = hor + ((v.eye - up) * f) / z, top = Math.max(0, Math.ceil(edge));
        if (!s && z > 90 && z > done && eB < eA && eB < edge && eB < lowest + 9 * Q) {
          let a = zA, b = z;
          const over = z => hor + ((v.eye - surface(v, kx * z, z)) * f) / z;
          for (let i = 0; i < 7; i++) { const m = a + (b - a) / 3, n = b - (b - a) / 3; if (over(m) < over(n)) b = n; else a = m; }
          done = z; before = zA; z = (a + b) / 2; zB = zA; eB = eA; eA = -1e9;
          continue;
        }
        zA = zB; eA = s ? -1e9 : eB; zB = z; eB = s ? -1e9 : edge;
        let step = Math.max(Q >= 1.5 ? .12 : .2, z * fineness);
        if (!s) step *= edge > lowest + 30 * Q ? 1.3 : z > 120 ? .55 : 1; // quicker over what is out of sight, finer where it makes an edge
        if (top < low) {
          if (s) {
            const g = s.g, near = clamp(1.6 - z / 110), side = !face, z1 = z, z0 = began ? z : before, from = low;
            last = null;
            for (let y = low - 1; y >= top; y--) {
              const z = z0 + (z1 - z0) * clamp((from - y) / (from - top)), wx = kx * z, dx = wx - s.x, rise = v.eye - ((y + .5 - hor) * z) / f - s.base;
              const roof = s.roof !== 'arch' && rise > s.h + .03 && !(began && s.roof === (face ? 'gable' : 'ridge')) && s.roofColor, deep = (z - s.z) * s.D / s.d;
              let c, n;
              if (!s.roof && rise > s.h - .05 && !face) { c = times(s.color, (s.style === 'planks' ? (z / .34) % 1 < .12 && near > .2 ? .5 : .84 + .36 * noise(Math.floor(z / .34) * 3.7, 2) : .9 + .3 * noise(wx * 3, z * 3))); n = [0, 1, 0]; lay(y, hazy(lit(c, L[1] * sunAt(wx, z, s.base + s.h + .1)), z, s.base + rise, x), z); continue; }
              if (s.roof === 'arch' && !face) { const a = clamp(dx / (s.w / 2), -1, 1); n = [a, Math.sqrt(1 - a * a), -.15]; c = facing(v, s, deep, rise / g, true, near); }
              else if (roof) { c = roofing(s, (s.roof === 'ridge' ? wx : z) / g, (rise - s.h) / g, near); n = s.roof === 'gable' ? [Math.sign(dx) * .6, .8, 0] : [0, .72, -.7]; }
              else { c = facing(v, s, side ? deep : (dx + s.w / 2) / g, rise / g, side, near); n = side ? [kx > 0 ? -1 : 1, 0, 0] : [0, 0, -1]; }
              c = lit(c, Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]));
              if (!roof && s.roofColor && s.roof !== 'arch' && s.style !== 'canvas' && rise > s.h - .55 * g && rise <= s.h + .03) c = times(c, .55 + .3 * (s.h - rise) / g); // under the eaves
              if (rise < .7 * g) c = times(c, .62 + Math.max(0, rise / g) * .54); // shade where it meets the ground
              lay(y, hazy(c, z, s.base + rise, x), z);
            }
          } else if (v.sea !== undefined && up <= v.sea + 1e-4) {
            last = null;
            paint = null;
            for (let y = top; y < low; y++) { wet[y * w + x] = 1; far[y * w + x] = z; }
          } else {
            let sun, steep;
            const same = last && low - top < 3 && last.n < 3; // a sliver lies as the one before it did
            if (same) ({ sun, steep } = last); else {
            const e = Math.max(.4, z * .004), hx = v.height(wx + e, z), hz = v.height(wx, z + e);
            const nx = -(hx - up) / e, nz = -(hz - up) / e, nl = Math.hypot(nx, 1, nz);
            sun = Math.max(0, (nx * L[0] + L[1] + nz * L[2]) / nl);
            if (v.shadows && sunny) for (let i = 1; i < 9; i++) { // is the sun hidden behind higher ground?
              const d = i * i * v.shadows;
              if (v.height(wx + L[0] * d, z + L[2] * d) > up + L[1] * d + .6) { sun *= .15; break; }
            }
            steep = 1 - 1 / nl;
            }
            const from = last || { sun, steep, up };
            for (let y = low - 1; y >= top; y--) {
              const t = (low - y) / (low - top), zp = before + (z - before) * t, xp = kx * zp, rise = from.up + (up - from.up) * t;
              bare = 0;
              let c = v.ground(xp, zp, rise, from.steep + (steep - from.steep) * t);
              const close = clamp(30 / zp), grass = (v.grain ?? 1) * (1 - .8 * bare);
              // blades, clumps and hollows, each seen only as far off as they would be
              c = times(c, 1 + (noise(xp * 9, zp * (v.blades ? 2.4 : 8)) - .5) * .42 * close * grass + (fbm(xp * 1.7, zp * 1.1, 2) - .5) * .2 * clamp(150 / zp) * grass + (fbm(xp * .21, zp * .15, 2) - .5) * .3 * clamp(900 / zp));
              if (zp < 26) { const by = clamp(1.5 - zp / 17) * (.35 + .65 * (v.grain ?? 1)); c = times(c, 1 + ((noise(xp * 23, zp * (v.blades && !bare ? 7 : 21)) - .5) * .26 + (noise(xp * 52, zp * (v.blades && !bare ? 15 : 47)) - .5) * .28) * by); } // at the doorstep
              lay(y, hazy(lit(c, (from.sun + (sun - from.sun) * t) * sunAt(xp, zp, rise)), zp, rise, x), zp);
              if (v.shine && v.shine(xp, zp) > 0) wet[y * w + x] = 2;
            }
            last = { sun, steep, up, n: same ? last.n + 1 : 0 };
          }
          low = top;
        } else last = null;
        if (edge < lowest) { lowest = edge; mark(edge, paint); }
        before = z; z += step;
        if (inside) { const turn = Math.min(...ends.filter(e => e > before + 1e-6)); if (turn < z) z = turn; }
      }
    }

    // the sky wherever nothing stands
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (far[y * w + x] === Infinity) put(y * w + x, behindRim(y * w + x, sky(v, (x + .5) / Q + X0, (y + .5) / Q + Y0)));

    // Lays one thing into the picture. wetOnly: only where there is water, which was painted after the first time.
    const blend = (i, c, a) => { const k = i * 4; px[k] += (c[0] - px[k]) * a; px[k + 1] += (c[1] - px[k + 1]) * a; px[k + 2] += (c[2] - px[k + 2]) * a; };
    const over = (t, wetOnly) => {
      if (t.a) return beam(t, wetOnly);
      if (t.kind === 'light') return light(t, wetOnly);
      const tall = (t.h * f) / t.z;
      if (tall < 1.2) return;
      const levels = sprite(t.kind, t.look || 0), wide = (tall * levels[0].w) / levels[0].h, left = mid + (t.x * f) / t.z - wide / 2, head = hor + ((v.eye - t.base) * f) / t.z - tall * (t.sit ?? 1);
      if (left > x1 || left + wide < x0) return;
      let n = 0;
      while (n + 1 < levels.length && levels[n + 1].h >= tall * .9) n++;
      const src = levels[n], d = src.d, flip = PLANTS.has(t.kind) ? L[0] > 0 : t.flip;
      const k = (t.shade ?? 1) * (t.glow ? 1 : .55 + .45 * (t.y === undefined ? sunAt(t.x, t.z, t.base + t.h * .5, t) : 1)), tint = t.glow ? [1, 1, 1] : v.tint;
      const air = airColor(clamp(left + wide / 2, x0, x1)), mirror = wetOnly && t.y === undefined && t.base <= (v.sea ?? -Infinity) + .6;
      const tr = tint[0] * k, tg = tint[1] * k, tb = tint[2] * k, sw = src.w, xa = Math.max(x0, Math.floor(left)), xb = Math.min(x1, left + wide), behind = t.z - .5;
      // (kept plain and free of small arrays: this runs for every dot of every blade of grass)
      for (let y = Math.max(y0, Math.floor(head)), ye = Math.min(y1, head + tall * (mirror ? 1.9 : 1)); y < ye; y++) {
        const turned = y >= head + tall, yy = turned ? 2 * (head + tall) - y : y, a0 = t.glow ? 0 : thickness(t.z, t.base + t.h * (1 - (yy - head) / tall)), b0 = 1 - a0;
        const fy = clamp(((yy + .5 - head) / tall) * src.h - .5, 0, src.h - 1.001), iy = Math.floor(fy), vy = fy - iy, line = iy * sw;
        const sway = turned ? (noise(y / Q * .35, t.x) - .5) * 9 * Q * clamp((y - head - tall) / tall + .2) : 0;
        for (let x = xa; x < xb; x++) {
          const i = y * w + x;
          if (turned ? wet[i] !== 1 : far[i] < behind || (wetOnly && !wet[i])) continue;
          const dot = x + .5 + sway, fx = ((flip ? left + wide - dot : dot - left) / wide) * sw - .5;
          if (fx <= -.5 || fx >= sw - .5) continue;
          const cx = fx < 0 ? 0 : fx > sw - 1.001 ? sw - 1.001 : fx, ix = cx | 0, p = (line + ix) * 4, q = p + 4, r = p + sw * 4, s = r + 4;
          if (!(d[p + 3] | d[q + 3] | d[r + 3] | d[s + 3])) continue;
          const vx = cx - ix, wa = (1 - vx) * (1 - vy), wb = vx * (1 - vy), wc = (1 - vx) * vy, wd = vx * vy;
          const edge = rim[i] && t.z > rimZ[i] ? 1 - rim[i] : 1, a = (d[p + 3] * wa + d[q + 3] * wb + d[r + 3] * wc + d[s + 3] * wd) / 255 * edge;
          if (a < .02) continue;
          // the picture's colours are already multiplied by a
          const m = turned ? .5 : 1, rest = 1 - a * m, o = i * 4, clear = b0 * m * edge, misty = a * a0 * m;
          px[o] = px[o] * rest + (d[p] * wa + d[q] * wb + d[r] * wc + d[s] * wd) * tr * clear + air[0] * misty;
          px[o + 1] = px[o + 1] * rest + (d[p + 1] * wa + d[q + 1] * wb + d[r + 1] * wc + d[s + 1] * wd) * tg * clear + air[1] * misty;
          px[o + 2] = px[o + 2] * rest + (d[p + 2] * wa + d[q + 2] * wb + d[r + 2] * wc + d[s + 2] * wd) * tb * clear + air[2] * misty;
        }
      }
    };
    const at = p => [mid + (p[0] * f) / p[2], hor + ((v.eye - p[1]) * f) / p[2]];
    // Posts, rails, poles and wires: round in section, lighter on the sunny side.
    function beam(t, wetOnly) {
      const [ax, ay] = at(t.a), [bx, by] = at(t.b), wa = (t.w * f) / t.a[2] / 2, wb = ((t.w2 ?? t.w) * f) / t.b[2] / 2, dx = bx - ax, dy = by - ay, ll = dx * dx + dy * dy || 1, l = Math.sqrt(ll), side = L[0] < 0 ? 1 : -1;
      const pad = Math.max(wa, wb) + 1, base = lit(t.color, .62 * sunAt(t.x, t.z, t.a[1] + .5));
      for (let y = Math.max(y0, Math.floor(Math.min(ay, by) - pad)); y <= Math.min(y1 - 1, Math.max(ay, by) + pad); y++) for (let x = Math.max(x0, Math.floor(Math.min(ax, bx) - pad)); x <= Math.min(x1 - 1, Math.max(ax, bx) + pad); x++) {
        const along = clamp(((x + .5 - ax) * dx + (y + .5 - ay) * dy) / ll), off = ((x + .5 - ax) * dy - (y + .5 - ay) * dx) / l, r = wa + (wb - wa) * along, d = Math.hypot(x + .5 - ax - dx * along, y + .5 - ay - dy * along);
        const a = clamp(r + .5 - d) * Math.min(1, r * 2 + .15), i = y * w + x;
        if (a <= 0 || (wetOnly && !wet[i])) continue;
        const z = t.a[2] + (t.b[2] - t.a[2]) * along;
        if (far[i] < z - .6) continue;
        const across = clamp(off / Math.max(r, .5), -1, 1) * (Math.abs(dy) > Math.abs(dx) ? side * Math.sign(-dy || 1) : Math.sign(dx || 1));
        const c = t.glow ? t.color : times(base, 1 + across * .34 + (noise(x / Q * .9, y / Q * .25) - .5) * .22);
        blend(i, t.glow ? c : hazy(c, z, t.a[1] + (t.b[1] - t.a[1]) * along, x), a * (t.much ?? 1));
      }
    }
    // A lamp or a fire: its glow in the air and, on a wet street or water, the long shimmer under it.
    function light(t, wetOnly) {
      const [cx, cy] = at([t.x, t.base, t.z]), r = (t.r * f) / t.z, much = (t.much ?? .8) * (1 - thickness(t.z, t.base) * .6);
      for (let y = Math.max(y0, Math.floor(cy - r)); y < Math.min(y1, cy + r); y++) for (let x = Math.max(x0, Math.floor(cx - r)); x < Math.min(x1, cx + r); x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1 || far[y * w + x] < t.z - 2.5 || (wetOnly && wet[y * w + x] !== 1)) continue;
        const a = (1 - d) ** 2.6 * much + smooth(.1, .05, d) * .9, i = (y * w + x) * 4;
        for (let j = 0; j < 3; j++) px[i + j] = Math.min(255, px[i + j] + t.color[j] * a);
      }
      const foot = at([t.x, (v.sea ?? v.height(t.x, t.z)), t.z])[1], long = foot - cy;
      if (t.shimmer && wetOnly) for (let y = Math.max(y0, Math.floor(foot)); y < Math.min(y1, foot + long * 2.6); y++) {
        const fade = 1 - (y - foot) / (long * 2.6), half = r * .16 * (1 + (1 - fade) * 1.2), off = (noise(y / Q * .4, t.x) - .5) * r * .22;
        for (let x = Math.max(x0, Math.floor(cx - half * 2)); x < Math.min(x1, cx + half * 2); x++) {
          const i = y * w + x;
          if (!wet[i] && !t.always) continue;
          const a = Math.exp(-(((x - cx - off) / half) ** 2)) * fade * t.shimmer * (.35 + .9 * noise(x / Q * .2, y / Q * .5));
          for (let j = 0; j < 3; j++) px[i * 4 + j] = Math.min(255, px[i * 4 + j] + t.color[j] * a);
        }
      }
    }
    for (const t of things) over(t, false);

    // water, and wet paving, mirror what is above them, broken up by the ripples
    let any = false, dome = null;
    // The sky higher up than this opening shows, which near water mirrors all the same: kept small, and smoothed.
    const above = (x, y) => {
      const S = 5, across = Math.ceil((X1 - X0) / S) + 2, down = Math.ceil((Y0 + 260) / S) + 2;
      if (!dome) { dome = new Float32Array(across * down * 3); for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) dome.set(sky(v, X0 + i * S, j * S - 260), (j * across + i) * 3); }
      const u = clamp(x / Q / S, 0, across - 1.01), t = clamp((y / Q + Y0 + 260) / S, 0, down - 1.01), i = u | 0, j = t | 0, a = u - i, b = t - j, k = (j * across + i) * 3, n = k + across * 3;
      return [0, 1, 2].map(c => (dome[k + c] * (1 - a) + dome[k + 3 + c] * a) * (1 - b) + (dome[n + c] * (1 - a) + dome[n + 3 + c] * a) * b);
    };
    const K = (v.eye - (v.sea ?? 0)) * f, waves = (z, c) => { const far = Math.sqrt(.3 * K / c); return z < far ? c * z : c * far + .3 * K * (1 / far - 1 / z); };
    for (let y = Math.ceil(hor) + 1; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * w + x, sort = wet[i];
      if (!sort) continue;
      any = true;
      const z = Math.min(far[i], 4000), xp = ((x + .5 - mid) / f) * z, fine = clamp(90 / z, .08, 1), row = (y - hor) / Q;
      const broad = clamp(260 / z, .12, 1), rip = (noise(xp * .5 * broad, waves(z, 1.5)) - .5) + (noise(xp * 2.1 * broad, waves(z, 4.5) * 1.7) - .5) * .45, swell = noise(xp * .09, waves(z, .22)) - .5;
      const rx = clamp(Math.round(x + rip * 16 * fine * Q), x0, x1 - 1), ry = Math.min(Math.round(2 * hor - y + ((rip * 60 + swell * 40) * fine - (sort === 2 ? 14 : 0)) * Q), Math.floor(hor));
      const r = (ry * w + rx) * 4, seen = ry < 0 ? above(rx, ry) : [px[r], px[r + 1], px[r + 2]];
      if (sort === 2) { put(i, mix([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], seen, .24 + .4 * clamp(1 - row / 420))); continue; }
      const deep = v.water(xp, z), glance = clamp(.9 - row / 420, .14, .9);
      let c = mix(deep, seen, glance * (v.glassy || 1));
      // each wave has a bright face turned to the sky and a dark one turned to us
      const wave = noise(xp * .22 * broad + rip, waves(z, .5) + swell * 2) - .5, chop = v.chop ?? 1;
      c = times(c, 1 + (rip * .5 * clamp(160 / z) + wave * .42 * clamp(420 / z) + swell * .24) * chop);
      if (v.sun && v.glitter !== 0) {
        const path = Math.abs(x / Q + X0 - v.sun[0]) / (26 + row * .5);
        if (path < 1) c = mix(c, v.sun[2], smooth(.6 + path * .22, .76 + path * .2, noise(x / Q / (2.6 + row * .022) + 7, Math.log(row + 14) * 88)) * (1 - path) * .85 * (v.glitter ?? 1));
      }
      if (v.foam) c = mix(c, [240, 248, 250], clamp(v.foam(xp, z)));
      put(i, behindRim(i, hazy(c, z, v.sea ?? 0, x)));
    }
    if (any) for (const t of things) over(t, true);

    // printed like a photograph: a little more contrast and colour, and a trace of grain
    const speck = seeded(5), rich = v.rich ?? 1.1, curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) { const t = i / 255; curve[i] = 255 * (t + (t * t * (3 - 2 * t) - t) * (v.punch ?? .45)); }
    for (let i = 0; i < px.length; i += 4) {
      const r = curve[px[i]], a = curve[px[i + 1]], b = curve[px[i + 2]], grey = r * .3 + a * .59 + b * .11, d = (speck() - .5) * 5;
      px[i] = grey + (r - grey) * rich + d; px[i + 1] = grey + (a - grey) * rich + d; px[i + 2] = grey + (b - grey) * rich + d;
    }
    g.putImageData(image, 0, 0);
    // bright places bleed a little, as they do in a lens
    const small = canvas(Math.max(1, w >> 4), Math.max(1, h >> 4)), sg = small.getContext('2d');
    sg.imageSmoothingEnabled = g.imageSmoothingEnabled = true;
    sg.drawImage(pic, 0, 0, small.width, small.height);
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = v.bloom ?? .28; g.drawImage(small, 0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (v.after) { g.save(); g.scale(Q, Q); g.translate(-X0, -Y0); v.after(g, seeded(77), { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0 }); g.restore(); }
    return pic;
    });
  }

  // ---------- trees, aircraft, ships and the rest ----------
  const sprites = new Map();
  const PLANTS = new Set(['tree', 'pine', 'snowpine', 'cypress', 'olive', 'palm', 'trunk', 'bush', 'fern', 'rock', 'haystack', 'grass', 'flowers']);
  const ink = c => `rgb(${c.map(Math.round)})`;
  // Leaves, needles and the like: many small strokes, lighter toward the sun, which is always up and to the left.
  function foliage(g, rand, cx, cy, rx, ry, n, size, dark, light) {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, d = Math.sqrt(rand()), x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
      const sun = clamp(.5 - (x - cx) / rx * .3 - (y - cy) / ry * .45 + (rand() - .5) * .7);
      g.fillStyle = ink(mix(dark, light, sun));
      g.beginPath(); g.ellipse(x, y, size * (.6 + rand()), size * (.3 + rand() * .4), rand() * TAU, 0, TAU); g.fill();
    }
  }
  // A whole head of leaves, in clumps: the shaded ones at the back and below, the sunlit ones over them.
  function crown(g, rand, cx, cy, rx, ry, { clumps = 44, leaf = 3.6, n = 90, dark = [22, 38, 16], light = [158, 176, 76], spread = .3 } = {}) {
    const list = Array.from({ length: clumps }, () => {
      const a = rand() * TAU, d = Math.sqrt(rand()), x = Math.cos(a) * d, y = Math.sin(a) * d;
      return { x: cx + x * rx, y: cy + y * ry, high: clamp(.5 - x * .28 - y * .42 + (rand() - .5) * .3), r: rx * spread * (.7 + rand() * .6) };
    }).sort((a, b) => a.high - b.high);
    for (const { x, y, high, r } of list) {
      foliage(g, rand, x + r * .2, y + r * .34, r * 1.05, r * .8, n * .5, leaf, times(dark, .62), mix(dark, light, .22 * high));
      foliage(g, rand, x, y, r, r * .74, n, leaf, mix(dark, light, high * .3), mix(dark, light, .34 + high * .66));
    }
  }
  function bark(g, rand, x0, y0, x1, y1, w0, w1, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x0 - w0 / 2, y0); g.lineTo(x1 - w1 / 2, y1); g.lineTo(x1 + w1 / 2, y1); g.lineTo(x0 + w0 / 2, y0); g.fill();
    for (let i = 0; i < 140; i++) {
      const t = rand(), k = rand() - .5, x = x0 + (x1 - x0) * t + k * (w0 + (w1 - w0) * t), y = y0 + (y1 - y0) * t;
      g.strokeStyle = k < -.1 ? 'rgba(255,225,180,.24)' : 'rgba(10,5,2,.42)'; g.lineWidth = .8 + rand() * 1.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x1 - x0) * .06, y - 4 - rand() * 14); g.stroke();
    }
  }
  const box = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  const shape = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
  // The same with every corner rounded off, for bodies and hulls.
  const soft = (g, pts, fill) => { const n = pts.length, mid = i => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]; g.fillStyle = fill; g.beginPath(); g.moveTo(...mid(n - 1)); for (let i = 0; i < n; i++) g.quadraticCurveTo(...pts[i], ...mid(i)); g.closePath(); g.fill(); };
  const shade = (c, k) => ink(times(c, k));
  // Paints only on what is already there.
  const upon = (g, fn) => { g.save(); g.globalCompositeOperation = 'source-atop'; fn(); g.restore(); };
  const disc = (g, x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  const grad = (g, x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s)); return f; };
  const stroke = (g, pts, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  const blade = (g, x, y, bx, by, w, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x + (bx - x) * .25, y + (by - y) * .6, bx, by); g.quadraticCurveTo(x + (bx - x) * .35 + w, y + (by - y) * .55, x + w, y); g.fill(); };
  const grime = (g, rand, n, x, y, w, h, rgb, much) => { for (let i = 0; i < n; i++) box(g, x + rand() * w, y + rand() * h, 2 + rand() * 6, 1.6, `rgba(${rgb},${rand() * much})`); };

  // A fir or spruce, bough over bough from the ground up, with or without its load of snow.
  function conifer(g, rand, snow) {
    bark(g, rand, 96, 384, 96, 60, 15, 3, '#3a2a1c');
    const tiers = 21;
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), y = 340 - Math.pow(t, .92) * 312, reach = (1 - t * .95) * 76 * (.82 + rand() * .32), boughs = 13 - Math.floor(t * 6);
      const ways = Array.from({ length: boughs }, (_, b) => Math.cos(((b + rand() * .6) / boughs) * Math.PI)).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const out of ways) {
        const ex = 96 + out * reach, ey = y + 9 + (1 - Math.abs(out)) * reach * .36 + rand() * 9, sunny = clamp(.52 - out * .42);
        for (let n = 0; n < 9 + reach * .42; n++) {
          const s = Math.sqrt(rand()), x = 96 + (ex - 96) * s, yy = y + (ey - y) * s * s + (rand() - .5) * 4;
          stroke(g, [[x, yy], [x + out * 7 + (rand() - .5) * 7, yy + 4 + rand() * 9]], ink(mix([10, 26, 20], snow ? [58, 88, 66] : [92, 128, 62], clamp(sunny * (.3 + rand() * .7) + s * .2 - .1))), 1.5 + rand() * 1.5);
        }
        if (snow) for (let n = 0; n < 3 + reach * .16; n++) {
          const s = .25 + rand() * .75, x = 96 + (ex - 96) * s, yy = y + (ey - y) * s * s - 1 - rand() * 2;
          disc(g, x, yy, 2.4 + rand() * 4.6, 1.3 + rand() * 1.9, ink(mix([148, 172, 212], [252, 253, 255], clamp(sunny * 1.15 + (rand() - .5) * .4))));
        }
      }
    }
  }
  function grassy(g, rand, n, tall, low, high, wide = 192, foot = 96) {
    for (let i = 0; i < n; i++) { // the back of the clump first; its foot is a rounded patch, not a line
      const t = i / n, across = (rand() + rand()) - 1, x = wide * (.5 + .44 * across), up = tall * (.4 + rand() * .55) * (1 - Math.abs(across) * .55), y = foot - 20 * Math.sqrt(1 - across * across) * (1 - t) - rand() * 5;
      blade(g, x, y, x + (rand() - .42) * up * .7, y - up * (1 - .2 * (1 - t)), .9 + rand() * 1.1, ink(mix(low, high, clamp(t * .6 + rand() * .45))));
    }
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = grad(g, 0, foot - 22, 0, foot, 'rgba(0,0,0,0)', 'rgba(0,0,0,.85)'); g.fillRect(0, foot - 22, wide, 30); g.globalCompositeOperation = 'source-over';
  }
  const star = (g, x, y, r, fill) => shape(g, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, k = i % 2 ? r * .42 : r; return [x + Math.sin(a) * k, y - Math.cos(a) * k]; }), fill);

  // Each is its size on paper and how to draw it. look: which of several of that kind.
  const DRAW = {
    tree: [320, 352, (g, rand, look) => {
      bark(g, rand, 160, 352, 158, 190, 30, 15, '#43301f');
      for (const [x, y] of [[86, 158], [236, 166], [160, 96], [120, 120], [204, 116]]) stroke(g, [[158, 232], [(158 + x) / 2, (232 + y) / 2 - 8], [x, y]], '#35261a', 7);
      const tone = [[[20, 38, 15], [162, 180, 78]], [[24, 44, 20], [140, 170, 74]], [[32, 42, 14], [184, 184, 80]], [[16, 36, 20], [124, 158, 78]]][look % 4];
      crown(g, rand, 160, 142 + (look % 2) * 8, 120 + (look % 3) * 9, 108, { clumps: 58, n: 96, leaf: 3.7, dark: tone[0], light: tone[1], spread: .27 });
    }],
    olive: [256, 208, (g, rand) => {
      bark(g, rand, 120, 208, 104, 120, 20, 12, '#5a4c3c'); bark(g, rand, 132, 208, 156, 124, 16, 9, '#4c4032');
      crown(g, rand, 128, 84, 106, 66, { clumps: 46, n: 90, leaf: 3, dark: [44, 54, 38], light: [180, 190, 146], spread: .26 });
    }],
    pine: [192, 384, (g, rand) => conifer(g, rand, false)],
    snowpine: [192, 384, (g, rand) => conifer(g, rand, true)],
    cypress: [96, 384, (g, rand) => {
      bark(g, rand, 48, 384, 48, 340, 10, 9, '#43301f');
      for (let y = 356; y > 22; y -= 7) { const half = 6 + Math.sin(Math.min(1, (y - 14) / 290) * Math.PI * .7) * 27; foliage(g, rand, 48, y, half, 17, 64, 2.6, [12, 30, 18], [88, 116, 50]); foliage(g, rand, 48 + half * .5, y, half * .5, 15, 20, 2.6, [10, 24, 16], [30, 52, 26]); }
    }],
    palm: [448, 448, (g, rand, look) => {
      let px = 190, py = 448;
      const bend = 40 + look * 22;
      for (let i = 1; i <= 34; i++) {
        const t = i / 34, x = 190 + t * t * bend, y = 448 - t * 300, w = 20 - t * 10;
        stroke(g, [[px, py], [x, y]], i % 2 ? '#6a5034' : '#80633f', w); stroke(g, [[x - w * .3, y + 6], [x - w * .28, y]], 'rgba(255,226,176,.4)', 3); stroke(g, [[x - w / 2, y], [x + w / 2, y + 2]], 'rgba(30,18,8,.6)', 1.8);
        px = x; py = y;
      }
      const fronds = Array.from({ length: 17 }, (_, n) => ({ a: -Math.PI * (n / 16) * 1.3 + .47 + (rand() - .5) * .12, reach: 128 + rand() * 56, back: rand() })).sort((a, b) => b.back - a.back);
      for (const { a, reach, back } of fronds) {
        const pts = [];
        for (let i = 0; i <= 22; i++) { const t = i / 22; pts.push([px + Math.cos(a) * reach * t, py + Math.sin(a) * reach * t * .78 + t * t * 92]); }
        for (let i = 1; i < 22; i++) for (const k of [-1, 1]) {
          const [x, y] = pts[i], long = 42 * (1 - (i / 22) ** 2) + 7, sun = clamp(.5 - Math.cos(a) * .25 - Math.sin(a) * .3 - back * .3 + k * .12);
          blade(g, x, y, x + Math.cos(a) * long * .7 + k * Math.sin(a) * long * .36, y + long * .55 + k * 6 + rand() * 6, 1.7, ink(mix([18, 48, 24], [150, 176, 70], clamp(sun + (rand() - .5) * .25))));
        }
        stroke(g, pts, '#a2a652', 2.2);
      }
      for (const [x, y] of [[-10, 7], [8, 10], [0, 19], [14, 2]]) { disc(g, px + x, py + y, 9, 10, '#5a3a18'); disc(g, px + x - 3, py + y - 3, 3, 4, '#a2763e'); }
    }],
    trunk: [320, 768, (g, rand, look) => {
      const lean = (look % 3 - 1) * 12;
      for (const [x0, y0, x1, y1, x2, y2] of [[158, 250, 226, 168, 252, 70], [152, 390, 92, 312, 70, 226], [162, 140, 108, 84, 92, 20]]) { stroke(g, [[x0 + lean * .6, y0], [x1, y1]], '#3c332a', 13); stroke(g, [[x1, y1], [x2, y2]], '#3c332a', 8); }
      shape(g, [[112, 768], [134, 722], [141 + lean * .5, 380], [144 + lean, 0], [178 + lean, 0], [181 + lean * .5, 380], [188, 722], [214, 768]], grad(g, 120, 0, 204, 0, '#a2906e', '#6a5a46', '#2c251c', '#16120d'));
      for (let i = 0; i < 1500; i++) {
        const y = rand() * 768, x = 138 + lean * (1 - y / 768) + rand() * 48;
        stroke(g, [[x, y], [x + (rand() - .5) * 4, y + 8 + rand() * 30]], x < 156 && rand() < .6 ? 'rgba(226,206,166,.24)' : 'rgba(16,10,5,.34)', .9 + rand() * 1.7);
      }
      for (let i = 0; i < 300; i++) { const y = 470 + Math.sqrt(rand()) * 290; disc(g, 136 + rand() * (22 + (y - 420) * .06), y, 1 + rand() * 3, 1 + rand() * 4, `rgba(${84 + rand() * 40},${104 + rand() * 30},50,.3)`); }
      for (const [x, y] of [[74, 60], [250, 70], [160, 40], [66, 220], [262, 150], [210, 30]]) crown(g, rand, x, y, 62, 44, { clumps: 9, n: 70, leaf: 4.6, dark: [22, 40, 18], light: [148, 168, 84], spread: .5 });
    }],
    bush: [192, 128, (g, rand, look) => crown(g, rand, 96, 82, 78, 40, { clumps: 30, n: 80, leaf: 2.9, dark: [[30, 50, 18], [40, 58, 22], [26, 52, 30]][look % 3], light: [[166, 188, 82], [190, 190, 92], [134, 176, 92]][look % 3], spread: .28 })],
    fern: [192, 128, (g, rand) => {
      for (let n = 0; n < 11; n++) {
        const a = -Math.PI * (.06 + .88 * n / 10), reach = 70 + rand() * 26;
        for (let i = 2; i < 17; i++) { const t = i / 17, x = 96 + Math.cos(a) * reach * t, y = 124 + Math.sin(a) * reach * t * 1.15 + t * t * 34; for (const k of [-1, 1]) blade(g, x, y, x + Math.cos(a + k * 1.1) * 17 * (1 - t) + k, y + Math.sin(a + k * 1.1) * 14 * (1 - t) + 4, 1.5, ink(mix([26, 54, 20], [150, 180, 78], clamp(.35 + t * .4 + (rand() - .5) * .4)))); }
      }
    }],
    grass: [192, 96, (g, rand, look) => grassy(g, rand, 170, 78, [[40, 62, 20], [60, 74, 26], [104, 92, 48], [64, 56, 30]][look % 4], [[150, 178, 74], [178, 184, 88], [222, 202, 128], [150, 116, 62]][look % 4])],
    flowers: [192, 112, (g, rand, look) => {
      grassy(g, rand, 110, 84, [42, 64, 22], [146, 172, 74], 192, 112);
      const bloom = [['#f6f3e6', '#e8b830'], ['#c8281c', '#1c0c08'], ['#8a62c0', '#5a3a92'], ['#f0c02e', '#a8741c']][look % 4];
      for (let i = 0; i < 17; i++) {
        const x = 18 + rand() * 156, y = 20 + rand() * 54, r = 4 + rand() * 3.5;
        stroke(g, [[x + 2, 108], [x, y]], '#55702c', 1.4);
        if (look % 4 === 2) for (let k = 0; k < 9; k++) disc(g, x + (rand() - .5) * 5, y + k * 3.4, 3.2, 2.2, k % 2 ? bloom[0] : bloom[1]);
        else { for (let k = 0; k < 6; k++) disc(g, x + Math.cos(k * 1.05) * r * .7, y + Math.sin(k * 1.05) * r * .45, r * .56, r * .42, bloom[0]); disc(g, x, y, r * .36, r * .26, bloom[1]); disc(g, x - r * .4, y - r * .3, r * .3, r * .18, 'rgba(255,255,255,.4)'); }
      }
    }],
    rock: [192, 112, (g, rand, look) => {
      const cold = look % 4 === 3, pale = cold ? [150, 168, 196] : [[186, 174, 152], [170, 164, 152], [176, 156, 130]][look % 3];
      const stone = (cx, w, tall) => { // one boulder: flat planes of light, half light and shade, meeting at worn edges
        const k = () => .86 + rand() * .28, left = cx - w, right = cx + w, top = 110 - tall, mid = 110 - tall * .55 * k();
        const ridge = [cx - w * .32 * k(), top + tall * .06], crown = [cx + w * .3 * k(), top + tall * .1 * k()], fold = [cx - w * .12 * k(), 110 - tall * .3];
        soft(g, [[left, 111], [left + w * .06, mid], [cx - w * .55, top + tall * .22], ridge, [cx, top - 2], crown, [cx + w * .72, top + tall * .4], [right - w * .05, mid + 8], [right, 111]], shade(pale, .5));
        upon(g, () => {
          shape(g, [[left - 4, 112], [left, mid], [cx - w * .6, top + tall * .16], ridge, fold, [cx - w * .3, 112]], shade(pale, .98)); // toward the sun
          shape(g, [ridge, [cx - w * .1, top - 6], crown, [cx + w * .34, top + tall * .34], fold], shade(pale, 1.2)); // open to the sky
          shape(g, [fold, [cx + w * .34, top + tall * .34], [cx + w * .42, 112], [cx - w * .3, 112]], shade(pale, .7));
          for (const [a, b] of [[ridge, fold], [crown, [cx + w * .34, top + tall * .34]]]) stroke(g, [a, b], 'rgba(255,250,236,.35)', 2.4);
        });
      };
      if (look % 2) { stone(150, 34, 34); stone(84, 66, 88); stone(30, 24, 26); } else { stone(46, 38, 50); stone(112, 70, 80); stone(170, 18, 20); }
      upon(g, () => {
        for (let i = 0; i < 420; i++) disc(g, rand() * 192, 14 + rand() * 98, .7 + rand() * 1.6, .6 + rand() * 1.2, rand() < .5 ? 'rgba(255,248,232,.2)' : 'rgba(24,20,18,.2)');
        for (let i = 0; i < 7; i++) { const x = 20 + rand() * 150, y = 40 + rand() * 50; stroke(g, [[x, y], [x + 5 + rand() * 6, y + 9 + rand() * 10], [x + 3 + rand() * 12, y + 20 + rand() * 16]], 'rgba(20,16,14,.34)', 1.2); }
        if (cold) for (let i = 0; i < 260; i++) { const x = rand() * 192, t = rand(); disc(g, x, 16 + t * 34 + Math.abs(x - 90) * .3, 5 + rand() * 9, 2.4 + rand() * 3, i % 5 ? 'rgba(250,252,255,.8)' : 'rgba(196,212,236,.8)'); }
        else for (let i = 0; i < 60; i++) disc(g, rand() * 192, 84 + rand() * 28, 2 + rand() * 6, 1 + rand() * 2.4, 'rgba(92,110,52,.4)');
        g.fillStyle = grad(g, 0, 92, 0, 112, 'rgba(10,10,8,0)', 'rgba(10,10,8,.45)'); g.fillRect(0, 92, 192, 20);
      });
    }],

    haystack: [192, 176, (g, rand) => {
      shape(g, [[18, 174], [26, 110], [58, 54], [96, 14], [134, 54], [166, 110], [174, 174]], grad(g, 20, 20, 170, 150, '#f0d48a', '#c69a4c', '#6e4c22'));
      for (let i = 0; i < 900; i++) { const y = 20 + rand() * 152, half = 10 + (y - 14) * .47, x = 96 + (rand() - .5) * 2 * Math.min(78, half); stroke(g, [[x, y], [x + (x - 96) * .09 + (rand() - .5) * 6, y + 8 + rand() * 11]], rand() < .55 - (x - 96) / 220 ? 'rgba(255,236,170,.5)' : 'rgba(84,52,18,.34)', 1.1); }
    }],
    cow: [192, 128, (g, rand, look) => {
      const hide = [[134, 74, 44], [46, 40, 38], [232, 224, 208]][look % 3], patch = [[150, 88, 56], [236, 230, 218], [140, 82, 52]][look % 3], up = look % 3 === 1;
      const leg = (pts, k) => { for (let i = 1; i < pts.length; i++) stroke(g, [pts[i - 1], pts[i]], shade(hide, k), 9 - i * 1.6); const [x, y] = pts[pts.length - 1]; shape(g, [[x - 4, y - 1], [x + 4, y - 1], [x + 5, y + 5], [x - 6, y + 5]], '#1e1713'); };
      leg([[74, 82], [76, 102], [74, 121]], .5); leg([[142, 78], [148, 100], [143, 121]], .5); // those on the far side
      stroke(g, [[161, 44], [169, 62], [167, 86]], shade(hide, .8), 3); disc(g, 166, 92, 3.4, 8, shade(hide, .5));
      soft(g, [[46, 46], [62, 34], [88, 37], [118, 38], [148, 32], [164, 42], [167, 62], [160, 82], [136, 86], [112, 95], [78, 93], [58, 88], [46, 68]], shade(hide, .94));
      disc(g, 136, 89, 10, 6, '#cf9c8c');
      leg([[60, 80], [59, 102], [60, 121]], .9); leg([[154, 72], [162, 98], [156, 121]], .9); disc(g, 152, 68, 13, 20, shade(hide, .94));
      if (up) { soft(g, [[40, 30], [52, 26], [72, 42], [66, 76], [48, 72], [34, 46]], shade(hide, .96)); soft(g, [[34, 14], [48, 20], [48, 34], [26, 46], [8, 44], [6, 34], [20, 24]], shade(hide, 1.04)); disc(g, 11, 39, 7, 6.4, '#b98c7c'); disc(g, 7, 38, 1.4, 1.8, '#2a1612'); disc(g, 29, 25, 2, 2.2, '#0e0a08'); soft(g, [[46, 20], [60, 16], [62, 22], [50, 28]], shade(hide, .8)); stroke(g, [[38, 15], [34, 5], [28, 3]], '#e4d9be', 3); }
      else { soft(g, [[46, 40], [66, 42], [64, 74], [42, 92], [26, 90], [30, 66]], shade(hide, .96)); soft(g, [[38, 74], [44, 86], [28, 112], [14, 122], [6, 114], [12, 98], [26, 78]], shade(hide, 1.04)); disc(g, 13, 115, 7, 6.4, '#b98c7c'); disc(g, 9, 117, 1.4, 1.8, '#2a1612'); disc(g, 24, 91, 2, 2.2, '#0e0a08'); soft(g, [[40, 76], [54, 78], [54, 84], [42, 84]], shade(hide, .78)); stroke(g, [[34, 74], [26, 66], [20, 68]], '#e4d9be', 3); }
      upon(g, () => {
        if (look % 3) for (const [x, y, w, h] of [[86, 48, 20, 15], [98, 56, 14, 17], [142, 46, 15, 13], [150, 60, 12, 14], [58, 68, 9, 15], [118, 86, 14, 8]]) for (let i = 0; i < 9; i++) disc(g, x + (rand() - .5) * w, y + (rand() - .5) * h, w * .5, h * .5, shade(patch, .9));
        g.fillStyle = grad(g, 0, 30, 0, 100, 'rgba(255,246,220,.3)', 'rgba(255,246,220,0)', 'rgba(14,8,6,.5)'); g.fillRect(44, 28, 124, 72);
        for (let i = 0; i < 260; i++) { const x = 40 + rand() * 126, y = 36 + rand() * 54; stroke(g, [[x, y], [x + 3, y + 3]], rand() < .5 ? 'rgba(255,240,214,.1)' : 'rgba(20,10,6,.14)', 1.2); }
      });
    }],

    // the wind pump every farm had
    windpump: [192, 448, g => {
      for (const [a, b] of [[62, 90], [130, 102]]) stroke(g, [[a, 448], [b, 96]], '#8c8f90', 5);
      for (let y = 430, i = 0; y > 110; y -= 46, i++) { const l = 62 + (448 - y) * .08, r = 130 - (448 - y) * .08; stroke(g, [[l, y], [r, y]], '#74787a', 3); stroke(g, i % 2 ? [[l, y], [r - 3, y - 46]] : [[r, y], [l + 3, y - 46]], '#63676a', 2); }
      stroke(g, [[96, 80], [170, 74]], '#777c80', 4); shape(g, [[150, 52], [190, 46], [190, 100], [150, 92]], grad(g, 150, 46, 190, 100, '#d6dade', '#8b9298'));
      for (let i = 0; i < 18; i++) { const a = i * TAU / 18; shape(g, [[96 + Math.cos(a) * 16, 78 + Math.sin(a) * 16], [96 + Math.cos(a - .1) * 66, 78 + Math.sin(a - .1) * 66], [96 + Math.cos(a + .14) * 66, 78 + Math.sin(a + .14) * 66]], i % 2 ? '#c8cdd1' : '#9aa1a7'); }
      disc(g, 96, 78, 9, 9, '#4e5458');
    }],
    // a parachutist, a long way off
    chute: [96, 128, g => {
      g.fillStyle = grad(g, 10, 10, 86, 50, '#fbfbf2', '#c6c9c0', '#82887e'); g.beginPath(); g.moveTo(6, 50); g.quadraticCurveTo(10, 4, 48, 4); g.quadraticCurveTo(86, 4, 90, 50); g.quadraticCurveTo(76, 42, 62, 50); g.quadraticCurveTo(48, 42, 34, 50); g.quadraticCurveTo(20, 42, 6, 50); g.fill();
      for (const x of [7, 34, 62, 89]) stroke(g, [[x, 50], [48, 100]], 'rgba(60,62,54,.7)', 1.6);
      stroke(g, [[48, 100], [48, 122]], '#2e3020', 7);
    }],
    // a twin-engined transport from the side
    dakota: [512, 160, g => {
      shape(g, [[18, 84], [40, 62], [96, 50], [300, 48], [410, 60], [492, 74], [494, 84], [400, 104], [110, 108], [36, 100]], grad(g, 0, 48, 0, 108, '#8b8f6c', '#5f6346', '#34372a'));
      shape(g, [[412, 62], [452, 8], [482, 10], [488, 78]], '#5c6044'); shape(g, [[400, 76], [500, 70], [498, 82], [410, 88]], '#3f432f');
      shape(g, [[150, 90], [292, 86], [262, 112], [130, 112]], '#3b3e2c'); shape(g, [[112, 84], [204, 82], [204, 106], [118, 108], [104, 96]], '#6c7052'); disc(g, 106, 96, 5, 34, 'rgba(210,214,200,.5)');
      for (let x = 196; x < 372; x += 28) disc(g, x, 68, 6, 6, '#20272c'); shape(g, [[52, 60], [86, 52], [88, 64], [50, 70]], '#26323a');
      for (const x of [318, 334, 350]) box(g, x, 46, 8, 60, x === 334 ? '#20221a' : '#ecebdc'); stroke(g, [[60, 56], [300, 50], [420, 62]], 'rgba(255,255,230,.4)', 2.5);
    }],
    // a single-engined fighter with a red tail, standing on its wheels
    // look 1: in the air, with the wheels up; otherwise parked, sitting back on the little wheel at the tail
    fighter: [512, 192, (g, rand, look) => {
      const aloft = look % 2 === 1;
      if (!aloft) { g.translate(142, 188); g.rotate(.2); g.translate(-142, -188); }
      const metal = grad(g, 0, 60, 0, 126, '#f4f7fa', '#cfd6dd', '#929da8', '#5a646e', '#7c8690');
      if (!aloft) { stroke(g, [[168, 118], [160, 168]], '#4c545c', 5); disc(g, 160, 172, 13, 14, '#101012'); disc(g, 160, 172, 5, 6, '#6c7278'); } // the far wheel
      shape(g, [[392, 74], [414, 34], [424, 24], [448, 20], [462, 28], [468, 58], [466, 92], [400, 96]], grad(g, 396, 20, 466, 96, '#f05444', '#c22c22', '#861a14'));
      soft(g, [[60, 78], [84, 70], [130, 66], [180, 63], [250, 62], [330, 66], [410, 74], [466, 84], [470, 94], [420, 102], [352, 112], [300, 120], [170, 124], [96, 118], [60, 106]], metal);
      soft(g, [[196, 118], [214, 120], [232, 138], [296, 140], [330, 124], [352, 108], [220, 108]], grad(g, 0, 108, 0, 142, '#a4aeb8', '#4a535c')); shape(g, [[210, 121], [218, 121], [230, 138], [221, 138]], '#14171a'); // the scoop under the belly
      upon(g, () => { shape(g, [[388, 60], [480, 60], [480, 110], [396, 110]], 'rgba(206,44,34,.92)'); g.fillStyle = grad(g, 0, 66, 0, 108, 'rgba(255,255,255,.28)', 'rgba(255,255,255,0)', 'rgba(20,0,0,.4)'); g.fillRect(386, 60, 90, 50); });
      stroke(g, [[444, 24], [449, 92]], 'rgba(60,6,4,.7)', 1.8); soft(g, [[404, 84], [470, 80], [488, 84], [470, 90], [410, 91]], '#9c2018');
      upon(g, () => {
        shape(g, [[92, 60], [178, 58], [178, 68], [92, 74]], '#4c5236'); // dull paint ahead of the glass, against the glare
        shape(g, [[58, 60], [78, 60], [78, 122], [58, 122]], '#c8281e'); shape(g, [[78, 60], [92, 60], [92, 122], [78, 122]], '#e4bc34');
        for (const x of [118, 150, 196, 286, 322, 360, 386]) stroke(g, [[x, 60], [x + 1, 124]], 'rgba(30,38,46,.34)', 1.1); stroke(g, [[94, 96], [390, 92]], 'rgba(30,38,46,.24)', 1);
        for (let i = 0; i < 300; i++) disc(g, 96 + rand() * 290, 64 + rand() * 58, .8, .8, 'rgba(30,36,44,.2)');
        stroke(g, [[96, 76], [200, 70], [388, 80]], 'rgba(255,255,255,.6)', 3);
      });
      for (let x = 104; x < 152; x += 8) { soft(g, [[x, 82], [x + 7, 81], [x + 7, 86], [x, 87]], '#17181a'); } for (let i = 0; i < 26; i++) disc(g, 158 + rand() * 46, 86 + rand() * 6, 6, 1.6, 'rgba(30,28,26,.08)');
      // the glass, and somebody in it when it flies
      soft(g, [[176, 65], [194, 44], [214, 36], [244, 37], [274, 48], [300, 66], [240, 68]], grad(g, 180, 36, 290, 68, '#e6f4fb', '#7f9db2', '#3c5468', '#a9c3d4')); stroke(g, [[196, 42], [200, 65]], '#6e7a84', 3); stroke(g, [[178, 65], [300, 66]], '#7c8792', 3);
      disc(g, 236, 58, 6, 7, aloft ? '#4a3626' : '#2a2c2c'); stroke(g, [[206, 43], [232, 39]], 'rgba(255,255,255,.8)', 2.4);
      // the near wing, seen almost along its edge
      soft(g, [[122, 112], [146, 104], [206, 106], [268, 112], [262, 118], [200, 124], [140, 122]], grad(g, 0, 104, 0, 124, '#eef2f5', '#a7b1bb', '#4c555e')); for (const y of [112, 115]) stroke(g, [[112, y], [126, y]], '#2c3036', 1.8);
      disc(g, 338, 87, 17, 15, '#1b2c64'); star(g, 338, 87, 14, '#f4f6f8'); box(g, 310, 83, 11, 8, '#f4f6f8'); box(g, 355, 83, 11, 8, '#f4f6f8');
      // spinner and blades
      if (aloft) disc(g, 54, 92, 7, 74, 'rgba(50,52,56,.24)'); else for (const [y0, y1] of [[88, 18], [96, 164]]) { soft(g, [[53, y0], [60, y0], [61, (y0 + y1) / 2], [57, y1], [51, y1], [50, (y0 + y1) / 2]], '#24262a'); stroke(g, [[52, y1 + (y1 > 90 ? -5 : 5)], [58, y1 + (y1 > 90 ? -5 : 5)]], '#e4bc34', 6); }
      soft(g, [[34, 92], [44, 82], [62, 77], [63, 107], [44, 102]], grad(g, 0, 78, 0, 106, '#f4604e', '#c8281e', '#7a140e'));
      if (!aloft) {
        stroke(g, [[150, 120], [142, 168]], '#c4ccd4', 5); shape(g, [[154, 120], [166, 120], [158, 156], [150, 156]], grad(g, 150, 0, 166, 0, '#dfe4e9', '#8a949e')); disc(g, 142, 172, 15, 15, '#141416'); disc(g, 142, 172, 7, 7, '#a7aeb5'); disc(g, 142, 172, 2.4, 2.4, '#3a3e42');
        stroke(g, [[398, 102], [402, 122]], '#8a949e', 4); disc(g, 402, 126, 7, 7, '#141416'); disc(g, 402, 126, 2.6, 2.6, '#a7aeb5');
      }
    }],

    // the bent-winged fighter of the islands
    corsair: [512, 192, (g, rand, look) => {
      const aloft = look % 2 === 1;
      if (!aloft) { g.translate(176, 188); g.rotate(.17); g.translate(-176, -188); }
      const paint = grad(g, 0, 58, 0, 130, '#7398c0', '#3c638f', '#2a4a72', '#8ea4b8');
      if (!aloft) { stroke(g, [[200, 132], [196, 168]], '#1c2a3a', 6); disc(g, 196, 172, 13, 14, '#101012'); }
      shape(g, [[404, 76], [428, 36], [444, 26], [462, 30], [470, 60], [468, 92], [410, 96]], grad(g, 404, 26, 468, 96, '#6c92ba', '#2f537e', '#1b3150'));
      soft(g, [[56, 64], [76, 60], [130, 62], [200, 62], [270, 60], [330, 66], [410, 76], [470, 86], [472, 96], [410, 106], [320, 120], [210, 130], [100, 130], [66, 126], [54, 110]], paint);
      soft(g, [[408, 86], [474, 82], [492, 86], [474, 92], [412, 93]], '#1b3152'); stroke(g, [[448, 30], [452, 92]], 'rgba(8,16,30,.6)', 1.8);
      upon(g, () => {
        shape(g, [[52, 56], [70, 56], [70, 134], [52, 134]], '#16202c'); shape(g, [[98, 76], [126, 76], [126, 104], [98, 104]], '#f0f0e8'); shape(g, [[98, 104], [126, 76], [126, 104]], '#1c2a3c');
        for (const x of [92, 140, 190, 292, 330, 372]) stroke(g, [[x, 58], [x + 1, 130]], 'rgba(8,16,30,.34)', 1.1); stroke(g, [[72, 70], [210, 66], [420, 84]], 'rgba(234,244,255,.45)', 3);
        for (let i = 0; i < 120; i++) disc(g, 80 + rand() * 330, 64 + rand() * 60, 1 + rand() * 3, 1, 'rgba(196,206,212,.16)');
      });
      soft(g, [[190, 64], [210, 42], [236, 36], [262, 42], [288, 62], [240, 68]], grad(g, 190, 36, 288, 66, '#e6f4fb', '#7d9cb4', '#3a5268')); for (const x of [212, 234, 256]) stroke(g, [[x, 40 + Math.abs(x - 234) * .2], [x + 1, 64]], '#2c4a6a', 2.4); disc(g, 234, 56, 6, 7, aloft ? '#4a3626' : '#22282c');
      // the wing goes down to the wheel and up again
      soft(g, [[134, 112], [176, 106], [256, 110], [262, 118], [226, 126], [212, 152], [172, 152], [160, 128]], grad(g, 0, 106, 0, 152, '#6a90b8', '#2f527c', '#152a46')); soft(g, [[120, 116], [150, 120], [178, 148], [170, 156], [146, 134], [112, 124]], '#4a709c');
      disc(g, 352, 90, 17, 15, '#14244a'); star(g, 352, 90, 14, '#f4f6f8'); box(g, 324, 86, 11, 8, '#f4f6f8'); box(g, 369, 86, 11, 8, '#f4f6f8');
      if (aloft) disc(g, 48, 94, 7, 76, 'rgba(40,42,48,.24)'); else for (const [y0, y1] of [[90, 18], [98, 168]]) { soft(g, [[46, y0], [54, y0], [55, (y0 + y1) / 2], [51, y1], [45, y1], [44, (y0 + y1) / 2]], '#22252a'); stroke(g, [[46, y1 + (y1 > 90 ? -5 : 5)], [52, y1 + (y1 > 90 ? -5 : 5)]], '#e4bc34', 6); }
      soft(g, [[34, 94], [42, 86], [56, 82], [57, 106], [42, 102]], '#c8ccd0');
      if (!aloft) { stroke(g, [[180, 148], [176, 168]], '#b9c2ca', 6); disc(g, 176, 172, 15, 15, '#141416'); disc(g, 176, 172, 7, 7, '#a7aeb5'); stroke(g, [[420, 104], [426, 122]], '#8a949e', 4); disc(g, 427, 126, 7, 7, '#141416'); }
    }],

    jet: [512, 192, g => {
      const skin = grad(g, 0, 60, 0, 130, '#d3dbe4', '#808a96', '#414a56');
      shape(g, [[20, 108], [110, 92], [200, 76], [330, 80], [470, 92], [480, 112], [330, 124], [150, 120]], skin);
      shape(g, [[370, 84], [440, 24], [466, 24], [454, 92]], '#4a525e'); shape(g, [[438, 34], [466, 34], [462, 48], [428, 48]], '#14161a');
      shape(g, [[210, 100], [360, 98], [430, 136], [380, 140]], grad(g, 0, 98, 0, 140, '#9da7b3', '#4a535f'));
      shape(g, [[130, 88], [176, 62], [232, 76]], grad(g, 140, 62, 220, 80, '#bfe0f4', '#2a3c4e'));
      disc(g, 478, 102, 9, 13, '#1a1c20'); disc(g, 492, 102, 13, 7, 'rgba(255,170,90,.8)');
      stroke(g, [[40, 106], [200, 82], [440, 94]], 'rgba(255,255,255,.5)', 2);
    }],
    carrier: [1024, 224, (g, rand) => {
      shape(g, [[26, 142], [1000, 138], [948, 206], [90, 210]], grad(g, 0, 138, 0, 210, '#8f9aa6', '#5f6a77', '#3c4651'));
      shape(g, [[6, 128], [1016, 124], [1004, 144], [40, 148]], grad(g, 0, 124, 0, 148, '#737e8a', '#454f5a'));
      box(g, 590, 72, 146, 54, '#8793a0'); box(g, 612, 44, 92, 30, '#7c8895'); box(g, 626, 26, 46, 20, '#8b97a3'); for (const [x, y, w] of [[612, 54, 92], [596, 84, 134]]) box(g, x, y, w, 6, '#25303a');
      shape(g, [[690, 44], [722, 40], [728, 72], [694, 72]], '#5e6975'); stroke(g, [[650, 28], [650, 0]], '#4c5660', 5); stroke(g, [[626, 10], [674, 10]], '#4c5660', 4); disc(g, 674, 20, 12, 7, '#5b6571');
      for (let x = 70; x < 960; x += 40) if (x < 560 || x > 742) { shape(g, [[x, 124], [x + 34, 118], [x + 40, 126]], '#566270'); shape(g, [[x + 28, 119], [x + 36, 102], [x + 40, 124]], '#3c4752'); disc(g, x + 13, 119, 5, 3, '#a8c4d4'); }
      for (let x = 120; x < 930; x += 74) box(g, x, 154, 34, 12, '#2b343e');
      grime(g, rand, 420, 90, 146, 850, 56, '20,26,34', .5); for (const [x, t] of [[70, '#e8ecf0']]) { box(g, x + 10, 158, 8, 26, t); box(g, x + 22, 158, 8, 26, t); }
      for (let i = 0; i < 130; i++) disc(g, 20 + rand() * 980, 208 + rand() * 8, 8 + rand() * 20, 2 + rand() * 4, 'rgba(240,248,252,.55)');
      for (let i = 0; i < 40; i++) disc(g, 40 + rand() * 90, 196 + rand() * 16, 6 + rand() * 12, 4 + rand() * 6, 'rgba(250,253,255,.6)');
    }],
    destroyer: [512, 192, (g, rand) => {
      shape(g, [[14, 122], [70, 130], [498, 136], [476, 174], [64, 176]], grad(g, 0, 122, 0, 176, '#939eaa', '#47525e'));
      box(g, 168, 92, 112, 44, '#8894a1'); box(g, 186, 66, 62, 28, '#7d8996'); box(g, 188, 74, 58, 6, '#222c36'); stroke(g, [[224, 66], [226, 8]], '#4c5660', 5); stroke(g, [[204, 26], [248, 26]], '#4c5660', 3); disc(g, 226, 16, 12, 6, '#5b6571');
      shape(g, [[296, 80], [330, 78], [336, 136], [292, 136]], '#6c7784'); box(g, 346, 104, 76, 32, '#838f9c');
      for (const x of [108, 440]) { box(g, x - 14, 112, 36, 20, '#717d8a'); stroke(g, [[x - 10, 118], [x - 46, 110]], '#4c5660', 4); }
      for (let i = 0; i < 80; i++) disc(g, 20 + rand() * 480, 176 + rand() * 7, 5 + rand() * 13, 2 + rand() * 3, 'rgba(244,250,253,.6)');
      for (let i = 0; i < 24; i++) disc(g, 20 + rand() * 50, 162 + rand() * 16, 5 + rand() * 10, 3 + rand() * 6, 'rgba(250,253,255,.65)');
    }],
    // a landing ship run up on the beach with its doors open
    lst: [512, 224, (g, rand) => {
      shape(g, [[20, 92], [60, 96], [470, 104], [500, 110], [482, 196], [60, 206], [30, 190]], grad(g, 0, 92, 0, 206, '#8b98a2', '#5c6975', '#38434d'));
      shape(g, [[20, 92], [60, 96], [66, 206], [30, 190]], '#6d7a86'); shape(g, [[30, 124], [56, 124], [58, 204], [34, 190]], '#141a20');
      box(g, 360, 44, 104, 62, '#8a97a2'); box(g, 378, 20, 56, 26, '#7c8994'); for (const y of [56, 78]) for (let x = 370; x < 456; x += 18) box(g, x, y, 9, 8, '#26303a');
      stroke(g, [[406, 22], [406, 0]], '#4c5660', 4); stroke(g, [[150, 98], [150, 44]], '#4c5660', 4); stroke(g, [[150, 44], [206, 84]], '#4c5660', 3); for (const x of [100, 220, 280]) { box(g, x, 86, 46, 16, '#5b5f3e'); disc(g, x + 10, 102, 5, 5, '#1c1c18'); disc(g, x + 36, 102, 5, 5, '#1c1c18'); }
      grime(g, rand, 260, 70, 112, 400, 86, '110,66,38', .45);
    }],
    cutter: [512, 256, (g, rand) => {
      shape(g, [[30, 168], [486, 160], [440, 226], [90, 228]], grad(g, 0, 160, 0, 228, '#8796a6', '#485461', '#1a2028'));
      shape(g, [[126, 166], [150, 166], [172, 227], [146, 228]], '#c2402c');
      box(g, 170, 118, 170, 48, '#b2bdc8'); box(g, 200, 88, 90, 34, '#a2aeba'); shape(g, [[300, 84], [330, 84], [334, 120], [296, 120]], '#c8a24a');
      for (const x of [186, 372]) { stroke(g, [[x, 164], [x, 24]], '#39434e', 6); stroke(g, [[x - 34, 58], [x + 34, 58]], '#39434e', 3); stroke(g, [[x, 24], [30 + x / 2, 165]], 'rgba(50,60,72,.8)', 2); }
      for (let x = 100; x < 430; x += 30) { disc(g, x, 190, 9, 9, 'rgba(255,200,110,.25)'); disc(g, x, 190, 4, 4, '#ffd680'); }
      for (let x = 208; x < 285; x += 18) box(g, x, 96, 10, 11, '#ffe2a0'); for (let x = 182; x < 330; x += 22) box(g, x, 132, 9, 10, '#ffcf80');
      for (const [x, c] of [[372, '#ffe9b0'], [186, '#ffe9b0']]) { disc(g, x, 22, 12, 12, 'rgba(255,220,150,.35)'); disc(g, x, 22, 4, 4, c); }
      grime(g, rand, 140, 60, 172, 400, 50, '12,18,26', .4); stroke(g, [[60, 232], [250, 228], [470, 232]], 'rgba(220,236,250,.55)', 5);
    }],
    truck: [384, 224, (g, rand) => {
      shape(g, [[168, 74], [186, 58], [340, 54], [356, 70], [364, 158], [164, 160]], grad(g, 0, 54, 0, 160, '#9a9a6c', '#6a6a46', '#38382a'));
      for (let x = 184; x < 360; x += 34) { stroke(g, [[x, 62], [x + 3, 154]], 'rgba(20,18,8,.4)', 3); stroke(g, [[x - 5, 62], [x - 2, 150]], 'rgba(255,255,210,.16)', 4); }
      shape(g, [[40, 160], [42, 116], [86, 106], [104, 66], [162, 68], [166, 160]], grad(g, 0, 66, 0, 160, '#84865a', '#4c4e30', '#2c2e1c'));
      shape(g, [[108, 76], [156, 76], [156, 108], [94, 108]], grad(g, 100, 76, 160, 108, '#cfe2ec', '#27333c')); star(g, 132, 134, 14, '#e6e4d2');
      box(g, 36, 148, 134, 10, '#3a3c26'); disc(g, 46, 128, 6, 8, '#f2ecc8');
      grime(g, rand, 260, 44, 122, 312, 40, '130,100,66', .5);
      for (const x of [88, 258, 322]) { disc(g, x, 184, 36, 36, '#111'); disc(g, x, 184, 17, 17, '#55563a'); disc(g, x, 184, 6, 6, '#1a1a10'); g.strokeStyle = 'rgba(150,120,84,.35)'; g.lineWidth = 4; g.beginPath(); g.arc(x, 184, 32, 2.4, 5.4); g.stroke(); }
    }],
    jeep: [320, 192, (g, rand) => {
      stroke(g, [[122, 92], [136, 30]], '#3a3c28', 5); shape(g, [[126, 82], [138, 34], [146, 34], [140, 84]], 'rgba(206,226,236,.5)');
      shape(g, [[22, 150], [26, 92], [118, 84], [136, 112], [190, 112], [198, 82], [296, 82], [298, 150]], grad(g, 0, 80, 0, 150, '#8a8c5e', '#54563a', '#303222'));
      for (const x of [160, 216]) { box(g, x, 70, 9, 42, '#4e4a30'); box(g, x - 4, 100, 34, 10, '#4e4a30'); } stroke(g, [[134, 92], [152, 78]], '#22221a', 4);
      star(g, 74, 116, 15, '#e6e4d2'); disc(g, 28, 106, 6, 8, '#f2ecc8'); disc(g, 300, 112, 9, 26, '#191916'); grime(g, rand, 130, 30, 110, 260, 38, '130,100,66', .5);
      for (const x of [72, 250]) { disc(g, x, 156, 34, 34, '#121210'); disc(g, x, 156, 15, 15, '#5a5c3e'); disc(g, x, 156, 5, 5, '#1a1a10'); }
    }],
    bus: [416, 256, (g, rand) => {
      shape(g, [[14, 218], [14, 54], [34, 18], [392, 18], [404, 34], [404, 218]], grad(g, 0, 18, 0, 218, '#3f66a8', '#27457c', '#172a50'));
      for (const y of [44, 128]) { box(g, 10, y + 60, 396, 7, '#ece2c4'); for (let x = 46; x < 380; x += 48) { box(g, x, y, 42, 46, '#171d26'); box(g, x + 2, y + 2, 38, 42, (x / 48 | 0) % 3 ? '#e8c27a' : '#a9814a'); if ((x / 48 | 0) % 2) { disc(g, x + 18, y + 28, 7, 8, '#3a2c20'); box(g, x + 8, y + 35, 20, 9, '#3a2c20'); } box(g, x + 2, y + 2, 38, 12, 'rgba(255,255,255,.22)'); } }
      box(g, 60, 112, 180, 12, '#d8b45a'); disc(g, 22, 190, 8, 8, '#fff2c0'); for (const x of [90, 318]) { disc(g, x, 224, 30, 30, '#121214'); disc(g, x, 224, 13, 13, '#6c7076'); } grime(g, rand, 120, 16, 190, 380, 28, '40,36,34', .5);
    }],
    // somebody hurrying along under an umbrella
    walker: [96, 192, (g, rand, look) => {
      const coat = ['#4a4634', '#2e3440', '#5a3c34'][look % 3];
      for (const [x, y] of [[40, 186], [58, 188]]) { stroke(g, [[48, 126], [x, y - 4]], '#2a2622', 9); disc(g, x - 3, y, 8, 4, '#141210'); }
      shape(g, [[34, 66], [62, 66], [70, 146], [28, 146]], grad(g, 28, 0, 70, 0, coat, '#17161a')); disc(g, 48, 54, 10, 12, '#b98e70'); disc(g, 48, 46, 13, 6, coat); stroke(g, [[62, 76], [66, 98], [56, 60]], coat, 8);
      stroke(g, [[56, 78], [56, 18]], '#1a1a1c', 2.5); g.fillStyle = grad(g, 4, 10, 96, 40, '#4c5058', '#16181c'); g.beginPath(); g.moveTo(4, 38); g.quadraticCurveTo(14, 4, 52, 4); g.quadraticCurveTo(90, 6, 94, 40); g.quadraticCurveTo(78, 32, 64, 40); g.quadraticCurveTo(48, 32, 34, 39); g.quadraticCurveTo(18, 31, 4, 38); g.fill();
    }],
    // 0 stands easy, 1 has his hands on his hips, 2 is walking with a rifle slung
    soldier: [96, 192, (g, rand, look) => {
      const n = look % 3, coat = [[134, 128, 88], [146, 132, 92], [112, 118, 80]][n], legs = [[120, 114, 78], [126, 112, 78], [104, 106, 72]][n], skin = [[206, 156, 122], [124, 80, 56], [186, 136, 102]][n], stride = n === 2 ? 8 : 0;
      const leg = (x, foot, k) => {
        soft(g, [[x - 11, 90], [x + 10, 90], [x + 9 + (foot - x) * .4, 134], [foot + 7, 172], [foot - 7, 172], [x - 9 + (foot - x) * .4, 134]], grad(g, x - 11, 0, x + 11, 0, shade(legs, k), shade(legs, k * .9), shade(legs, k * .5)));
        box(g, foot - 7, 158, 14, 16, shade([150, 136, 100], k * .9)); soft(g, [[foot - 7, 168], [foot + 7, 168], [foot + 8, 190], [foot - 15, 190], [foot - 14, 182]], grad(g, foot - 12, 0, foot + 8, 0, shade([110, 74, 46], k), shade([48, 30, 18], k)));
      };
      const arm = (pts, k) => { for (let i = 1; i < pts.length; i++) stroke(g, [pts[i - 1], pts[i]], shade(coat, k), 12 - i); const [x, y] = pts[pts.length - 1]; disc(g, x, y + 3, 5, 6, shade(skin, k)); };
      leg(56, 60 + stride, .66); if (n !== 1) arm([[65, 52], [70, 76], [69 - stride, 98]], .6);
      if (n === 2) { stroke(g, [[70, 26], [64, 112]], '#3a2818', 5); stroke(g, [[71, 14], [70, 30]], '#22242a', 3); }
      leg(41, 38 - stride, 1);
      soft(g, [[28, 48], [38, 40], [58, 40], [68, 48], [68, 72], [66, 102], [30, 102], [28, 72]], grad(g, 26, 0, 70, 0, shade(coat, 1.12), shade(coat, .98), shade(coat, .5)));
      stroke(g, [[48, 44], [48, 100]], 'rgba(20,16,8,.35)', 1.6); for (const x of [34, 53]) { box(g, x, 60, 10, 11, 'rgba(20,16,8,.2)'); box(g, x, 59, 10, 3, 'rgba(255,246,214,.18)'); }
      box(g, 29, 86, 38, 6, '#4a4630'); for (const x of [30, 38, 54, 61]) box(g, x, 85, 6, 10, '#6c6644'); stroke(g, [[36, 42], [60, 88]], 'rgba(60,54,32,.8)', 2.6);
      if (n === 1) { arm([[65, 50], [79, 72], [65, 88]], .62); arm([[32, 50], [17, 72], [31, 88]], 1.06); } else arm([[32, 52], [25, 76], [26 + stride * .6, 98]], 1.06);
      box(g, 43, 32, 11, 11, shade(skin, .7)); soft(g, [[38, 18], [48, 14], [58, 18], [58, 30], [52, 39], [44, 39], [38, 30]], grad(g, 37, 0, 59, 0, shade(skin, 1.1), shade(skin, .96), shade(skin, .55)));
      for (const x of [43, 51]) box(g, x - 1.6, 25, 3.6, 1.8, 'rgba(24,14,10,.8)'); stroke(g, [[47, 26], [46, 31]], 'rgba(90,50,34,.5)', 1.4); stroke(g, [[44, 34.6], [51, 34.6]], 'rgba(90,40,32,.6)', 1.2);
      soft(g, [[31, 22], [33, 8], [48, 1], [63, 8], [66, 22], [58, 20], [40, 20]], grad(g, 32, 0, 66, 10, '#8e9068', '#62653f', '#2c2e1e')); stroke(g, [[31, 21], [48, 19], [66, 21]], '#2e301e', 2.4); stroke(g, [[38, 21], [40, 34], [48, 39]], 'rgba(50,40,24,.5)', 1.2);
      upon(g, () => { for (let i = 0; i < 120; i++) { const x = 18 + rand() * 60, y = 44 + rand() * 120; stroke(g, [[x, y], [x + 2, y + 4 + rand() * 6]], 'rgba(20,16,8,.12)', 1.4); } });
    }],

    dozer: [384, 256, (g, rand) => {
      shape(g, [[70, 200], [96, 168], [292, 168], [322, 202], [296, 244], [92, 244]], '#22211e');
      for (let x = 92; x < 300; x += 17) box(g, x, 236, 9, 12, '#4a4840');
      for (const x of [112, 154, 196, 238, 280]) { disc(g, x, 208, 22, 22, '#3c3a34'); disc(g, x, 208, 9, 9, '#8a8678'); }
      shape(g, [[92, 166], [100, 112], [230, 108], [236, 166]], grad(g, 0, 108, 0, 168, '#ffd44e', '#d09a22', '#7c580e')); for (let x = 112; x < 176; x += 12) box(g, x, 124, 6, 30, 'rgba(50,34,8,.6)');
      shape(g, [[232, 166], [236, 66], [306, 68], [306, 166]], grad(g, 232, 62, 310, 166, '#f0c23a', '#7a580e')); shape(g, [[224, 62], [316, 62], [318, 72], [222, 72]], '#b08420');
      box(g, 244, 80, 50, 46, '#26323a'); stroke(g, [[248, 86], [276, 120]], 'rgba(210,236,250,.5)', 7); disc(g, 272, 96, 10, 11, '#8a6248'); box(g, 260, 106, 26, 20, '#6b6a48'); disc(g, 272, 88, 11, 5, '#d8d2b0');
      stroke(g, [[130, 110], [130, 52]], '#2c2a24', 11); stroke(g, [[127, 108], [127, 56]], 'rgba(255,255,255,.2)', 3);
      shape(g, [[30, 146], [58, 140], [74, 236], [20, 246]], grad(g, 24, 0, 76, 0, '#efe0b0', '#b88a2c', '#6a4a0e')); stroke(g, [[32, 148], [22, 244]], 'rgba(255,255,255,.5)', 3);
      stroke(g, [[58, 196], [110, 186]], '#3a382e', 11); disc(g, 14, 240, 26, 15, '#a8774a'); disc(g, 6, 234, 15, 10, '#c49564');
      grime(g, rand, 330, 40, 148, 270, 86, '120,80,40', .55);
    }],
    crane: [384, 512, (g, rand) => {
      shape(g, [[150, 484], [170, 452], [330, 452], [350, 484], [330, 506], [168, 506]], '#22211e'); for (const x of [184, 218, 252, 286, 320]) disc(g, x, 482, 15, 15, '#4c4a42');
      shape(g, [[186, 452], [190, 370], [330, 366], [340, 452]], grad(g, 0, 366, 0, 452, '#f2c744', '#8c6614')); box(g, 200, 382, 46, 40, '#26323a'); stroke(g, [[206, 388], [226, 414]], 'rgba(210,236,250,.5)', 6);
      const a = [206, 400], b = [44, 24]; for (const d of [-9, 9]) stroke(g, [[a[0] + d, a[1]], [b[0] + d * .3, b[1]]], '#c9962a', 4);
      for (let i = 0; i < 22; i++) { const t = i / 22, n = (i + 1) / 22, p = (k, s) => [a[0] + (b[0] - a[0]) * k + s * 9 * (1 - k * .7), a[1] + (b[1] - a[1]) * k]; stroke(g, [p(t, i % 2 ? -1 : 1), p(n, i % 2 ? 1 : -1)], '#a87a1e', 2.4); }
      stroke(g, [[44, 24], [300, 368]], '#3a382e', 2); stroke(g, [[44, 24], [44, 262]], '#2e2c26', 2.5); box(g, 34, 262, 20, 18, '#3a382e'); stroke(g, [[44, 280], [-6 + 20, 312]], '#2e2c26', 2); stroke(g, [[44, 280], [96, 312]], '#2e2c26', 2);
      for (let i = 0; i < 4; i++) box(g, 6, 312 + i * 7, 104, 6, i % 2 ? '#a87848' : '#c49260'); grime(g, rand, 90, 180, 380, 160, 70, '110,70,30', .5);
    }],
    // the steel ribs of a hut going up
    ribs: [384, 224, g => {
      for (let i = 0; i < 7; i++) {
        const x = 70 + i * 32, y = 216 - i * 6, r = 150 - i * 8;
        g.strokeStyle = i % 2 ? '#a8714a' : '#7e5438'; g.lineWidth = 8 - i * .7;
        g.beginPath(); g.ellipse(x + 40, y, r * .46, r, 0, Math.PI, TAU); g.stroke();
      }
      for (const [a, b] of [[36, 180], [56, 112], [110, 66], [164, 112], [178, 180]]) stroke(g, [[a, b], [a + 192, b - 34]], '#8a5c3c', 4);
    }],
    // a barrage balloon: fat silver body, three fins at the tail, cables under it
    balloon: [256, 192, g => {
      const skin = grad(g, 60, 28, 150, 140, '#dfe3e9', '#949ba6', '#484e59');
      for (const x of [62, 112, 164]) stroke(g, [[x, 112], [122, 190]], '#3a3e46', 1.5);
      shape(g, [[168, 62], [232, 14], [248, 30], [214, 84]], '#808893'); shape(g, [[168, 100], [232, 148], [248, 132], [214, 78]], '#4b515b');
      disc(g, 112, 80, 96, 47, skin); for (const k of [.35, .7]) { g.strokeStyle = 'rgba(40,46,56,.28)'; g.lineWidth = 2; g.beginPath(); g.ellipse(112, 80, 96 * k, 47, 0, 0, TAU); g.stroke(); }
      shape(g, [[170, 78], [240, 72], [246, 92], [180, 94]], '#6a717c'); stroke(g, [[30, 68], [112, 50], [196, 66]], 'rgba(255,255,255,.4)', 5);
    }],
    smoke: [192, 256, (g, rand, look) => {
      const tone = ['158,158,162', '236,232,226', '74,70,72'][look % 3];
      for (let i = 0; i < 64; i++) {
        const t = i / 64, x = 44 + t * 84 + Math.sin(t * 8 + look) * 13 * Math.sqrt(t) + (rand() - .5) * 40 * t, y = 246 - t * 206 + (rand() - .5) * 20, r = 6 + t * 34;
        const s = g.createRadialGradient(x - r * .2, y - r * .2, 0, x, y, r);
        s.addColorStop(0, `rgba(${tone},${[.34, .15, .34][look % 3] * (1 - t * .86)})`); s.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }],
    // the field control tower, its wind sock on the roof
    tower: [256, 448, (g, rand) => {
      for (const [a, b] of [[54, 70], [202, 186]]) stroke(g, [[a, 448], [b, 180]], '#5c4630', 11); for (let y = 440, i = 0; y > 200; y -= 62, i++) { stroke(g, [[56, y], [200, y]], '#6a5238', 6); stroke(g, i % 2 ? [[58, y], [196, y - 62]] : [[198, y], [62, y - 62]], '#4c3a28', 5); }
      box(g, 30, 172, 196, 14, '#705840'); for (let x = 34; x < 226; x += 21) stroke(g, [[x, 172], [x, 146]], '#8a6e50', 3); stroke(g, [[32, 146], [224, 146]], '#8a6e50', 4);
      shape(g, [[58, 172], [58, 84], [198, 84], [198, 172]], grad(g, 58, 0, 198, 0, '#c6bd9c', '#6e6a54')); for (let x = 66; x < 196; x += 33) { box(g, x, 98, 27, 36, '#26333c'); box(g, x + 2, 100, 23, 13, 'rgba(190,222,240,.75)'); }
      for (let x = 0; x < 7; x++) for (let y = 0; y < 2; y++) box(g, 58 + x * 20, 142 + y * 15, 20, 15, (x + y) % 2 ? '#e9e4d2' : '#b0362a'); shape(g, [[46, 86], [72, 56], [184, 56], [210, 86]], '#5a5648');
      stroke(g, [[128, 56], [128, 6]], '#3c3a34', 4); shape(g, [[130, 8], [196, 22], [196, 32], [130, 34]], '#e07a2c'); box(g, 150, 12, 14, 20, '#f2ece0'); box(g, 176, 18, 10, 14, '#f2ece0'); grime(g, rand, 90, 60, 90, 136, 80, '60,50,30', .4);
    }],
    // a pitched-pipe wind sock
    sock: [128, 192, g => { stroke(g, [[20, 192], [20, 10]], '#d8d8d0', 5); stroke(g, [[20, 192], [20, 130]], '#b0362a', 5); shape(g, [[22, 12], [112, 34], [110, 50], [22, 46]], '#ec7c2a'); for (const [x, a] of [[44, 17], [84, 27]]) shape(g, [[x, a], [x + 18, a + 4], [x + 18, 47], [x, 46]], '#f4eee2'); }],
    // an outrigger canoe drawn up on the sand
    canoe: [384, 128, (g, rand) => {
      stroke(g, [[40, 104], [190, 112], [330, 102]], '#8a6238', 9); for (const x of [126, 252]) stroke(g, [[x, 62], [x + 16, 108]], '#9a7244', 5);
      g.fillStyle = grad(g, 0, 44, 0, 96, '#c08a50', '#7c4e26', '#3e2410'); g.beginPath(); g.moveTo(8, 34); g.quadraticCurveTo(70, 66, 190, 66); g.quadraticCurveTo(310, 66, 376, 30); g.quadraticCurveTo(330, 96, 190, 98); g.quadraticCurveTo(60, 96, 8, 34); g.fill();
      stroke(g, [[12, 36], [80, 60], [190, 66], [306, 60], [372, 32]], '#e2b478', 4); for (let x = 60; x < 330; x += 22) star(g, x, 80 - Math.abs(x - 190) * .05, 5, 'rgba(240,226,190,.7)'); grime(g, rand, 80, 60, 70, 260, 20, '30,16,6', .5);
    }],
    sailboat: [160, 224, g => { shape(g, [[12, 190], [150, 186], [128, 216], [36, 218]], grad(g, 0, 186, 0, 218, '#f2efe6', '#7c8086')); stroke(g, [[78, 190], [78, 6]], '#6a5036', 4); shape(g, [[74, 12], [74, 180], [16, 180]], grad(g, 16, 0, 74, 0, '#fffdf4', '#d6d0c0')); shape(g, [[83, 24], [83, 176], [140, 176]], '#c8c2b4'); }],
    campfire: [160, 192, (g, rand) => {
      for (const [a, b] of [[[20, 176], [130, 158]], [[36, 156], [142, 178]], [[78, 184], [84, 140]]]) { stroke(g, [a, b], '#2a1810', 13); stroke(g, [[a[0], a[1] - 4], [b[0], b[1] - 4]], '#6a3a1c', 4); }
      for (const [rx, ry, c] of [[40, 82, 'rgba(255,96,22,.55)'], [30, 64, 'rgba(255,150,36,.75)'], [20, 44, 'rgba(255,214,90,.9)'], [10, 26, '#fff6d0']]) { g.fillStyle = c; g.beginPath(); g.moveTo(80 - rx, 160); g.quadraticCurveTo(80 - rx, 160 - ry, 82, 160 - ry * 1.6); g.quadraticCurveTo(80 + rx, 160 - ry, 80 + rx, 160); g.quadraticCurveTo(80, 176, 80 - rx, 160); g.fill(); }
      for (let i = 0; i < 26; i++) disc(g, 80 + (rand() - .5) * 90, 110 - rand() * 104, 1.6, 1.6, '#ffb450');
    }],
    barrel: [96, 128, (g, rand, look) => { const c = [['#b06a3a', '#4c2814'], ['#5c7a52', '#26341f'], ['#4a6c8e', '#1c2c3e']][look % 3]; box(g, 12, 12, 72, 108, grad(g, 12, 0, 84, 0, c[0], c[0], c[1])); disc(g, 48, 120, 36, 7, c[1]); disc(g, 48, 12, 36, 8, c[0]); disc(g, 48, 13, 29, 5, c[1]); for (const y of [44, 84]) { box(g, 10, y, 76, 6, c[1]); box(g, 10, y - 2, 50, 3, 'rgba(255,255,255,.3)'); } grime(g, rand, 50, 14, 20, 66, 94, '50,26,10', .6); }],
    crate: [128, 112, (g, rand) => { box(g, 6, 8, 116, 100, grad(g, 6, 0, 122, 0, '#b88a54', '#6a4826')); for (let y = 10; y < 106; y += 20) { box(g, 6, y, 116, 2.5, 'rgba(30,16,6,.6)'); grime(g, rand, 16, 8, y, 108, 18, '40,22,8', .35); } for (const x of [6, 108]) box(g, x, 8, 14, 100, '#96683a'); stroke(g, [[20, 102], [108, 14]], '#96683a', 11); }],
    sandbags: [256, 112, (g, rand) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 6 - (r > 2 ? 1 : 0); i++) { const x = 30 + i * 40 + (r % 2) * 18, y = 98 - r * 23; disc(g, x, y + 3, 24, 13, '#3c3424'); disc(g, x, y, 24, 12.5, grad(g, x - 20, y - 12, x + 20, y + 12, '#d0bf92', '#8f8058', '#584c32')); stroke(g, [[x - 14, y - 2], [x + 12, y + 1]], 'rgba(60,48,26,.35)', 1.4); } }],
    gull: [96, 48, g => { g.lineWidth = 5; g.strokeStyle = '#f4f6f8'; g.lineCap = 'round'; g.beginPath(); g.moveTo(4, 16); g.quadraticCurveTo(28, 4, 48, 28); g.quadraticCurveTo(68, 4, 92, 18); g.stroke(); disc(g, 48, 28, 10, 5, '#e2e6ea'); stroke(g, [[4, 16], [12, 12]], '#3a4048', 4); stroke(g, [[92, 18], [84, 13]], '#3a4048', 4); }],
    // a flag flying from a pole; look 1 is at night
    colors: [192, 384, g => {
      stroke(g, [[14, 384], [14, 8]], '#d4d6d8', 6); disc(g, 14, 7, 7, 7, '#e2bc52');
      for (let x = 0; x < 150; x++) { const y = 20 + Math.sin(x / 21) * 7 + x * .05, k = .84 + .22 * Math.cos(x / 21); for (let s = 0; s < 13; s++) box(g, 18 + x, y + s * 6.4, 1.6, 6.6, ink(times(s % 2 ? [244, 240, 230] : [186, 34, 48], k))); if (x < 62) box(g, 18 + x, y, 1.6, 45, ink(times([36, 50, 98], k))); }
      for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) { const x = 4 + c * 7.3; star(g, 18 + x, 24 + r * 7 + Math.sin(x / 21) * 7, 2.5, '#fff'); }
    }],
    // a sled and its load
    sled: [256, 112, (g, rand) => { stroke(g, [[16, 84], [34, 102], [240, 102]], '#8a5c30', 7); for (const x of [56, 120, 184, 228]) stroke(g, [[x, 102], [x, 78]], '#7a5028', 5); box(g, 44, 72, 196, 8, '#a87240'); disc(g, 100, 54, 48, 24, '#6a6a48'); disc(g, 176, 52, 44, 26, '#8a7c58'); for (const x of [78, 124, 160, 200]) stroke(g, [[x, 32], [x + 3, 76]], '#d8cba0', 3); disc(g, 96, 38, 34, 6, 'rgba(244,250,255,.8)'); disc(g, 176, 32, 30, 6, 'rgba(244,250,255,.8)'); }],
  };
  // A thing's picture and ever smaller copies of it, so that a far-off one stays clean. Colour is kept multiplied by cover.
  function sprite(kind, look) {
    const key = kind + look;
    if (!sprites.has(key)) {
      const [w, h, draw] = DRAW[kind], levels = [], K = Q >= 1.5 ? 1.5 : Q >= 1 ? 1 : .5;
      let c = canvas(Math.round(w * K), Math.round(h * K));
      const g = c.getContext('2d', { willReadFrequently: true });
      g.scale(K, K); draw(g, seeded(1009 + look * 331), look);
      for (;;) {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; d[i] *= a; d[i + 1] *= a; d[i + 2] *= a; }
        levels.push({ d, w: c.width, h: c.height });
        if (c.height < 12 || c.width < 6) break;
        const half = canvas(c.width >> 1, c.height >> 1), hg = half.getContext('2d', { willReadFrequently: true });
        hg.imageSmoothingEnabled = true; hg.drawImage(c, 0, 0, half.width, half.height);
        c = half;
      }
      sprites.set(key, levels);
    }
    return sprites.get(key);
  }

  // Can anything h tall at this spot be seen from the door or a window?
  const seen = (x, z, h) => { const p = MID + x / z * F, pad = h * F / z; return Object.values(spans).some(([a, b]) => p > a - pad && p < b + pad); };
  // Many of one kind of thing, scattered over a patch of ground, and just as thickly over the country on round the room.
  function scatter(seed, n, x0, x1, z0, z1, kind, h0, h1, where, looks = 3) {
    const rand = seeded(seed * 7919 + 13), out = [];
    if (x0 < 0 && x1 > 0) { const a = Math.min(x0, (spans.window[0] - MID) / F * z1), b = Math.max(x1, (spans.window[1] - MID) / F * z1); n = Math.round(n * (b - a) / (x1 - x0)); x0 = a; x1 = b; }
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const z = z0 + (z1 - z0) * rand() ** 1.4, x = (x0 + rand() * (x1 - x0)), h = h0 + rand() * (h1 - h0);
      const look = Array.isArray(looks) ? looks[Math.floor(rand() * looks.length)] : Math.floor(rand() * looks), flip = rand() < .5, shade = .86 + rand() * .24;
      if (where && !where(x, z)) continue;
      if (seen(x, z, h)) out.push({ kind, x, z, h, look, flip, shade });
      i++;
    }
    return out;
  }
  let nearest = 6; // where the ground first comes into sight, over the doorstep
  // The same, but over what can be seen: as thick on the ground near by as far off, and nothing wasted out of view.
  function strew(seed, n, z0, z1, kind, h0, h1, where, looks = 3) {
    const rand = seeded(seed * 6151 + 29), out = [];
    for (const [[a, b], from, share] of [[spans.door, Math.min(z0, nearest), .8], [spans.window, Math.max(z0, nearest * 2.4), .4]]) if (z1 > from * 1.15) for (let i = 0, tries = 0, most = n * share; i < most && tries < most * 6; tries++) {
      const z = from * (z1 / from) ** rand(), x = at(a - 30 + rand() * (b - a + 60), z), h = (h0 + rand() * (h1 - h0)) * (.45 + .55 * smooth(4, 14, z));
      const look = Array.isArray(looks) ? looks[Math.floor(rand() * looks.length)] : Math.floor(rand() * looks), shade = .82 + rand() * .3;
      if (where && !where(x, z)) continue;
      out.push({ kind, x, z, h, look, shade }); i++;
    }
    return out;
  }
  const bar = (a, b, w, color, more) => ({ a: [...a], b: [...b], w, color, ...more });
  // A fence along a line of [x, z] points: posts, and rails from one to the next.
  function fence(points, { every = 2.6, high = 1.25, rails = [.5, .95], color = [132, 108, 82], w = .15, rail = .1, rough = .1, cap } = {}) {
    const rand = seeded(Math.round(Math.abs(points[0][0] * 131 + points[0][1] * 17)) + 7), posts = [], out = [];
    points.forEach(([x, z], i) => {
      if (!i) return posts.push([x, z]);
      const [a, b] = points[i - 1], n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / every / grow((z + b) / 2)));
      for (let k = 1; k <= n; k++) posts.push([a + (x - a) * k / n, b + (z - b) * k / n]);
    });
    const tall = high, stout = w, thick = rail;
    posts.forEach(([x, z], i) => {
      const g = grow(z), high = tall * g, w = stout * g, rail = thick * g, tone = times(color, .86 + rand() * .28), lean = (rand() - .5) * rough * g;
      out.push(bar([x, -.1, z], [x + lean, high * (1 + (rand() - .5) * rough), z], w, tone));
      if (cap) out.push(bar([x + lean - w * .4, high, z - .05], [x + lean + w * .4, high, z - .05], w * 1.5, cap));
      if (i) for (const r of rails) {
        const [a, b] = posts[i - 1], s = (rand() - .5) * rough * g;
        out.push(bar([a, high * r + s, b - .08], [x, high * r - s, z - .08], rail, tone));
        if (cap) out.push(bar([a, high * r + s + rail * .6, b - .1], [x, high * r - s + rail * .6, z - .1], rail * .8, cap));
      }
    });
    for (const b of out) b.sized = true;
    return out;
  }
  // Poles with their cross-arms, and the wires hanging between them.
  function poles(points, high = 8, color = [92, 74, 56], wire = [40, 38, 38]) {
    const out = [], tall = high;
    points.forEach(([x, z], i) => {
      const g = 1 + (grow(z) - 1) * .5, high = tall * g, arm = 1.1 * g;
      out.push(bar([x, 0, z], [x, high, z], .26 * g, color, { w2: .18 * g, sized: true }), bar([x - arm, high - .6, z - .05], [x + arm, high - .6, z - .05], .13 * g, color, { sized: true }));
      if (i) for (const o of [-arm, arm]) {
        const [a, b] = points[i - 1];
        for (let k = 0; k < 6; k++) { const s = k / 6, e = (k + 1) / 6, sag = t => high - .5 - 4 * .7 * t * (1 - t); out.push(bar([a + (x - a) * s + o, sag(s), b + (z - b) * s], [a + (x - a) * e + o, sag(e), b + (z - b) * e], .035, wire, { much: .8, sized: true })); }
      }
    });
    return out;
  }
  const lamp = (x, z, high, color = [255, 190, 104], r = 2.6, more) => ({ kind: 'light', x, z, h: 1, y: high, r, color, ...more });
  // at(p, z) is how far across the country lies a spot seen p across the picture, z away.
  const at = (p, z) => ((p - MID) / F) * z;
  // Hills that start flat by the building and rise with distance.
  const rolling = (scale, tall, from = 40, to = 300, seed = 0) => (x, z) => (fbm(x * scale + seed, z * scale, 5) - .5) * tall * smooth(from, to, z);
  const peak = (x, z, px, pz, high, wide) => high * Math.exp(-(((x - px) ** 2 + (z - pz) ** 2) / (wide * wide)));
  // You look out sitting down, a step or two above the ground, so whatever stands near by stands tall: it is drawn so many
  // times larger than its bare measurements, and what is far off at its own size. big: how much, for the view being drawn.
  let big = .8;
  const grow = z => 1 + big * smooth(420, 110, z);
  // A building at the size it has there. W, D, H and R are its own width, depth, height and rise, g how much larger it is drawn.
  const grown = (s, g = grow(s.z)) => ({ ...s, g, W: s.w, D: s.d, H: s.h, R: s.rise || 0, w: s.w * g, d: s.d * (1 + (g - 1) * .45), h: s.h * g, rise: (s.rise || 0) * g, x: s.x + (Math.abs(s.x) < 40 && !s.stay ? Math.sign(s.x) * s.w * (g - 1) / 2 : 0), rough: s.rough && s.rough * g });
  const house = (x, z, w, d, h, rise, roof, color, roofColor, more) => grown({ x, z, w, d, h, rise, roof, color, roofColor, style: 'plaster', door: true, ...more });
  const chimney = s => ({ x: s.x + s.w * .24, z: s.z + s.d / 2 - .6 * s.g, w: 1.1 * s.g, d: 1.1 * s.g, h: s.h + s.rise + .5 * s.g, g: s.g, W: 1.1, D: 1.1, H: s.H + s.R + .5, R: 0, color: [140, 84, 66], style: 'brick', glass: false, base: s.base });
  const wall = (x0, x1, z, high = 1.1, color = [168, 156, 136], more) => { const g = grow(z); return { x: (x0 + x1) / 2, z, w: x1 - x0, d: .7 * g, h: high * g, g, W: (x1 - x0) / g, D: .7, H: high, R: 0, style: 'stone', color, glass: false, rough: .35 * g, ...more }; };
  const between = (v, a, b) => v > a && v < b;

  // ---------- the twelve views ----------
  // Each is laid out for what shows from the table. The door sees from 304 to 721 across, with the skyline near
  // the top, so the ground between here and there has to carry the view. The windows see the same country further
  // round, as OPENINGS says: to the left for the rooms with their door on the right, to the right for the others.
  const VIEWS = {
    // Toccoa, Georgia: a farm lane, the river, patchwork fields, and Currahee mountain behind them
    fields() {
      const rolls = rolling(.0062, 62, 150, 620, 2.3), bank = x => 265 + Math.sin(x * .016 + 1) * 42 + x * .12;
      const height = (x, z) => {
        const land = (fbm(x * .03, z * .03, 3) - .5) * 1.6 - 11 * smooth(46, 190, z) + 15 * smooth(330, 900, z) + rolls(x, z) + (peak(x, z, -215, 2300, 300, 430) + peak(x, z, 560, 3100, 210, 620) + peak(x, z, -1010, 2400, 270, 400) + peak(x, z, -2150, 2700, 230, 560)) * (.78 + .44 * fbm(x * .008, z * .008, 4));
        return z > 150 && z < 460 ? mix([-15.5, 0, 0], [land, 0, 0], smooth(9, 44, Math.abs(z - bank(x))))[0] : land;
      };
      const lane = z => -3.4 + 9.4 * smooth(18, 92, z) + Math.sin(z * .075) * 1.5;
      const plot = (x, z) => [Math.floor((x + noise(z * .02, 4) * 30) / 74), Math.floor((z + noise(x * .02, 9) * 40) / 105)];
      const hedge = (x, z) => { const a = plot(x, z), b = plot(x + 6, z + 8); return z > 330 && (a[0] !== b[0] || a[1] !== b[1]); };
      const house_ = house(7.5, 104, 11, 9, 5.2, 3.6, 'ridge', [236, 230, 214], [126, 56, 42], { shutters: [64, 92, 70], boxes: true });
      return {
        eye: 4.6, height, sea: -12.4, shadows: 5, drift: .5, blades: true, light: [-.72, .52, -.2], ambient: [.5, .57, .68], sunlight: [1, .88, .62], tint: [1.02, 1, .92],
        sky: [[62, 118, 198], [126, 176, 226], [214, 228, 234]], haze: [172, 196, 218], fog: 2000, far: 4600, mist: { much: .3, top: 6, low: -12, depth: 420 },
        clouds: { scale: 1, seed: 4, from: .6, much: .6, toward: -1, lit: [255, 253, 248], dark: [176, 190, 210] },
        cumulus: { lit: [255, 253, 246], dark: [150, 168, 196] }, heaps: [[.045, .05, 70, .62, 3], [.085, .1, 130, .6, 11], [.17, .17, 230, .58, 23]],
        water: () => [44, 82, 96], chop: .6, doorHeight: 0, stand: 1.6,
        ground(x, z, h) {
          if (h > 62) return times(mix([30, 54, 28], [92, 116, 50], smooth(.35, .65, fbm(x * .03, z * .02, 4))), .72 + .6 * noise(x * .12, z * .07));
          const off = Math.abs(x - lane(z));
          if (z < 118) { // the meadow, the lane and its two worn tracks
            let c = mix(mix([66, 104, 32], [126, 148, 54], fbm(x * .11, z * .09, 4)), [172, 164, 84], smooth(.52, .7, fbm(x * .06 + 8, z * .05, 3)) * .6);
            const edge = off + (noise(x * 1.1, z * .8) - .5) * 1.1;
            if (edge < 2.3) { const crown = smooth(.9, .35, Math.abs(x - lane(z)) + (noise(x * 3, z * 2) - .5) * .5); bare = smooth(2.3, 1.6, edge) * (1 - .82 * crown); c = mix(c, earth(x, z, [184, 142, 98], [140, 100, 68]), bare); }
            return c;
          }
          const [i, j] = plot(x, z), pick = noise(i * 7.31, j * 3.17);
          let c = pick < .28 ? [88, 126, 44] : pick < .46 ? [128, 146, 58] : pick < .66 ? [206, 176, 90] : pick < .82 ? [64, 102, 38] : [150, 108, 70];
          if (pick > .4) c = times(c, .9 + .16 * Math.sin((pick > .66 ? x : x * .5 + z) * 1.3));
          const w = Math.abs(z - bank(x));
          if (z < 470 && w < 30) c = mix([92, 112, 50], c, smooth(10, 30, w));
          return times(mix(c, [150, 146, 84], fbm(x * .05, z * .05, 3) * .3), .86 + .24 * noise(x * .3, z * .2));
        },
        builds: [house(at(-300, 128), 128, 12, 9, 5.4, 3.6, 'ridge', [232, 222, 200], [92, 88, 96], { shutters: [120, 52, 44], boxes: true }), house(at(-130, 150), 150, 13, 16, 6.6, 5, 'gable', [158, 50, 38], [96, 90, 96], { style: 'planks', glass: false }),
          ...[[70, 0], [112, 24], [196, 10], [228, 40]].map(([p, d], i) => house(at(p, 430 + d), 430 + d, 13, 10, 6, 4, i % 2 ? 'ridge' : 'gable', [[236, 232, 222], [214, 198, 170]][i % 2], [[130, 60, 46], [92, 92, 102]][i % 2])), house(at(150, 436), 436, 7, 7, 15, 13, 'spire', [244, 242, 236], [96, 100, 112]), house_, chimney(house_), house(29, 138, 12, 15, 6.4, 4.8, 'gable', [164, 52, 38], [88, 84, 90], { style: 'planks', glass: false }), { x: 49, z: 150, w: 4.6, stay: true, d: 4.6, h: 13, rise: 2.4, roof: 'spire', color: [176, 180, 182], roofColor: [150, 156, 160], style: 'metal' }],
        things: () => [
          { kind: 'tree', x: at(214, 36), z: 36, h: 13.5, look: 0 }, { kind: 'tree', x: at(806, 47), z: 47, h: 15, look: 2 }, { kind: 'tree', x: -7.5, z: 104, h: 10.5, look: 1 }, { kind: 'tree', x: 24, z: 96, h: 8, look: 3 }, { kind: 'tree', x: 41, z: 122, h: 13 }, { kind: 'tree', x: -20, z: 120, h: 12, look: 2 },
          { kind: 'windpump', x: at(470, 112), z: 112, h: 14.5 },
          { kind: 'tree', x: at(-430, 46), z: 46, h: 13, look: 1 }, { kind: 'tree', x: at(-60, 58), z: 58, h: 13.5, look: 2 }, { kind: 'tree', x: at(-236, 118), z: 118, h: 11, look: 3 }, { kind: 'tree', x: at(40, 92), z: 92, h: 13 },
          fence([[at(-470, 44), 44], [at(-330, 41), 41], [at(-180, 42), 42], [at(-20, 46), 46]], { w: .2 }), ...[[-360, 62, 1], [-290, 70, 0], [-130, 60, 2], [-90, 76, 0]].map(([p, z, look], i) => ({ kind: 'cow', x: at(p, z), z, h: 1.9, look, flip: i % 2 > 0 })), ...[[-400, 84], [-340, 92], [-205, 80], [-60, 90]].map(([p, z]) => ({ kind: 'haystack', x: at(p, z), z, h: 2.8 })),
          fence([[-15, 40], [-9.5, 34], [-5.6, 30]], { w: .2 }), fence([[-.6, 30], [5, 33], [13, 40], [24, 52]], { w: .2 }), fence([[-5.6, 30], [-5, 44], [-3, 60], [0, 78]], {}),
          ...[[-13, 62, 0], [-17, 70, 1], [-10.5, 76, 2], [14, 62, 2], [18, 68, 0]].map(([x, z, look], i) => ({ kind: 'cow', x, z, h: 1.9, look, flip: i % 2 > 0 })),
          ...[[-26, 88], [-18, 96], [-31, 104], [15, 84]].map(([x, z]) => ({ kind: 'haystack', x, z, h: 2.7 })),
          { kind: 'truck', x: -2.2, z: 88, h: 2.7, flip: true },
          scatter(4, 150, -420, 420, 205, 330, 'tree', 5, 10, (x, z) => between(Math.abs(z - bank(x)), 20, 40), 4),
          scatter(3, 420, -700, 700, 340, 1500, 'tree', 7, 13, (x, z) => noise(x * .011 + 8, z * .009) > .6 || hedge(x, z), 4),
          scatter(6, 260, -520, 520, 335, 1000, 'bush', 2, 4, hedge),
          strew(7, 1500, 12, 74, 'grass', .35, .85, (x, z) => Math.abs(x - lane(z)) > 1.9, [0, 0, 1, 1, 2]),
          strew(8, 300, 12, 50, 'flowers', .5, .8, (x, z) => Math.abs(x - lane(z)) > 2.2 && noise(x * .24, z * .17) > .5, [0, 0, 3, 2]),
          ...[[-4.9, 15.5], [-5.6, 17], [.4, 21]].map(([x, z], i) => ({ kind: 'rock', x, z, h: .5 + i * .1, look: i })),
          // a practice jump on the far side of the valley
          ...[[352, 372, 900], [452, 361, 980], [560, 352, 1060]].map(([p, r, z]) => ({ kind: 'dakota', x: at(p, z * .6), z: z * .6, h: 9, y: 7 + (HOR - r) / F * z * .6 })),
          ...Array.from({ length: 26 }, (_, i) => { const z = 520 + (i * 37) % 260, p = 300 + (i * 97) % 380, r = 376 + (i * 53) % 62; return { kind: 'chute', x: at(p, z), z, h: 10.5, y: 7 + (HOR - r) / F * z }; }),
        ],
      };
    },
    // Ramitelli, Italy: red-tailed fighters along a steel-mat strip, the Apennines beyond
    airfield() {
      const hills = rolling(.0019, 330, 620, 2100, 8), line = z => 7 + z * .028;
      const height = (x, z) => Math.max(0, hills(x, z) * 1.15 + 60 * smooth(1500, 3000, z)) + (z > 210 ? (fbm(x * .01, z * .01, 3) - .4) * 12 * smooth(210, 420, z) : 0);
      const onStrip = (x, z) => Math.abs(x - line(z)) < 9.5;
      return {
        eye: 4.6, height, shadows: 7, drift: .45, blades: true, light: [-.74, .46, -.22], ambient: [.52, .57, .68], sunlight: [1.02, .88, .62], tint: [1.02, .99, .92],
        sky: [[56, 114, 200], [128, 176, 226], [228, 228, 218]], haze: [176, 192, 216], fog: 2300, far: 4400, mist: { much: .35, top: 40, low: 0, depth: 900 },
        clouds: { scale: .8, seed: 11, from: .62, much: .6, toward: 1, lit: [255, 252, 244], dark: [184, 192, 208] },
        cumulus: { lit: [255, 252, 242], dark: [158, 172, 198] }, heaps: [[.1, .05, 80, .55, 5], [.13, .1, 150, .56, 31], [.2, .16, 250, .5, 47]],
        ground(x, z, h) {
          if (h > 30) return mix(mix([74, 92, 52], [142, 130, 84], fbm(x * .011, z * .011, 4)), [150, 146, 140], smooth(150, 330, h) * .7);
          if (z > 250) { const i = Math.floor((x + z * .2) / 60), j = Math.floor((z + noise(x * .01, 3) * 60) / 110), p = noise(i * 5.1, j * 7.7); return times(p < .35 ? [126, 136, 62] : p < .6 ? [206, 176, 104] : p < .8 ? [92, 112, 50] : [164, 124, 82], .88 + .24 * noise(x * .12, z * .08)); }
          const worn = mix(mix([120, 126, 62], [190, 164, 100], smooth(.38, .62, fbm(x * .06, z * .05, 4))), [158, 122, 82], smooth(.55, .7, fbm(x * .16 + 9, z * .1, 3)));
          if (onStrip(x, z)) { // pierced steel matting, in long planks
            bare = 1;
            const a = (x - line(z)) / 1.9, b = z / 3.2 + Math.floor(a) * .5, fa = a - Math.floor(a), fb = b - Math.floor(b);
            let c = mix([138, 134, 126], [164, 158, 144], noise(Math.floor(a) * 3.3, Math.floor(b) * 1.7));
            const hx = (fa * 3) % 1 - .5, hz = ((fb * 8) % 1 - .5) * .8, hole = Math.hypot(hx, hz);
            if (fa < .05) c = times(c, 1 - .42 * alongView(z, .09)); else if (fb < .025) c = times(c, 1 - .42 * acrossView(z, .08));
            else if (hole < .27) c = times(c, 1 + (hole < .2 ? -.52 : hx + hz < 0 ? .16 : -.2) * acrossView(z, .22)); // each hole with its pressed rim
            c = mix(c, [58, 54, 52], smooth(1.1, .2, Math.abs(Math.abs(x - line(z)) - 2.6)) * .4 * noise(3, z * .05)); // rubber
            return mix(c, earth(x, z, [166, 132, 92], [138, 106, 72]), smooth(.52, .74, fbm(x * .1, z * .09, 4) + (fbm(x * .8, z * .7, 3) - .5) * .2) * .75);
          }
          const way = Math.abs(x - line(z) + 15); // the taxi track beside it
          return way < 3.4 ? mix([178, 144, 102], worn, smooth(2, 3.4, way + noise(x, z) * .8)) : worn;
        },
        builds: [
          ...[[30, 104], [44, 120], [32, 150], [47, 168], [at(900, 150), 150], [at(985, 176), 176], [at(1130, 120), 120], [at(1430, 132), 132]].map(([x, z]) => ({ x, z, w: 11, d: 22, h: 5.4, roof: 'arch', color: [158, 164, 156], style: 'metal' })),
          house(-36, 156, 15, 9, 5, 3, 'ridge', [214, 184, 140], [156, 78, 50], { style: 'stone', shutters: [74, 92, 66], ivy: true }),
          ...[[-27, 92], [-34, 104], [at(1215, 96), 96], [at(1290, 104), 104], [at(1365, 98), 98]].map(([x, z]) => ({ x, z, w: 6, d: 7, h: 1.5, rise: 2.4, roof: 'gable', color: [138, 130, 90], roofColor: [122, 116, 78], style: 'canvas' })),
        ],
        things: () => [
          { kind: 'fighter', x: at(618, 66), z: 66, h: 4.2 }, { kind: 'fighter', x: at(372, 84), z: 84, h: 4.2 },
          ...[108, 132, 160, 192].map(z => ({ kind: 'fighter', x: line(z) - 21, z, h: 4.2 })), { kind: 'fighter', x: line(205) + 1, z: 205, h: 4.2, flip: true },
          ...[[1166, 80, false], [1392, 88, true]].map(([p, z, flip]) => ({ kind: 'fighter', x: at(p, z), z, h: 4.2, flip })), { kind: 'truck', x: at(846, 92), z: 92, h: 2.8 }, ...[[1250, 73, 0], [1266, 75, 2], [1330, 82, 1]].map(([p, z, look]) => ({ kind: 'soldier', x: at(p, z), z, h: 1.85, look })), { kind: 'olive', x: at(1046, 66), z: 66, h: 9 }, { kind: 'olive', x: at(1500, 66), z: 66, h: 9, look: 1 }, { kind: 'colors', x: at(1280, 92), z: 92, h: 12 },
          ...[860, 884, 946, 1010].map((p, i) => ({ kind: 'cypress', x: at(p, 200), z: 200, h: 15 + i % 2 * 3, look: i % 3 })), { kind: 'tower', x: 24, z: 92, h: 12 }, { kind: 'sock', x: at(470, 92), z: 92, h: 6 }, { kind: 'jeep', x: at(404, 44), z: 44, h: 1.8 },
          ...[[3.6, 58, 0], [5.6, 59, 1], [-9.4, 74, 2], [-3.1, 50, 1]].map(([x, z, look]) => ({ kind: 'soldier', x, z, h: 1.85, look })),
          ...[[-8.6, 38, 0], [-7.3, 38.6, 1]].map(([x, z, look]) => ({ kind: 'barrel', x, z, h: 1.1, look })), { kind: 'crate', x: -10.4, z: 41, h: 1.1 },
          { kind: 'olive', x: at(200, 38), z: 38, h: 9 }, { kind: 'olive', x: at(838, 52), z: 52, h: 10, look: 1 },
          poles([[-22, 62], [-25, 88], [-28, 118], [-31, 155], [-34, 200]], 8),
          scatter(12, 300, -600, 600, 235, 1100, 'olive', 5, 8, (x, z) => noise(x * .012, z * .012 + 3) > .56), scatter(14, 70, -400, 400, 240, 900, 'cypress', 9, 14, (x, z) => noise(x * .02, z * .02) > .66),
          strew(13, 1150, 12, 80, 'grass', .28, .7, (x, z) => !onStrip(x, z) && Math.abs(x - line(z) + 15) > 3.2, [1, 2, 2, 0]), strew(15, 130, 13, 44, 'flowers', .4, .65, (x, z) => !onStrip(x, z) && noise(x * .2, z * .2) > .52, [1, 3, 0]),
          // two coming home
          { kind: 'jet', x: 0, z: 99999, h: 0 }, ...[[470, 352, 420], [548, 372, 520]].map(([p, r, z]) => ({ kind: 'fighter', look: 1, x: at(p, z), z, h: 7, y: 5 + (HOR - r) / F * z })),
        ],
      };
    },
    // a French village in the evening, the street going up to the church
    village() {
      const rolls = rolling(.005, 80, 320, 900, 14), road = z => Math.sin(z * .021) * 5.5 - 1.5, rise = z => 7.5 * smooth(70, 210, z);
      const height = (x, z) => rise(z) + rolls(x, z) + 46 * smooth(500, 1500, z) * fbm(x * .0016 + 4, z * .0012, 3);
      const stone = (x, z, w, h, up, roof, color, tile, lit, more) => { const s = house(x, z, w, 9, h, up, roof, color, tile, { style: 'stone', lit, shutters: w % 2 ? [76, 108, 118] : [110, 74, 54], base: rise(z + 4) - .3, ...more }); return [s, chimney(s)]; };
      return {
        eye: 4.4, height, shadows: 4, blades: true, light: [-.84, .34, -.2], ambient: [.56, .52, .64], sunlight: [1.3, .86, .48], tint: [1.04, .9, .76],
        sky: [[72, 92, 158], [188, 150, 172], [255, 204, 142]], haze: [214, 176, 166], sunhaze: [255, 206, 146], fog: 900, far: 3600, mist: { much: .4, top: 26, low: 0, depth: 300 },
        sun: [352, 398, [255, 214, 140], .9, 15], bloom: .36,
        clouds: { scale: 1.1, seed: 21, from: .55, much: .8, toward: -1.5, lit: [255, 206, 158], dark: [132, 108, 148] },
        cumulus: { lit: [255, 210, 160], dark: [134, 108, 146] }, heaps: [[.05, .05, 90, .5, 9], [.11, .1, 170, .5, 27]],
        stand: -.5,
        ground(x, z) {
          const off = Math.abs(x - road(z));
          if (z < 225 && off < 5.9) bare = 1;
          if (z < 225 && off < 4.1) { // the cobbled street, its gutters, and the crown worn by carts
            const u = x * 2.5, r = Math.floor(z * 2 + (Math.floor(u) % 2) * .5), c = times([168, 146, 124], .6 + .62 * noise(Math.floor(u) * 1.7, r * 2.3));
            const fu = u - Math.floor(u), fr = (z * 2 + (Math.floor(u) % 2) * .5) % 1, joint = Math.max(smooth(.15, .05, Math.min(fu, 1 - fu)) * alongView(z, .06), smooth(.17, .06, Math.min(fr, 1 - fr)) * acrossView(z, .1));
            return times(c, (1 - .5 * joint) * (1 + (.13 - (fu + 1 - fr) * .13) * clamp(18 / z)) * (off > 3.6 ? .66 : 1) * (1 + .22 * smooth(.9, .1, Math.abs(off - 1.3))));
          }
          if (z < 225 && off < 5.9) return times([196, 178, 154], (.74 + .36 * noise(Math.floor((x - road(z)) / .9) * 2.3, Math.floor(z / 1.3) * 1.9)) * (1 - .4 * (((x - road(z)) / .9 + 99) % 1 < .06 ? alongView(z, .06) : (z / 1.3) % 1 < .06 ? acrossView(z, .08) : 0))); // flagged footway
          if (z < 300) return mix(mix([84, 104, 44], [136, 130, 62], fbm(x * .09, z * .08, 3)), [156, 126, 88], smooth(9, 6, off) * .7);
          const p = noise(Math.floor((x + z * .3) / 70) * 3.1, Math.floor(z / 90) * 5.3);
          return times(p < .4 ? [110, 118, 52] : p < .7 ? [206, 166, 84] : [140, 104, 66], .9 + .2 * Math.sin(x * .9 + z * .2) * (p > .4 ? 1 : 0));
        },
        builds: [
          ...stone(-15.5, 66, 11, 6.3, 4, 'gable', [204, 178, 142], [142, 66, 46], .5, { boxes: true }), ...stone(-16, 84, 12, 5.8, 3.6, 'ridge', [186, 160, 128], [116, 58, 48], .4, { boxes: true }),
          ...stone(-15, 104, 11, 6.8, 4, 'gable', [212, 190, 154], [146, 72, 48], .45), ...stone(-13.5, 126, 10, 6, 3.6, 'ridge', [178, 154, 128], [110, 60, 52], .5), ...stone(-15, 150, 12, 6.4, 3.8, 'gable', [196, 172, 138], [136, 70, 50], .4),
          ...stone(15, 58, 12, 6, 3.8, 'ridge', [214, 190, 150], [150, 70, 46], .45, { boxes: true }), ...stone(15.5, 78, 11, 7.2, 4.4, 'gable', [190, 166, 136], [122, 60, 46], .5, { ivy: true }),
          ...stone(14.5, 98, 10, 5.8, 3.6, 'ridge', [206, 178, 142], [140, 68, 48], .45, { boxes: true }), ...stone(15.5, 126, 12, 6.6, 4, 'gable', [182, 158, 130], [112, 60, 52], .4),
          { x: 1, z: 226, w: 8, d: 8, h: 18, rise: 13, roof: 'spire', color: [206, 184, 152], roofColor: [92, 82, 92], style: 'stone', lit: .25, base: 7 }, ...stone(12, 229, 18, 8.5, 6.5, 'ridge', [196, 176, 146], [116, 72, 62], .3, { base: 7 }),
          ...stone(at(-372, 104), 104, 12, 5.6, 3.8, 'ridge', [206, 182, 146], [140, 66, 46], .5, { boxes: true, ivy: true }), ...stone(at(-196, 124), 124, 11, 6.4, 4, 'gable', [190, 166, 134], [118, 58, 48], .45, { boxes: true }), ...stone(at(-62, 150), 150, 13, 5.8, 3.8, 'ridge', [214, 190, 154], [146, 70, 50], .5, { boxes: true }), ...stone(at(88, 190), 190, 12, 6.6, 4, 'gable', [196, 170, 138], [124, 62, 50], .45), ...stone(at(214, 205), 205, 11, 6.4, 3.8, 'ridge', [204, 178, 146], [134, 66, 50], .5),
          house(at(132, 620), 620, 40, 18, 17, 9, 'ridge', [222, 202, 172], [96, 92, 112], { style: 'stone', lit: .3 }), house(at(100, 616), 616, 10, 10, 24, 15, 'spire', [226, 206, 176], [90, 86, 108], { style: 'stone', lit: .2 }), house(at(166, 616), 616, 10, 10, 24, 15, 'spire', [226, 206, 176], [90, 86, 108], { style: 'stone', lit: .2 }),
          wall(at(-470, 50), at(60, 50), 50, .8, [184, 162, 134]), wall(-16, -7.4, 48, .9, [176, 156, 130]), wall(7.2, 22, 36, 1.3, [176, 156, 130]),
        ],
        things: () => [
          ...[[-5.2, 30], [5.4, 46], [-4.6, 70], [6.4, 94], [-2, 132]].flatMap(([x, z]) => { const p = x + road(z) + 1.5; return [bar([p, 0, z], [p, 3.9, z], .15, [44, 42, 46], { w2: .1 }), bar([p, 3.9, z], [p, 4.5, z], .46, [255, 226, 150], { glow: true, w2: .3 }), bar([p - .32, 4.6, z], [p + .32, 4.6, z], .14, [40, 38, 42]), lamp(p, z, 4.2, [255, 180, 92], 3.6, { much: .75 })]; }),
          ...[[-22, 66, 11], [-22, 104, 12], [22, 58, 11], [22, 98, 11]].map(([x, z, y], i) => ({ kind: 'smoke', x: x + 4, z: z - .5, h: 9, y: y + rise(z) - 1.5, look: 1, shade: .9 - i * .05 })),
          ...[[-446, 62, 1], [-268, 92, 2], [-128, 84, 0], [-26, 66, 3]].map(([p, z, look]) => ({ kind: 'tree', x: at(p, z), z, h: 8.5 + look, look })), ...[[-340, 66], [-236, 72], [-92, 68]].map(([p, z]) => ({ kind: 'haystack', x: at(p, z), z, h: 2.4 })), ...[70, 86, 102, 190, 206].map((p, i) => ({ kind: 'cypress', x: at(p, 190), z: 190, h: 17 + i % 3 * 2, look: i % 3 })), ...[[-372, 104], [-62, 150]].map(([p, z]) => ({ kind: 'smoke', x: at(p, z) + 9, z: z - .5, h: 9, y: 10.4 + rise(z) * .5, look: 1, shade: .9 })),
          { kind: 'jeep', x: 3.4, z: 46, h: 1.8, flip: true }, { kind: 'truck', x: -.5, z: 104, h: 2.9 },
          ...[[-3.4, 47, 1], [-2.1, 48, 2], [5, 62, 0], [3.6, 80, 1], [2.4, 120, 0]].map(([x, z, look]) => ({ kind: 'soldier', x: x + road(z), z, h: 1.85, look })),
          ...[[-6.8, 31.5, 1], [-7.9, 32, 0], [6.6, 34.5, 0]].map(([x, z, look]) => ({ kind: 'barrel', x, z, h: 1.1, look })),
          { kind: 'tree', x: at(190, 40), z: 40, h: 12, look: 2 }, { kind: 'tree', x: at(846, 44), z: 44, h: 12.5, look: 1 }, { kind: 'tree', x: -11, z: 208, h: 11 }, { kind: 'tree', x: 26, z: 205, h: 12, look: 2 },
          scatter(22, 320, -600, 600, 300, 1300, 'tree', 6, 11, (x, z) => noise(x * .012, z * .012 + 7) > .55, 4), scatter(25, 90, -300, 300, 250, 800, 'cypress', 10, 17, (x, z) => noise(x * .018, z * .02) > .6),
          strew(23, 620, 13, 60, 'grass', .3, .7, (x, z) => Math.abs(x - road(z)) > 6.1, [0, 1, 2]), strew(24, 130, 13, 36, 'flowers', .5, .85, (x, z) => between(Math.abs(x - road(z)), 6, 8.4) && noise(x * .2, z * .3) > .42, [1, 0, 2, 3]),
          ...[[420, 372, 300], [446, 364, 320], [470, 378, 340], [556, 356, 300]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: 1.7, y: 6.5 + (HOR - r) / F * z, shade: .35 })),
        ],
      };
    },
    // Tuscany: a white road up through cypresses to a farmhouse, and ridge after ridge in the morning mist
    hills() {
      const rolls = rolling(.0042, 130, 170, 760, 31), farm = [17, 176];
      const height = (x, z) => rolls(x, z) + (fbm(x * .02, z * .02, 3) - .5) * 2 * smooth(20, 60, z) - 13 * smooth(44, 110, z) * smooth(210, 130, z) + peak(x, z, farm[0], farm[1], 17, 52) + peak(x, z, 120, 2900, 260, 1050) * (.5 + fbm(x * .002, z * .002, 4)) + peak(x, z, 330, 1050, 70, 190) + peak(x, z, 262, 610, 52, 130) + peak(x, z, at(1290, 180), 180, 15, 50) + peak(x, z, 1800, 2500, 260, 700);
      const road = z => 5.5 * Math.sin(z * .038 - .4) * smooth(8, 60, z) + (z > 90 ? (farm[0] - 3) * smooth(90, 165, z) : 0) + 1.6, vines = (x, z) => between(z, 52, 128) && x < road(z) - 4 && x > -58;
      const s = house(farm[0], farm[1], 15, 10, 7, 3, 'ridge', [236, 192, 132], [178, 88, 54], { style: 'stone', shutters: [92, 104, 74], ivy: true });
      return {
        eye: 5.2, height, shadows: 6, drift: .3, blades: true, light: [-.82, .38, -.2], ambient: [.53, .56, .68], sunlight: [1.28, .98, .56], tint: [1.05, .96, .82],
        sky: [[74, 126, 200], [162, 190, 224], [255, 228, 182]], haze: [184, 192, 214], sunhaze: [255, 226, 178], fog: 1050, far: 4800, mist: { much: .62, top: 14, low: -22, depth: 260 },
        sun: [430, 378, [255, 234, 176], .85, 13], bloom: .36,
        clouds: { scale: .9, seed: 33, from: .58, much: .7, toward: -1.4, lit: [255, 242, 216], dark: [180, 172, 198] },
        cumulus: { lit: [255, 242, 212], dark: [172, 166, 196] }, heaps: [[.07, .045, 100, .46, 15], [.15, .09, 190, .42, 35]],
        stand: .6,
        ground(x, z) {
          const off = Math.abs(x - road(z)) + (noise(x * .9, z * .7) - .5) * .7;
          if (z < 172 && off < 2.3) { // white gravel, worn into two tracks, going to grass at its edges
            bare = smooth(2.3, 1.7, off);
            return mix(mix([118, 132, 58], [196, 174, 92], fbm(x * .4, z * .4, 3)), times(earth(x, z, [226, 208, 174], [190, 166, 130], .24), .92 - .12 * smooth(.45, .1, Math.abs(Math.abs(x - road(z)) - .85)) * clamp(50 / z)), bare);
          }
          if (vines(x, z)) return mix([176, 130, 84], [150, 148, 76], noise(x * .8, z * .5));
          const band = fbm(x * .0085 + 3, z * .0085, 3) + (fbm(x * .06, z * .05, 3) - .5) * .05;
          let c = mix(mix(mix([104, 122, 50], [212, 178, 92], smooth(.41, .435, band)), [142, 146, 64], smooth(.515, .535, band)), [184, 138, 84], smooth(.59, .61, band));
          if (z > 110 && between(band, .43, .52)) c = times(c, .93 + .1 * Math.sin((x * .7 - z * .5) * 1.1)); // mown in rows
          if (z > 140 && band >= .52 && Math.sin((x + z * .4) * .9) > .2) c = mix(c, [92, 108, 48], .7); // more vines, far off
          if (z < 60) c = mix([110, 128, 52], [196, 174, 92], fbm(x * .09, z * .08, 4));
          return mix(c, [214, 190, 118], fbm(x * .12, z * .12, 3) * .26);
        },
        builds: [s, chimney(s), house(farm[0] + 10.5, 179, 6, 7, 11, 2.2, 'spire', [226, 182, 122], [166, 80, 50], { style: 'stone', door: false }),
          house(at(706, 560), 560, 24, 16, 12, 5, 'ridge', [232, 196, 146], [170, 88, 58], { style: 'stone' }), house(at(724, 566), 566, 10, 10, 26, 3, 'spire', [226, 188, 138], [160, 84, 56], { style: 'stone', door: false }), house(at(690, 590), 590, 30, 14, 10, 4, 'ridge', [222, 184, 134], [164, 86, 60], { style: 'stone' }),
          ...[[846, 604, 18, 10], [872, 600, 16, 13], [898, 606, 20, 11], [924, 602, 16, 12], [884, 622, 22, 15], [910, 624, 18, 14]].map(([p, z, w, h], i) => house(at(p, z), z, w, 14, h, 4.5, i % 2 ? 'ridge' : 'gable', [[236, 200, 148], [222, 184, 134], [240, 212, 166]][i % 3], [172, 90, 60], { style: 'stone' })), house(at(893, 614), 614, 8, 8, 34, 4, 'spire', [230, 192, 142], [160, 84, 56], { style: 'stone', door: false }),
          house(at(1290, 176), 176, 16, 10, 7, 3.2, 'ridge', [240, 204, 150], [176, 90, 58], { style: 'stone', shutters: [84, 104, 84], ivy: true }), wall(at(1000, 58), at(1500, 58), 58, .8, [204, 184, 150]),
          wall(-24, -6.2, 42, .85, [204, 184, 150]), wall(7, 30, 44, .85, [204, 184, 150])],
        things: () => [
          ...Array.from({ length: 15 }, (_, i) => { const z = 50 + i * 8.6, k = i % 2 ? -1 : 1; return { kind: 'cypress', x: road(z) + k * 3.4, z, h: 7.6 + (i * 7 % 4) * .8, look: i % 3 }; }),
          ...[-13, -8.5, 20, 25].map((x, i) => ({ kind: 'cypress', x: farm[0] + x, z: 182 + (i % 3) * 4, h: 13 + (i % 3) * 2, look: i % 3 })),
          ...[1232, 1246, 1336, 1352, 1374].map((p, i) => ({ kind: 'cypress', x: at(p, 178), z: 178 + i % 2 * 6, h: 13 + i % 3 * 2, look: i % 3 })), ...[[1090, 60], [1160, 74], [1222, 62], [1330, 70], [1400, 58], [1460, 72], [1120, 96], [1260, 92], [1390, 98]].map(([p, z], i) => ({ kind: 'olive', x: at(p, z), z, h: 6 + i % 3, look: i % 3 })), ...[820, 842, 950, 972].map((p, i) => ({ kind: 'cypress', x: at(p, 300), z: 300, h: 18 + i % 2 * 4, look: i % 3 })),
          { kind: 'olive', x: at(226, 50), z: 50, h: 8.5, look: 1 }, { kind: 'olive', x: at(806, 42), z: 42, h: 10 }, { kind: 'olive', x: at(700, 58), z: 58, h: 6.5, look: 2 }, { kind: 'olive', x: at(770, 70), z: 70, h: 7, look: 1 }, { kind: 'olive', x: at(648, 78), z: 78, h: 6, look: 2 },
          // rows of vines running down the slope
          ...Array.from({ length: 13 }, (_, r) => 54 + r * 5.6).flatMap(z => Array.from({ length: 30 }, (_, i) => ({ kind: 'bush', x: road(z) - 5 - i * 1.7, z: z + Math.sin(i) * .2, h: 1.5, look: (i + z | 0) % 3, shade: .95 }))).filter(t => vines(t.x, t.z)),
          scatter(32, 420, -650, 650, 210, 1500, 'tree', 5, 9, (x, z) => noise(x * .014 + 2, z * .014) > .58, 4), scatter(34, 170, -460, 460, 230, 1100, 'cypress', 10, 17, (x, z) => noise(x * .02, z * .02) > .63), scatter(36, 90, 20, 90, 110, 200, 'olive', 4, 6, (x, z) => Math.hypot(x - farm[0], z - farm[1]) > 24),
          strew(35, 1200, 12, 56, 'grass', .35, .85, (x, z) => Math.abs(x - road(z)) > 2, [1, 2, 0, 2]), strew(37, 460, 12, 46, 'flowers', .5, .9, (x, z) => Math.abs(x - road(z)) > 2.1 && noise(x * .2 + 3, z * .16) > .46, [1, 1, 2, 3]),
          ...[[-3.4, 17, 0], [4.9, 20, 1], [5.8, 21, 2]].map(([x, z, look]) => ({ kind: 'rock', x, z, h: .6, look })),
        ],
      };
    },
    // Birmingham in the rain: a street of brick terraces, lamps in the wet, chimneys and a barrage balloon
    city() {
      const rand = seeded(41), brick = [[150, 72, 54], [128, 66, 54], [162, 92, 66], [110, 76, 68], [140, 108, 90]], roofs = [[70, 74, 88], [62, 64, 76], [84, 80, 88]];
      const block = (x, z, w, h, more) => ({ x, z, w, d: 13, h, rise: 3.2, roof: rand() < .45 ? 'gable' : 'ridge', color: brick[Math.floor(rand() * brick.length)], roofColor: roofs[Math.floor(rand() * 3)], style: 'brick', lit: .46, door: true, doorway: [[38, 70, 60], [110, 34, 32], [36, 48, 82]][Math.floor(rand() * 3)], base: 0, ...more });
      const builds = [];
      for (let z = 48, i = 0; z < 330; z += 19 + i * .6, i++) for (const k of [-1, 1]) { if (k < 0 && z < 80) continue; const s = block(k * (15.5 + rand()), z, 12, 8 + rand() * 5 + z * .012); builds.push(s); if (z < 190) builds.push(chimney(s)); }
      for (let x = -150; x < 150; x += 16) if (Math.abs(x) > 24) { builds.push(block(x, 150 + rand() * 60, 14, 12 + rand() * 8)); builds.push(block(x + 5, 260 + rand() * 60, 15, 16 + rand() * 14)); }
      builds.push({ x: 4, z: 372, w: 34, d: 14, h: 26, rise: 7, roof: 'ridge', color: [128, 112, 100], roofColor: [70, 74, 86], style: 'stone', lit: .5, base: 0 }, { x: 4, z: 366, w: 9, d: 9, h: 40, rise: 13, roof: 'spire', color: [136, 120, 106], roofColor: [66, 84, 84], style: 'stone', lit: .3, base: 0 });
      for (let p = -500, i = 0; p < 300; p += 150, i++) { const z = 104 + i % 2 * 7, s = block(at(p, z), z, 9.6, 7 + i % 3 * 1.6); builds.push(s, chimney(s)); }
      const stacks = [[-58, 210, 44], [-44, 330, 58], [46, 300, 56], [74, 250, 42], [at(64, 260), 260, 52], [at(196, 300), 300, 62], [at(-300, 200), 200, 40]];
      for (const [x, z, h] of stacks) builds.push({ x, z, w: 4.4, d: 4, h, color: [132, 70, 54], style: 'brick', glass: false, base: 0 });
      return {
        eye: 4.4, height: () => 0, flat: true, light: [-.3, .8, -.5], ambient: [.66, .71, .82], sunlight: [.34, .34, .38], tint: [.84, .86, .94], rich: 1.16, punch: .7, bloom: .4,
        sky: [[92, 104, 126], [132, 142, 158], [192, 192, 190]], haze: [160, 168, 182], fog: 330, far: 900,
        clouds: { scale: 1.3, seed: 42, from: .38, soft: .3, toward: 0, lit: [204, 208, 212], dark: [88, 98, 118] },
        builds, stand: 0,
        ground(x, z) {
          const off = Math.abs(x);
          bare = 1;
          if (off > 6.6) return times([150, 146, 142], (.74 + .36 * (.5 + (noise(Math.floor(x / 1.2) * 2.1, Math.floor(z / 1.5) * 1.3) - .5) * clamp(30 / z))) * (1 - .34 * ((x / 1.2 + 99) % 1 < .05 ? alongView(z, .06, x) : (z / 1.5) % 1 < .05 ? acrossView(z, .08) : 0))); // flags
          if (off > 6.1) return [186, 182, 176]; // the kerb
          if (Math.abs(off - 1.6) < .055 || Math.abs(off - 3) < .055) return [136, 142, 152]; // tram rails
          const u = x * 2.6, r = z * 2.2 + (Math.floor(u) % 2) * .5;
          const fu = u - Math.floor(u), fr = r % 1;
          return times([92, 92, 102], (.66 + .62 * mix([.5, 0, 0], [noise(Math.floor(u) * 1.9, Math.floor(r) * 2.7), 0, 0], clamp(50 / z))[0]) * (1 - .42 * Math.max(smooth(.15, .05, Math.min(fu, 1 - fu)) * alongView(z, .06), smooth(.17, .06, Math.min(fr, 1 - fr)) * acrossView(z, .1))));
        },
        shine: (x, z) => (Math.abs(x) < 6 && (fbm(x * .24, z * .085, 4) > .41) || fbm(x * .2 + 4, z * .1, 3) > .56 ? 1 : 0),
        things: () => [
          { kind: 'balloon', x: at(400, 330), z: 330, h: 24, y: 42 }, { kind: 'balloon', x: at(640, 420), z: 420, h: 26, y: 50, flip: true }, { kind: 'balloon', x: at(548, 800), z: 800, h: 30, y: 74 },
          { kind: 'balloon', x: at(122, 400), z: 400, h: 26, y: 74 }, { kind: 'balloon', x: at(-180, 360), z: 360, h: 24, y: 48, flip: true }, ...[[-400, 52], [-236, 55], [-74, 52]].flatMap(([p, z]) => { const x = at(p, z); return [bar([x, 0, z], [x, 5, z], .17, [40, 48, 46], { w2: .1 }), bar([x, 4.7, z], [x, 5.3, z], .36, [255, 232, 170], { glow: true }), lamp(x, z, 5, [255, 186, 96], 3.8, { much: .7, shimmer: .6, always: true })]; }), { kind: 'bus', x: at(-160, 76), z: 76, h: 4.2 }, ...[[-330, 48, 0], [-312, 49, 1], [-128, 47, 2], [-36, 56, 0]].map(([p, z, look]) => ({ kind: 'walker', x: at(p, z), z, h: 2.15, look })),
          ...stacks.map(([x, z, y]) => ({ kind: 'smoke', x: x + 6, z: z - 2, h: 30, y: y - 4, look: 2 })),
          ...[[-13, 40], [-14, 69], [14, 54], [15, 84]].map(([x, z]) => ({ kind: 'smoke', x: x + 4.4, z: z - 1, h: 9, y: 13, look: 0 })),
          ...[24, 41, 62, 90, 126, 170].flatMap((z, i) => { const k = i % 2 ? 1 : -1, x = k * 7.3; return [bar([x, 0, z], [x, 5, z], .17, [40, 48, 46], { w2: .1 }), bar([x, 4.9, z], [x - k * 1.1, 5.2, z], .09, [40, 48, 46]), bar([x - k * 1.1, 4.7, z], [x - k * 1.1, 5.15, z], .34, [255, 232, 170], { glow: true }), lamp(x - k * 1.1, z, 4.9, [255, 186, 96], 3.8, { much: .7, shimmer: .62, always: true })]; }),
          { kind: 'bus', x: 4, z: 92, h: 4.2, flip: true }, lamp(-1.6, 91, 1.1, [255, 224, 160], 1.6, { much: .6, shimmer: .5, always: true }), { kind: 'truck', x: -3.6, z: 64, h: 2.8 }, lamp(-7.1, 63.5, 1, [255, 224, 160], 1.5, { much: .7, shimmer: .6, always: true }), { kind: 'truck', x: 3, z: 120, h: 2.9, flip: true },
          // pillar box
          bar([-7.9, 0, 37], [-7.9, 1.55, 37], .62, [196, 30, 28]), bar([-8.25, 1.6, 37], [-7.55, 1.6, 37], .2, [170, 24, 24]), bar([-8.1, 1.2, 36.7], [-7.75, 1.2, 36.7], .07, [20, 14, 14]),
          ...[[-9.2, 44, 0], [8.1, 40, 1], [9.6, 47, 2], [-7.9, 62, 1], [-9.4, 63, 2], [8.4, 84, 1], [-8, 118, 2]].map(([x, z, look]) => ({ kind: 'walker', x, z, h: 2.15, look, flip: z % 2 > 0 })),
          ...[[9.2, 36], [-10.4, 40]].map(([x, z]) => ({ kind: 'sandbags', x, z, h: .9 })),
        ],
        after(g, drop, { x: x0, y: y0, w, h }) {
          for (let i = 0; i < w * h / 700; i++) {
            const x = x0 + drop() * w, y = y0 + drop() * h, n = drop() ** 2;
            g.strokeStyle = `rgba(220,230,244,${.06 + n * .2})`; g.lineWidth = .5 + n;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2 - n * 5, y + 9 + n * 30); g.stroke();
          }
          for (let i = 0; i < w * .5; i++) { const y = 560 + drop() * 570, k = (y - 460) / 300; g.strokeStyle = 'rgba(226,236,248,.34)'; g.lineWidth = .8; g.beginPath(); g.ellipse(x0 + drop() * w, y, 2 + 4 * k, .8 + 1.5 * k, 0, Math.PI, TAU); g.stroke(); } // drops striking the road
        },
      };
    },
    // the last of the sun over a bivouac: tents, a fire, lanterns, and dark country folding away
    dusk() {
      const rolls = rolling(.0042, 90, 210, 900, 51);
      const height = (x, z) => rolls(x, z) + 12 * smooth(260, 700, z) + (fbm(x * .03, z * .03, 3) - .5) * 1.5 * smooth(14, 40, z) + peak(x, z, -500, 2600, 190, 620) + peak(x, z, 420, 3000, 240, 700) * (.7 + .5 * fbm(x * .004, 3, 3));
      const tent = (x, z, lit) => ({ x, z, w: 7.4, d: 10, h: 1.6, rise: 2.8, roof: 'gable', color: [150, 138, 92], roofColor: [132, 122, 80], style: 'canvas', lit }), track = z => 1.5 + Math.sin(z * .045) * 4 + z * .03;
      const fire = [at(560, 44), 44];
      return {
        eye: 4.6, height, shadows: 6, blades: true, light: [-.35, .2, .8], ambient: [1, .76, .8], sunlight: [1.9, 1.1, .64], tint: [1.12, .82, .68], grain: .62, rich: 1.16, bloom: .42,
        sky: [[30, 42, 92], [176, 88, 104], [255, 178, 88]], haze: [176, 102, 96], sunhaze: [255, 168, 92], fog: 900, far: 4200, mist: { much: .5, top: 18, low: 0, depth: 420 },
        sun: [500, 434, [255, 196, 98], 1.1, 25], disc: [255, 240, 184],
        clouds: { scale: 1.2, seed: 53, from: .5, toward: 0, lit: [255, 150, 92], dark: [88, 56, 94] },
        cumulus: { lit: [255, 164, 96], dark: [104, 62, 98] }, heaps: [[.06, .035, 110, .5, 7], [.12, .07, 190, .46, 19]],
        stand: 0,
        ground(x, z) {
          const c = mix(mix([124, 102, 54], [92, 88, 44], fbm(x * .05, z * .05, 4)), [146, 112, 68], smooth(.54, .7, fbm(x * .09 + 4, z * .06, 3)));
          const off = Math.abs(x - track(z)), rut = Math.min(Math.abs(off - 1), 9), glow = z < 90 ? Math.exp(-Math.hypot(x - fire[0], z - fire[1]) / 4.6) : 0;
          bare = z < 170 ? smooth(2.3, 1.5, off) : 0;
          const d = bare ? mix(c, times(earth(x, z, [172, 126, 82], [134, 94, 60]), 1 - .3 * smooth(.5, .2, rut)), bare) : c;
          return glow > .02 ? [d[0] + 230 * glow, d[1] + 110 * glow, d[2] + 26 * glow] : d;
        },
        builds: [tent(-15, 62, true), tent(-16, 84, false), tent(-15, 110, true), tent(17, 66, true), tent(19, 84, true), tent(16.5, 98, false), tent(19, 128, true), tent(-26, 76, true), tent(29, 88, true), tent(-30, 124, false), ...[[1112, 92, true], [1262, 108, true], [1420, 92, true], [1180, 140, false], [1340, 146, true], [1470, 150, true], [1060, 150, true], [800, 130, true], [900, 150, true]].map(([p, z, lit]) => tent(at(p, z), z, lit))],
        things: () => [
          { kind: 'campfire', x: fire[0], z: fire[1], h: 2.3, glow: true }, { kind: 'light', x: fire[0], z: fire[1], h: 1, y: .8, r: 6, color: [255, 128, 46], much: .7 }, { kind: 'smoke', x: fire[0] + 1.2, z: fire[1] + .3, h: 9, y: 1.6, look: 0, shade: .9 },
          ...[[-2, 44.4, 0], [1.9, 43.4, 1], [-.9, 46.6, 2], [1.6, 47, 0], [-9, 37, 1], [6.5, 63, 2], [7.6, 64, 0]].map(([x, z, look]) => ({ kind: 'soldier', x: x + (z > 42 && z < 48 ? fire[0] : 0), z, h: 1.85, look, shade: .8 })),
          ...[[-11, 61], [13, 65], [-11, 83], [14, 83], [-10, 109]].flatMap(([x, z]) => [bar([x, 0, z], [x, 2.2, z], .09, [60, 44, 30]), lamp(x, z, 2.2, [255, 176, 84], 1.9, { much: .7 })]),
          { kind: 'campfire', x: at(1196, 54), z: 54, h: 2.3, glow: true }, { kind: 'light', x: at(1196, 54), z: 54, h: 1, y: .8, r: 6, color: [255, 128, 46], much: .7 }, ...[[1170, 53, 0], [1224, 54, 1], [1300, 50, 2]].map(([p, z, look]) => ({ kind: 'soldier', x: at(p, z), z, h: 1.85, look, shade: .8 })), ...[[1160, 59.6], [1302, 65.6], [1370, 59.6]].flatMap(([p, z]) => { const x = at(p, z); return [bar([x, 0, z], [x, 2.2, z], .09, [60, 44, 30]), lamp(x, z, 2.2, [255, 176, 84], 1.9, { much: .7 })]; }), { kind: 'truck', x: at(1340, 46), z: 46, h: 3 }, { kind: 'tree', x: at(1066, 58), z: 58, h: 13 }, { kind: 'tree', x: at(1474, 54), z: 54, h: 13, look: 2 }, { kind: 'tree', x: at(968, 104), z: 104, h: 15, look: 1 },
          { kind: 'truck', x: 9, z: 104, h: 3 }, { kind: 'truck', x: -5, z: 136, h: 3, flip: true }, { kind: 'jeep', x: at(372, 50), z: 50, h: 1.8 }, { kind: 'colors', x: at(446, 74), z: 74, h: 12, shade: .9 },
          { kind: 'crate', x: 9.2, z: 39, h: 1.1 }, { kind: 'crate', x: 7.2, z: 40, h: 1 }, { kind: 'crate', x: 8.4, z: 39.6, h: .9, y: 1.05 }, { kind: 'sandbags', x: -8.6, z: 33, h: .9 },
          poles([[-20, 52], [-20, 80], [-21, 112], [-22, 150], [-24, 200], [-26, 260]], 8.5, [66, 46, 36], [40, 24, 28]),
          { kind: 'tree', x: at(204, 46), z: 46, h: 13, look: 1 }, { kind: 'tree', x: at(834, 50), z: 50, h: 14, look: 2 },
          scatter(52, 460, -700, 700, 210, 1600, 'tree', 6, 12, (x, z) => noise(x * .009, z * .012) > .55, 4),
          strew(54, 1250, 12, 70, 'grass', .25, .6, (x, z) => Math.abs(x - track(z)) > 2.1, [2, 3, 3, 1]),
          ...[[380, 352, 400], [402, 346, 410], [424, 341, 420], [360, 345, 390], [338, 339, 380]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: 2, y: 7 + (HOR - r) / F * z, shade: .16 })),
        ],
      };
    },
    // Camp Hale, Colorado: huts under the snow, a frozen creek, deep firs, and the Rockies over everything
    mountains() {
      const creek = z => 2 + Math.sin(z * .03) * 7 + z * .02 + 7 * smooth(34, 6, z);
      const height = (x, z) => {
        const soft = (fbm(x * .035, z * .035, 3) - .5) * 2.6 - 7 * smooth(40, 120, z), dip = z < 420 ? 2.6 * smooth(6, 2, Math.abs(x - creek(z))) * smooth(16, 40, z) : 0, rise = smooth(270, 1500, z);
        if (!rise) return soft - dip;
        const m = crest(x * .0019 + 3.4, z * .0019) * 360 + crest(x * .0049, z * .0049 + 7) * 130 + crest(x * .012 + 5, z * .012) * 46 + fbm(x * .03, z * .03, 3) * 22;
        return soft + rise * m * (.5 + .75 * smooth(900, 2600, z)) + peak(x, z, 60, 2500, 150, 500);
      };
      return {
        eye: 5.2, height, shadows: 9, drift: .35, light: [-.84, .36, -.06], ambient: [.5, .62, .86], sunlight: [.82, .7, .5], tint: [.94, .98, 1.04], grain: .25, rich: 1.06,
        sky: [[30, 84, 168], [104, 162, 222], [212, 228, 240]], haze: [168, 196, 228], fog: 2700, far: 5600, mist: { much: .42, top: 40, low: -8, depth: 620 },
        clouds: { scale: .8, seed: 61, from: .62, much: .7, toward: -1.4, lit: [255, 253, 250], dark: [176, 194, 220] },
        cumulus: { lit: [255, 253, 250], dark: [158, 180, 212] }, heaps: [[.14, .07, 120, .48, 13], [.2, .12, 210, .5, 29]],
        stand: 3, doorHeight: 0,
        ground(x, z, h, steep) {
          const off = Math.abs(x - creek(z));
          if (z < 420 && off < 2.1) return mix([128, 172, 200], [206, 228, 244], smooth(.4, .62, fbm(x * .3, z * .12, 3)));
          const way = Math.abs(x + 4.5 - Math.sin(z * .05) * 2.5);
          let snow = mix([224, 233, 248], [253, 253, 255], fbm(x * .06, z * .06, 3));
          if (z < 130 && (Math.abs(way - .28) < .13 || Math.abs(way - .78) < .13)) snow = times(snow, .8); // ski tracks
          if (z < 250) return times(snow, .96 + .08 * noise(x * .5, z * 1.6)); // wind ripples
          const rock = mix([78, 76, 90], [138, 124, 118], fbm(x * .03, z * .08 + h * .06, 4));
          return mix(snow, rock, smooth(.26, .46, steep + (fbm(x * .022, z * .022, 4) - .5) * .5) * smooth(20, 70, h));
        },
        builds: [
          ...[[-19, 92], [-20, 122], [-22, 156], [23, 106], [25, 140], [28, 178], [at(-376, 92), 92], [at(-236, 104), 104], [at(-96, 94), 94], [at(-300, 140), 140], [at(-150, 146), 146], [at(70, 160), 160], [at(190, 190), 190]].flatMap(([x, z]) => { const s = house(x, z, 13, 9, 3.6, 3.6, 'ridge', [146, 100, 64], [236, 242, 252], { style: 'planks', lit: .85, snowy: true }); s.base = height(x, z) - .4; return [s, chimney(s)]; }),
          house(at(610, 72), 72, 8, 8, 3.4, 3.8, 'gable', [154, 106, 66], [238, 243, 252], { style: 'planks', lit: .9, snowy: true }),
        ],
        things: () => [
          { kind: 'snowpine', x: at(214, 31), z: 31, h: 15, look: 1 }, { kind: 'snowpine', x: at(280, 44), z: 44, h: 14, look: 2 }, { kind: 'snowpine', x: at(806, 35), z: 35, h: 16 }, { kind: 'snowpine', x: at(742, 52), z: 52, h: 14, look: 1 }, { kind: 'snowpine', x: at(686, 82), z: 82, h: 14, look: 2 }, { kind: 'snowpine', x: at(352, 76), z: 76, h: 13 }, { kind: 'snowpine', x: at(388, 104), z: 104, h: 15, look: 2 },
          ...[[-436, 46, 15, 0], [-306, 62, 13, 2], [-168, 70, 14, 1], [-44, 48, 15, 2], [22, 62, 14, 1], [118, 96, 14, 0], [236, 84, 15, 2]].map(([p, z, h, look]) => ({ kind: 'snowpine', x: at(p, z), z, h, look })), ...[[-376, 92], [-236, 104], [-96, 94]].map(([p, z]) => ({ kind: 'smoke', x: at(p, z) + 4, z: z - .5, h: 12, y: height(at(p, z), z) + 7, look: 1, shade: 1.05 })), ...[[-262, 56, 0], [-240, 60, 1]].map(([p, z, look]) => ({ kind: 'soldier', x: at(p, z), z, h: 1.85, look })),
          scatter(62, 1700, -900, 900, 230, 1250, 'snowpine', 8, 15, (x, z) => noise(x * .012, z * .012) > .44 && height(x, z) < 130), scatter(63, 120, -130, 130, 120, 260, 'snowpine', 8, 15, (x, z) => Math.abs(x - creek(z)) > 9 && Math.abs(Math.abs(x) - 22) > 8),
          fence([[-18, 39], [-9, 35], [-7.4, 34]], { color: [112, 82, 58], cap: [244, 248, 255], w: .18 }), fence([[-.2, 34], [10, 38], [24, 48]], { color: [112, 82, 58], cap: [244, 248, 255], w: .18 }),
          ...[[-19, 92], [-20, 122], [23, 106], [25, 140]].map(([x, z]) => ({ kind: 'smoke', x: x + 4, z: z - .5, h: 12, y: height(x, z) + 7, look: 1, shade: 1.05 })),
          ...[[-7.4, 48, 0], [-4, 60, 2], [-2.2, 62, 1]].map(([x, z, look]) => ({ kind: 'soldier', x, z, h: 1.85, look })), { kind: 'sled', x: 6.6, z: 46, h: 1.2 }, { kind: 'colors', x: 12, z: 92, h: 12 },
          ...[[3.4, 21], [-7.4, 24]].map(([x, z], i) => ({ kind: 'rock', x, z, h: .8, look: 3 + i * 4 })),
          strew(64, 34, 15, 50, 'grass', .25, .5, (x, z) => noise(x * .3, z * .3) > .56, [3]),
          poles([[14, 46], [13, 72], [13, 104], [14, 146], [16, 200]], 8, [88, 66, 50]),
        ],
      };
    },
    // Belleau Wood: a path into the mist between the trunks, poppies and ferns at their feet
    forest() {
      big = .3;
      const path = z => .3 + (2.1 + Math.sin(z * .06) * 3.2) * smooth(5, 30, z), rolls = rolling(.02, 8, 25, 140, 71);
      const height = (x, z) => rolls(x, z) + (fbm(x * .09, z * .09, 3) - .5) * .9 - .35 * smooth(2.6, .6, Math.abs(x - path(z)));
      return {
        eye: 4, height, blades: true, shadows: 0, light: [-.5, .7, .3], ambient: [.52, .58, .52], sunlight: [.86, .84, .58], tint: [.9, .95, .86], drift: 0, bloom: .42,
        sky: [[150, 172, 150], [202, 212, 168], [246, 240, 196]], haze: [196, 208, 166], sunhaze: [250, 242, 192], fog: 105, far: 420, sun: [560, 372, [255, 246, 200], .9, 0], glitter: 0,
        clouds: { scale: 1.4, seed: 72, from: .46, soft: .3, much: .5, toward: 0, lit: [244, 242, 204], dark: [176, 190, 160] },
        stand: 2,
        ground(x, z) {
          const off = Math.abs(x - path(z)) + (noise(x * 1.1, z * .9) - .5) * 1.1, moss = mix([50, 82, 28], [130, 146, 54], fbm(x * .2, z * .2, 3));
          const leaves = mix([92, 70, 42], [142, 108, 62], noise(x * 5, z * 5)), floor_ = mix(moss, leaves, smooth(.46, .74, fbm(x * .08 + 2, z * .08, 4) + (fbm(x * .9, z * .8, 3) - .5) * .3) * .8);
          bare = smooth(1.9, .8, off);
          const sunny = smooth(.52, .68, fbm(x * .16 + 7, z * .11, 3)); // light that has found its way down
          return times(mix(floor_, earth(x, z, [122, 98, 72], [84, 66, 47]), bare), .74 + (.5 - .24 * bare) * sunny);
        },
        things: () => [
          scatter(73, 300, -200, 200, 120, 330, 'tree', 13, 21, null, 4), scatter(74, 210, -120, 120, 46, 200, 'trunk', 17, 27, (x, z) => Math.abs(x - path(z)) > 3.6),
          ...[[258, 24, 22, 0], [352, 37, 24, 1], [700, 27, 24, 2], [792, 36, 23, 0], [640, 46, 25, 1], [440, 58, 24, 2], [170, 40, 24, 1], [806, 33, 25, 1], [950, 42, 24, 2], [1092, 36, 24, 0], [1216, 52, 25, 1], [1352, 38, 24, 2], [1452, 44, 25, 0]].map(([p, z, h, look]) => ({ kind: 'trunk', x: at(p, z), z, h, look })),
          scatter(75, 150, -80, 80, 26, 130, 'bush', 1.1, 2.6, (x, z) => Math.abs(x - path(z)) > 2.8), strew(78, 330, 10, 70, 'fern', .6, 1.25, (x, z) => Math.abs(x - path(z)) > 1.9 && noise(x * .22, z * .2) > .4),
          strew(76, 1300, 9, 60, 'grass', .3, .7, (x, z) => Math.abs(x - path(z)) > 1.5, [0, 0, 1]), strew(77, 360, 10, 50, 'flowers', .45, .8, (x, z) => Math.abs(x - path(z)) > 1.6 && noise(x * .17, z * .15) > .47, [1, 1, 1, 0]),
          // a fallen trunk, moss-covered, and a stretch of old trench wall
          bar([-6.5, .5, 22], [-1.4, .42, 26], 1, [96, 82, 58], { w2: .8 }), ...Array.from({ length: 16 }, (_, i) => { const t = (i + .5) / 16; return { kind: i % 3 ? 'grass' : 'fern', x: -6.5 + 5 * t, z: 21.9 + 4 * t, y: .8 - .1 * t + height(-6.5 + 5 * t, 22 + 4 * t), h: .28 + (i * 7 % 5) * .05, look: 0 }; }), bar([-1.5, .42, 26], [-1.35, .42, 26], .72, [176, 140, 92]),
          ...[[8.2, 30], [10.6, 31], [9.4, 30.4]].map(([x, z], i) => ({ kind: 'sandbags', x, z, h: i === 2 ? 1 : 1.5, y: i === 2 ? height(x, z) + 1.25 : undefined })),
          ...[[-3.6, 14, .6], [6, 15.5, .8], [5.1, 24, .7], [-.5, 33, .8]].map(([x, z, h], i) => ({ kind: 'rock', x, z, h, look: i % 3 })),
        ],
        after(g, leaf, { x: x0, y: y0, w, h }) {
          for (let i = 0; i < w * .17; i++) { // the canopy overhead, thinning toward the middle distance
            const y = leaf() ** 1.8 * 320 - 10, high = clamp(1 - y / 320);
            foliage(g, leaf, x0 + leaf() * w, y, 34 + leaf() * 26, 20 + leaf() * 14, 80 + high * 60, 3.2, mix([92, 118, 62], [22, 42, 16], high), mix([206, 218, 130], [124, 156, 60], high));
          }
          const soft = canvas(Math.ceil(w / 8), Math.ceil(h / 8)), s = soft.getContext('2d'); s.scale(soft.width / w, soft.height / h); s.translate(-x0, -y0);
          for (const from of [560, 900, 1260]) for (let i = 0; i < 9; i++) { // shafts of light through the canopy, fanning from the sun: drawn small, so that they come out soft
            const x = from + (i - 4) * 46 + leaf() * 30, k = (x - from) * .9 - 110, w = 16 + leaf() * 30;
            s.fillStyle = grad(s, x, 180, x + k, 860, 'rgba(255,246,196,0)', 'rgba(255,246,196,.24)', 'rgba(255,240,186,.13)', 'rgba(255,240,186,0)');
            s.beginPath(); s.moveTo(x, 180); s.lineTo(x + w * .6, 180); s.lineTo(x + k + w * 2.4, 860); s.lineTo(x + k - w, 860); s.fill();
          }
          g.drawImage(soft, x0, y0, w, h);
          for (let i = 0; i < w * .14; i++) disc(g, x0 + leaf() * w, 380 + leaf() * 440, 1 + leaf() * 1.4, 1 + leaf() * 1.4, `rgba(255,250,206,${.2 + leaf() * .5})`);
        },
      };
    },
    // the Solomons: palms, an outrigger and a jetty, clear shallows over a reef, and green islands
    lagoon() {
      const shore = x => 47 + (fbm(x * .03, 3, 3) - .5) * 20 - x * .22;
      const height = (x, z) => {
        const beach = (shore(x) - z) * .085 + (fbm(x * .16, z * .16, 3) - .5) * .5 * smooth(2, 12, shore(x) - z);
        const isle = peak(x, z, 60, 1150, 190, 150) * (.55 + .9 * fbm(x * .012, z * .012, 4)) + peak(x, z, 210, 1300, 150, 130) * (.6 + .8 * fbm(x * .012, z * .012, 4)) + peak(x, z, -330, 1900, 230, 260) * (.6 + .8 * fbm(x * .008, z * .008, 4)) + peak(x, z, 700, 2700, 300, 520) + (peak(x, z, -520, 1250, 190, 170) + peak(x, z, -1330, 1500, 250, 270)) * (.55 + .9 * fbm(x * .011, z * .011, 4)) + peak(x, z, -60, 560, 9, 30);
        return Math.max(isle - 4, Math.min(1.7, beach));
      };
      const jetty = Array.from({ length: 36 }, (_, i) => ({ thin: true, x: at(560, 50) + i * .255, z: 42 + i * 1.5, w: 3.2, d: 1.52, h: 1.05, base: .15, style: 'planks', color: [206, 172, 128], glass: false }));
      return {
        eye: 4.6, height, sea: 0, shadows: 6, light: [-.66, .62, -.12], ambient: [.56, .66, .76], sunlight: [.94, .84, .62], tint: [1.03, 1, .92], rich: 1.18, grain: .5,
        sky: [[22, 104, 204], [88, 172, 234], [204, 236, 244]], haze: [170, 212, 234], fog: 2300, far: 4200,
        sun: [700, 120, [255, 250, 220], .35, 0], glitter: .7, chop: .9,
        clouds: { scale: 1.15, seed: 81, from: .6, much: .6, toward: 1.2, lit: [255, 254, 250], dark: [172, 194, 218] },
        cumulus: { lit: [255, 254, 248], dark: [146, 176, 208] }, heaps: [[.03, .075, 80, .66, 2], [.06, .13, 150, .62, 17], [.16, .18, 250, .5, 41]],
        doorHeight: 1, stand: 0,
        ground(x, z, h) {
          if (z > 300) return times(mix([22, 70, 34], [104, 148, 52], smooth(.3, .7, fbm(x * .05, z * .05, 4))), .5 + .5 * noise(x * .11, z * .11) + .5 * noise(x * .5, z * .3)); // jungle
          bare = .8;
          const dry = times(mix([232, 212, 170], [206, 182, 138], fbm(x * .3, z * .3, 3)), 1 + pebbles(x, z, .3, .12) * .5 + pebbles(x + 2, z, .14, .2) * .4);
          const ripple = 1 + .09 * Math.sin(z * 2.2 + fbm(x * .5, z * .3, 2) * 7) * clamp(40 / z), tide = smooth(.16, .02, Math.abs(h - .62 - noise(x * .2, 4) * .2));
          return mix(times(mix(dry, [176, 146, 104], smooth(.34, .04, h)), ripple), [128, 104, 62], tide * .45 * noise(x * 3, z * 3)); // wrack along the tide line
        },
        water(x, z) {
          const out = clamp((z - shore(x)) / 190), reef = smooth(.5, .66, fbm(x * .045, z * .045, 4)) * (1 - out) * smooth(.02, .12, out), net = (1 - Math.abs(2 * noise(x * .7 + noise(x, z) * 1.5, z * .5) - 1)) ** 5 * clamp(1 - out * 3);
          return mix(mix(mix([176, 238, 216], [34, 184, 190], smooth(0, .2, out)), [10, 74, 140], smooth(.2, 1, out)), [44, 112, 98], reef).map(c => c + net * 46);
        },
        foam: (x, z) => { const d = z - shore(x), lap = (c, w, k) => clamp(1 - Math.abs(d - c - noise(x * .2, c) * 2.4) / w) * k; return (lap(.9, 1, 1.5) + lap(6, .8, .8) + lap(118, 6, 1.1)) * (.25 + fbm(x * .8, z * .8, 3)); },
        builds: [...jetty, ...[[-158, 52]].map(([p, z]) => house(at(p, z), z, 5.4, 4, 2.7, 2.5, 'ridge', [196, 158, 104], [186, 160, 104], { style: 'planks' }))],
        things: () => [
          ...[[236, 29, 13, 0], [330, 37, 12.5, 2], [792, 27, 13, 1], [726, 34, 12, 0], [170, 33, 14, 1]].map(([p, z, h, look]) => ({ kind: 'palm', x: at(p, z), z, h, look })),
          jetty.filter((d, i) => i % 4 === 0).flatMap((d, i) => [-1, 1].map(k => bar([d.x + k * 1.55, -1.4, d.z + .2], [d.x + k * 1.55, i % 2 ? 1.5 : 2.3, d.z + .2], .26, [122, 94, 66], { fixed: true }))), bar([at(560, 50) - 1.55, 2.1, 42.2], [at(560, 50) + 6.6, 2.1, 90.2], .06, [210, 190, 150], { fixed: true }),
          ...[[-436, 42, 13, 0], [-262, 46, 14, 2], [-84, 60, 13.5, 1], [-46, 38, 13, 0], [52, 40, 15, 1], [150, 46, 16.5, 2]].map(([p, z, h, look]) => ({ kind: 'palm', x: at(p, z), z, h, look })), { kind: 'canoe', x: at(-150, 41), z: 41, h: 1.4 }, { kind: 'corsair', x: at(-352, 54), z: 54, h: 3 }, { kind: 'sailboat', x: at(-120, 260), z: 260, h: 11 }, { kind: 'corsair', look: 1, x: at(120, 260), z: 260, h: 6, y: 62 },
          { kind: 'canoe', x: at(420, 44), z: 44, h: 1.5, flip: true }, { kind: 'canoe', x: at(500, 110), z: 110, h: 1.8 }, { kind: 'corsair', look: 1, x: at(700, 300), z: 300, h: 7, y: 38 }, { kind: 'corsair', look: 1, x: at(628, 360), z: 360, h: 7, y: 51 },
          { kind: 'sailboat', x: at(470, 250), z: 250, h: 11 }, { kind: 'sailboat', x: at(628, 420), z: 420, h: 11, flip: true }, { kind: 'destroyer', x: at(352, 800), z: 800, h: 24 },
          scatter(83, 46, -100, -24, 530, 590, 'palm', 9, 15, (x, z) => height(x, z) > .4), scatter(84, 240, -60, 320, 1000, 1180, 'palm', 11, 17, (x, z) => between(height(x, z), .3, 22)),
          strew(82, 30, 14, 36, 'bush', .6, 1.2, (x, z) => Math.abs(x / z) > .24 && (x / z > -.6 || z > 30) && shore(x) - z > 6), strew(85, 90, 11, 32, 'grass', .4, .9, (x, z) => Math.abs(x / z + .02) > .16 && shore(x) - z > 7, [0, 1]), strew(86, 34, 12, 40, 'rock', .18, .5, (x, z) => shore(x) - z > 1),
          bar([-5.4, .14, 27], [-2.2, .24, 29], .26, [190, 172, 144], { w2: .16 }), bar([-3.9, .2, 28], [-3.4, .7, 28.6], .1, [190, 172, 144]), { kind: 'crate', x: 7, z: 36, h: 1 }, { kind: 'barrel', x: 9, z: 37, h: 1.1, look: 2 },
          ...[[404, 372, 120], [436, 384, 140], [492, 366, 130], [590, 380, 120]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: .9, y: 7 + (HOR - r) / F * z })),
        ],
      };
    },
    // from the edge of a flight deck: a carrier and her escorts under tall cloud, and a pair of jets going over
    sea() {
      big = 0;
      const edge = 13.4;
      return {
        eye: 16, height: (x, z) => (z < edge ? 10.6 : -5), sea: 0, light: [-.7, .5, -.1], ambient: [.58, .66, .78], sunlight: [.78, .7, .56], tint: [.97, .99, 1.02], grain: .5,
        sky: [[40, 98, 172], [116, 168, 214], [226, 232, 230]], haze: [178, 200, 218], sunhaze: [244, 236, 214], fog: 2400, far: 4600,
        sun: [452, 250, [255, 246, 218], .6, 0], chop: 1.25, bloom: .34,
        clouds: { scale: 1, seed: 91, from: .55, much: .7, toward: -1, lit: [254, 253, 250], dark: [150, 166, 190] },
        cumulus: { lit: [255, 252, 244], dark: [132, 152, 182] }, heaps: [[.012, .06, 70, .7, 6], [.03, .12, 140, .66, 21], [.09, .17, 240, .6, 37]],
        ground(x, z) { // the deck, its painted edge, and the gutter beyond
          if (z > edge - .55) return [58, 64, 72];
          if (z > edge - 1.15) return (x * 1.15 + z * .6 + 50) % 1 < .5 ? [226, 186, 52] : [34, 36, 40];
          const seam = (x + 30) % 2.4 < .05 || z % 2.4 < .05, pad = Math.hypot((x + 31.2) % 2.4 - 1.2, z % 2.4 - 1.2) < .09;
          return times([92, 98, 106], (.8 + .4 * fbm(x * .8, z * .8, 4)) * (seam ? .66 : pad ? .4 : 1));
        },
        water: (x, z) => mix([8, 40, 70], [26, 92, 122], fbm(x * .015, z * .03, 3)),
        foam: (x, z) => clamp((noise(x * .13, z * .34) * noise(x * .4 + 3, z * .9) - .5) * 5) * clamp(340 / z) + clamp(1 - Math.abs(x + 92 - (z - 470) * .1) / (8 + Math.max(0, 520 - z) * .05)) * (z < 540 && z > 250 ? .5 * noise(x * .2, z * .3) : 0),
        things: () => [
          { kind: 'carrier', x: at(560, 520), z: 520, h: 50, y: -5, flip: false }, { kind: 'destroyer', x: at(716, 380), z: 380, h: 30, y: -3 }, { kind: 'destroyer', x: at(394, 820), z: 820, h: 32, y: -3 }, { kind: 'destroyer', x: at(660, 1500), z: 1500, h: 36, y: -3 }, { kind: 'carrier', x: at(318, 1900), z: 1900, h: 56, y: -5 },
          { kind: 'destroyer', x: at(878, 640), z: 640, h: 31, y: -3 }, { kind: 'carrier', x: at(1262, 560), z: 560, h: 50, y: -5, flip: true }, { kind: 'destroyer', x: at(1420, 400), z: 400, h: 30, y: -3, flip: true }, { kind: 'destroyer', x: at(1120, 1000), z: 1000, h: 32, y: -3 }, { kind: 'jet', x: at(1330, 200), z: 200, h: 6.6, y: 36 }, ...[[930, 300, 120], [960, 312, 130], [1190, 410, 110], [1215, 396, 120]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: 1.1, y: 16 + (HOR - r) / F * z })),
          { kind: 'jet', x: at(640, 150), z: 150, h: 6.6, y: 32 }, { kind: 'jet', x: at(704, 190), z: 190, h: 6.6, y: 33 }, { kind: 'jet', x: at(530, 420), z: 420, h: 7, y: 49 },
          ...[[368, 420, 90], [402, 404, 110], [492, 430, 100], [596, 414, 120], [450, 380, 130]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: 1.1, y: 16 + (HOR - r) / F * z })),
        ],
        after(g) {
          for (const [x, y] of [[664, 382], [724, 394]]) { // the trails behind the jets
            g.strokeStyle = grad(g, x, y, 1024, y - 40, 'rgba(255,255,255,.7)', 'rgba(255,255,255,0)'); g.lineWidth = 2.4;
            g.beginPath(); g.moveTo(x, y); g.lineTo(1024, y - 40); g.stroke();
          }
        },
      };
    },
    // a Seabee job on a coral island: a graded road down to the landing, a hut going up, a crane and the dozer
    worksite() {
      const beach = x => 205 + (fbm(x * .012, 2, 3) - .5) * 60;
      const height = (x, z) => {
        const isle = peak(x, z, -250, 1700, 250, 380) * (.55 + .9 * fbm(x * .008, z * .008, 4)) + peak(x, z, 330, 2300, 190, 460) * .9 + (peak(x, z, -800, 1600, 230, 260) + peak(x, z, -1800, 2100, 250, 420)) * (.6 + .8 * fbm(x * .008, z * .008, 4));
        return z > 380 ? Math.max(-8, isle - 6) : Math.min((beach(x) - z) * .07, -5 * smooth(60, 190, z)) * smooth(60, 130, z) + (fbm(x * .05, z * .05, 3) - .5) * 1.6 * smooth(20, 50, z) + (z > beach(x) ? -3 : 0);
      };
      const road = z => 1.2 + Math.sin(z * .034) * 5.4 * smooth(10, 60, z);
      return {
        eye: 4.6, height, sea: -5.6, shadows: 6, drift: .25, blades: false, light: [-.7, .52, -.16], ambient: [.54, .6, .72], sunlight: [1, .86, .58], tint: [1.03, .99, .9],
        sky: [[38, 112, 204], [112, 178, 230], [234, 234, 212]], haze: [184, 208, 224], fog: 2000, far: 4200, rich: 1.14,
        clouds: { scale: 1, seed: 102, from: .6, much: .6, toward: 1.2, lit: [255, 252, 240], dark: [180, 188, 206] },
        cumulus: { lit: [255, 252, 240], dark: [152, 168, 196] }, heaps: [[.03, .07, 80, .64, 8], [.07, .12, 150, .6, 26], [.16, .17, 240, .5, 44]],
        water: (x, z) => mix(mix([150, 226, 206], [26, 158, 172], smooth(0, .25, clamp((z - beach(x)) / 260))), [12, 78, 136], smooth(.2, 1, clamp((z - beach(x)) / 420))),
        foam: (x, z) => clamp(1 - Math.abs(z - beach(x) + 2 - noise(x * .1, 2) * 9) / 5) * fbm(x * .3, z * .3, 3) * 1.6, stand: 1,
        ground(x, z, h) {
          if (z > 700) return times(mix([26, 72, 34], [100, 140, 54], fbm(x * .05, z * .05, 4)), .52 + .5 * noise(x * .09, z * .09) + .44 * noise(x * .42, z * .26));
          const off = Math.abs(x - road(z)), dirt = z < 130 ? mix(mix([222, 182, 126], [184, 134, 86], fbm(x * .1, z * .1, 4)), earth(x, z, [214, 174, 120], [170, 126, 82]), .6) : mix([222, 182, 126], [184, 134, 86], fbm(x * .1, z * .1, 4));
          bare = z < 130 ? 1 : 0;
          const turf = smooth(.5, .62, fbm(x * .07 + 6, z * .05, 4)) * smooth(5, 9, off) * .85;
          let c = mix(dirt, [122, 134, 62], turf); bare *= 1 - turf;
          if (off < 4.4) { c = mix(earth(x, z, [224, 194, 146], [188, 152, 106]), c, smooth(3.5, 4.4, off + (noise(x, z * .6) - .5) * .9)); const press = smooth(.5, .38, Math.abs(off - 1.5)); if (press) c = times(c, 1 - press * (.1 + .13 * (.5 - .5 * Math.sin(z * 7 + (x - road(z)) * 2)) * acrossView(z, .4)) * (.5 + .7 * noise(x * .7, z * .5))); } // crawler tracks
          return z > beach(x) - 26 ? mix(c, [248, 230, 190], smooth(beach(x) - 26, beach(x) - 12, z)) : c;
        },
        builds: [...[[-372, 92], [-214, 100], [-62, 92], [-330, 150], [-40, 150], [84, 176], [222, 190]].map(([p, z]) => ({ x: at(p, z), z, w: 11, d: 20, h: 5.2, roof: 'arch', color: [150, 160, 146], style: 'metal' })), { x: -17, z: 74, w: 11, d: 20, h: 5.2, roof: 'arch', color: [158, 168, 156], style: 'metal' }, { x: -19, z: 108, w: 11, d: 20, h: 5.2, roof: 'arch', color: [142, 152, 128], style: 'metal' }, { x: -21, z: 142, w: 11, d: 20, h: 5.2, roof: 'arch', color: [152, 160, 150], style: 'metal' },
          house(25, 104, 9, 8, 3.6, 2.2, 'gable', [196, 156, 104], [138, 122, 100], { style: 'planks' }), { x: 16.4, z: 56, w: 5, d: 2.2, h: 1, style: 'planks', color: [206, 164, 104], glass: false }, { x: 16, z: 56.4, w: 3.4, d: 1.6, h: 1.6, style: 'planks', color: [196, 152, 94], glass: false }],
        things: () => [
          ...[[-440, 46, 13, 1], [-204, 54, 13, 0], [-46, 48, 14, 2], [30, 60, 15, 1], [176, 72, 17, 0]].map(([p, z, h, look]) => ({ kind: 'palm', x: at(p, z), z, h, look })), { kind: 'tower', x: at(118, 118), z: 118, h: 20 }, { kind: 'truck', x: at(-296, 64), z: 64, h: 2.9 }, { kind: 'jeep', x: at(-124, 54), z: 54, h: 1.8 }, { kind: 'lst', x: at(-200, 300), z: 300, h: 22, y: -6.4 }, ...[[-214, 60, 0], [-198, 62, 1], [-64, 60, 2]].map(([p, z, look]) => ({ kind: 'soldier', x: at(p, z), z, h: 1.85, look })),
          { kind: 'dozer', x: at(414, 62), z: 62, h: 3.7 }, { kind: 'ribs', x: at(680, 84), z: 84, h: 6 }, { kind: 'crane', x: at(606, 112), z: 112, h: 17 }, { kind: 'truck', x: road(98), z: 98, h: 3, flip: true }, { kind: 'truck', x: road(140) + 1, z: 140, h: 3 }, { kind: 'jeep', x: at(660, 52), z: 52, h: 1.8, flip: true },
          ...[[-9.8, 50, 0], [-1, 66, 1], [10.4, 76, 2], [14, 78, 1], [6, 94, 2]].map(([x, z, look]) => ({ kind: 'soldier', x, z, h: 1.85, look })),
          { kind: 'lst', x: at(500, 236), z: 236, h: 22, y: -6.4 }, { kind: 'lst', x: at(640, 420), z: 420, h: 26, y: -6.4, flip: true }, { kind: 'destroyer', x: at(400, 900), z: 900, h: 27 }, { kind: 'carrier', x: at(706, 1500), z: 1500, h: 40, y: -9 },
          ...[[238, 31, 13, 1], [786, 30, 13.5, 0], [322, 52, 12, 2], [828, 44, 14, 1], [744, 70, 13, 2]].map(([p, z, h, look]) => ({ kind: 'palm', x: at(p, z), z, h, look })),
          scatter(103, 150, -210, 210, 120, 195, 'palm', 9, 14, (x, z) => Math.abs(x - road(z)) > 11 && z < beach(x) - 8 && Math.abs(x + 20) > 7), scatter(104, 120, -90, 90, 50, 180, 'bush', 1.1, 2.6, (x, z) => Math.abs(x - road(z)) > 7.5 && Math.abs(x + 19) > 7),
          ...[[-8.6, 38, 0], [-7.2, 38.6, 1], [-8, 37, 2]].map(([x, z, look]) => ({ kind: 'barrel', x, z, h: 1.1, look })), { kind: 'crate', x: 8.9, z: 38, h: 1.1 }, { kind: 'crate', x: 7, z: 39, h: 1 }, { kind: 'crate', x: 8.2, z: 38.6, h: .9, y: 1.05 },
          poles([[-9.6, 48], [-10.4, 76], [-11, 110], [-12, 150]], 8, [112, 88, 62]), strew(105, 420, 12, 60, 'grass', .25, .65, (x, z) => Math.abs(x - road(z)) > 4.8 && noise(x * .2, z * .2) > .42, [1, 2, 0]), strew(106, 46, 12, 46, 'rock', .14, .42, (x, z) => Math.abs(x - road(z)) > 4),
          { kind: 'colors', x: -9, z: 58, h: 10 }, ...[[440, 366, 150], [470, 376, 160], [560, 360, 150]].map(([p, r, z]) => ({ kind: 'gull', x: at(p, z), z, h: 1, y: 7 + (HOR - r) / F * z })),
        ],
      };
    },
    // Greenland by night: the northern lights over a glacier front, bergs on black water, a cutter standing by
    ice() {
      const shore = x => 33 + (fbm(x * .06, 1, 3) - .5) * 15 + x * .2 + 13 * smooth(16, 30, x);
      const bergs = [[-96, 430, 40, 52], [-58, 455, 20, 30], [74, 330, 27, 32], [104, 352, 15, 26], [200, 640, 66, 84], [-10, 900, 34, 60], [225, 520, 52, 54], [286, 400, 38, 46], [470, 540, 58, 70], [398, 372, 24, 34]];
      const height = (x, z) => {
        let h = z < 60 ? Math.min(1.7, (shore(x) - z) * .13) + (fbm(x * .14, z * .14, 3) - .5) * .7 * smooth(shore(x), shore(x) - 10, z) : -4;
        if (z > 60 && z < 250) { const f = fbm(x * .09, z * .09, 3); if (f > .635) h = .35 + (f - .635) * 3; } // pans of drifting ice
        for (const [bx, bz, high, wide] of bergs) {
          const d = Math.hypot(x - bx, (z - bz) * 1.3) / wide + (fbm(x * .05 + bx, z * .05, 4) - .5) * .8;
          if (d < 1) h = Math.max(h, high * Math.min(1, (1 - d) * 2.6) * (.4 + .7 * crest(x * .035 + bx, z * .035)) + (fbm(x * .2, z * .2, 3) - .5) * 5);
        }
        if (z > 1250) h = Math.max(h, smooth(1250, 1290, z + (noise(x * .02, 5) - .5) * 60) * (34 + 30 * fbm(x * .01, 7, 3)) - 4 + smooth(1400, 2500, z) * (crest(x * .0021 + 2, z * .0021) * 330 + crest(x * .006, z * .006) * 90) - 2);
        return h;
      };
      return {
        eye: 4.8, height, sea: 0, night: true, shadows: 4, light: [-.72, .44, -.1], ambient: [.24, .4, .56], sunlight: [.6, .74, .92], tint: [.5, .62, .82], grain: .35, flat: false, rich: 1.14, bloom: .46, punch: .35,
        aurora: [[.05, 3.1, [70, 255, 160], 1.15], [.13, 8.7, [84, 236, 200], .8], [.2, 15.3, [90, 190, 255], .6]],
        sky: [[4, 8, 26], [10, 28, 60], [34, 78, 104]], haze: [30, 66, 94], fog: 2100, far: 3000, mist: { much: .4, top: 16, low: 0, depth: 700 }, chop: .8, doorHeight: 1,
        ground(x, z, h, steep) {
          bare = 1;
          const layers = .88 + .2 * noise(h * .5 * clamp(260 / z) + x * .01, 3), blue = mix([196, 226, 246], [82, 160, 212], smooth(.3, .78, steep));
          return times(mix(blue, [244, 250, 255], fbm(x * .2, z * .2, 3) * .5), z > 60 ? layers : 1);
        },
        builds: [house(at(1190, 46), 46, 6.4, 4.4, 2.9, 2.4, 'gable', [150, 104, 70], [226, 236, 250], { style: 'planks', lit: 1, snowy: true })],
        water: (x, z) => mix([3, 14, 28], [8, 34, 52], fbm(x * .02, z * .04, 3)),
        things: () => [
          { kind: 'cutter', x: at(578, 175), z: 175, h: 21, y: -1.6, glow: true, flip: false },
          ...[[541, 14.5], [560, 9.6], [578, 9.6], [596, 7], [612, 16.5], [546, 5.4], [628, 5.4]].map(([p, y]) => lamp(at(p, 174), 174, y, [255, 190, 100], 3.6, { much: .5, shimmer: .3 })),
          // the landing: a post with a lantern, a sled, stores and the dory's rail
          ...[[-5.2, 27, 1], [6.4, 29, -1]].flatMap(([x, z, k]) => [bar([x, 0, z], [x, 3, z], .17, [96, 76, 60]), bar([x, 2.85, z], [x + k * 1.1, 2.9, z], .1, [96, 76, 60]), bar([x + k * 1.25, 2.3, z], [x + k * 1.25, 2.7, z], .24, [255, 224, 150], { glow: true }), lamp(x + k * 1.25, z, 2.5, [255, 176, 86], 3, { much: .5 })]),
          bar([at(1394, 47), 0, 47], [at(1394, 47), 9, 47], .16, [96, 84, 80], { w2: .08 }), ...[4, 6.6].map(y => bar([at(1394, 47) - 1.2, y, 47], [at(1394, 47) + 1.2, y, 47], .07, [96, 84, 80])), lamp(at(1394, 47), 47, 9, [255, 90, 70], 2, { much: .6 }), lamp(at(1166, 45.5), 45.5, 1.7, [255, 176, 86], 3, { much: .4 }),
          ...[[1312, 45, 2], [1338, 46, 0]].map(([p, z, look]) => ({ kind: 'barrel', x: at(p, z), z, h: 1.1, look, shade: 1.5 })), { kind: 'sled', x: at(1426, 44), z: 44, h: 1.1, shade: 1.5 }, { kind: 'soldier', x: at(1268, 43), z: 43, h: 1.85, look: 0, shade: 1.25 },
          { kind: 'sled', x: 1.6, z: 29, h: 1.1, shade: 1.5 }, ...[[7.6, 30, 2], [-7.4, 28.4, 2]].map(([x, z, look]) => ({ kind: 'barrel', x, z, h: 1.1, look, shade: 1.5 })), { kind: 'crate', x: -9, z: 29, h: 1.1, shade: 1.5 },
          { kind: 'soldier', x: -2.6, z: 31, h: 1.85, look: 1, shade: 1.25 }, { kind: 'soldier', x: 4.4, z: 30, h: 1.85, look: 2, shade: 1.25, flip: true },
          strew(91, 15, 11, 30, 'rock', .2, .5, (x, z) => shore(x) - z > 3, [3]),
        ],
      };
    },
  };

  return { render, openings: OPENINGS, kinds: Object.keys(VIEWS) };
}

const scenery = (() => {
  const threaded = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof URL !== 'undefined' && !!URL.createObjectURL;
  const kits = {}, kit = q => (kits[q] = kits[q] || sceneryKit(q)), { kinds, openings } = kit(.5);
  // At this size the door has about twice the dots it takes up on an ordinary screen; a very large one gets more.
  const sharp = Math.max(screen.width, screen.height) * (self.devicePixelRatio || 1) > 2600 ? 1.5 : 1;
  const named = ([door, back, window]) => ({ door, back, window });
  let last = null, worker = null;

  // Asks the background thread for the sharp pictures; whoever is waiting for them is told when they come.
  function refine(job) {
    if (worker) worker.terminate();
    worker = null;
    const arrived = pictures => { if (last !== job) return; job.pictures = named(pictures); job.done = true; job.waiting.splice(0).forEach(fn => fn(job.pictures)); };
    const copy = image => { const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }); c.getContext('2d').drawImage(image, 0, 0); return c; };
    // Where the thread cannot run, the middle size is made right here, once things have settled.
    const instead = () => setTimeout(() => { if (last === job && !job.done) arrived(kit(1).render(job.kind, job.side)); }, 400);
    try {
      const url = URL.createObjectURL(new Blob([`'use strict';${sceneryKit};const kit=sceneryKit(${sharp});onmessage=e=>{const out=kit.render(...e.data).map(c=>c.transferToImageBitmap());postMessage(out,out)}`], { type: 'text/javascript' }));
      const mine = worker = new Worker(url);
      const finish = () => { mine.terminate(); URL.revokeObjectURL(url); if (worker === mine) worker = null; };
      mine.onmessage = e => { finish(); arrived(e.data.map(copy)); };
      mine.onerror = e => { e.preventDefault(); finish(); instead(); };
      mine.postMessage([job.kind, job.side]);
    } catch { instead(); }
  }
  function job(kind, side) {
    if (!kinds.includes(kind)) kind = 'fields';
    if (!last || last.kind !== kind || last.side !== side) {
      last = { kind, side, pictures: named(kit(threaded ? .5 : 1).render(kind, side)), waiting: [], done: !threaded };
      if (threaded) refine(last);
    }
    return last;
  }
  return {
    horizon: 460, openings, kinds,
    // The land round one kind of room, as seen from the door, the window in the back wall and the one in the side wall.
    // side: which wall has the door, 1 the right and -1 the left.
    look: (kind, side) => job(kind, side).pictures,
    // Calls back with the sharp pictures once they have come, if they have not already.
    finer(kind, side, fn) { const j = job(kind, side); if (!j.done) j.waiting.push(fn); },
  };
})();
