'use strict';
// What is outside each room's windows and door, rendered in the browser to look like a view rather than a
// drawing: a sky with lit clouds, ground with height, sunlight and shadow on it, haze with distance, water
// that mirrors what is over it, and leaves, walls and roofs with their own texture. Nothing is downloaded.
const scenery = (() => {
  const W = 1024, H = 1024, HOR = 460, F = 900, TAU = Math.PI * 2;
  const X0 = 128, X1 = 896, Y0 = 130; // no door or window ever shows anything outside this part
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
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

  // ---------- the sky ----------
  function sky(v, x, y) {
    const up = (HOR - y) / F, t = Math.pow(clamp(up / .5), .65);
    let c = t < .35 ? mix(v.sky[2], v.sky[1], t / .35) : mix(v.sky[1], v.sky[0], (t - .35) / .65);
    if (v.night) {
      const star = lattice[((y & 255) << 8 | (x & 255)) ^ ((x >> 8) * 7919 + (y >> 8) * 3571) & 65535];
      if (star > .996 && up > .02) c = mix(c, [255, 255, 255], (star - .996) * 230);
      // the northern lights: two curtains, bright along the lower hem and streaked upward
      for (const [base, ripple, color, much] of [[.14, 3.1, [70, 255, 160], .85], [.24, 8.7, [80, 200, 255], .55]]) {
        const hem = base + (fbm(x / 330 + ripple, ripple, 2) - .5) * .2, above = up - hem;
        if (above > -.12) {
          const streak = .35 + .65 * noise(x / 9 + noise(x / 60, up * 4) * 3, ripple) * noise(x / 37, ripple + 4);
          c = mix(c, color, clamp(smooth(-.12, .05, above) * Math.exp(-Math.max(0, above) * 9) * streak * 1.5 * much));
        }
      }
    }
    if (v.sun) {
      const [sx, sy, color, glow, size] = v.sun, d = Math.hypot(x - sx, y - sy);
      c = mix(c, color, clamp(Math.exp(-d / 150) * glow));
      if (size) c = mix(c, v.disc || [255, 252, 230], smooth(size + 1.5, size - 1.5, d));
    }
    const cl = v.clouds;
    if (cl && up > -.004) {
      const k = 1 / (Math.max(up, 0) + .11), u = ((x - W / 2) / F) * k * cl.scale + cl.seed, w = k * cl.scale * 1.7;
      const thick = fbm(u, w, 5), cover = smooth(cl.from, cl.from + (cl.soft || .16), thick);
      if (cover > 0) {
        const sunward = fbm(u + cl.toward * .12, w - .2, 5), light = clamp(.55 + (thick - sunward) * 3.4 - smooth(cl.from + .12, cl.from + .4, thick) * .35);
        c = mix(c, mix(cl.dark, cl.lit, light), cover * smooth(-.004, .06, up) * (cl.much || .96));
      }
    }
    return c;
  }

  // ---------- the ground and what is built on it ----------
  let under = null; // the building the last height came from
  function surface(v, x, z) {
    under = null;
    let h = v.height(x, z);
    if (v.sea !== undefined && h < v.sea) h = v.sea;
    for (const s of v.builds) {
      const dx = x - s.x, dz = z - s.z;
      if (dz < 0 || dz > s.d || dx < -s.w / 2 || dx > s.w / 2) continue;
      let top = s.base + s.h;
      if (s.roof === 'gable') top += s.rise * (1 - Math.abs(dx) / (s.w / 2));
      else if (s.roof === 'ridge') top += s.rise * (1 - Math.abs(dz - s.d / 2) / (s.d / 2));
      else if (s.roof === 'arch') top = s.base + s.h * Math.sqrt(Math.max(0, 1 - (2 * dx / s.w) ** 2));
      else if (s.roof === 'spire') top += s.rise * Math.max(0, 1 - Math.max(Math.abs(dx) / (s.w / 2), Math.abs(dz - s.d / 2) / (s.d / 2)));
      if (top > h) { h = top; under = s; }
    }
    return h;
  }

  // The face of a building at u along it and v up it. near: 0 far off to 1 close by, where fine lines show.
  function facing(v, s, u, up, side, near) {
    const wide = side ? s.d : s.w;
    let c;
    if (s.style === 'brick') {
      const row = Math.floor(up / .3), along = u / .62 + (row % 2) * .5;
      c = times(s.color, .82 + .34 * noise(Math.floor(along) * 3.7, row * 5.1));
      if (near > .2 && (up / .3 - row < .16 || along - Math.floor(along) < .08)) c = mix(c, [176, 164, 150], .55 * near);
    } else if (s.style === 'stone') {
      const row = Math.floor(up / .45 + noise(u * .8, 3) * .6), along = u / .9 + noise(row * 7.3, 1) * 3;
      c = times(s.color, .9 + .17 * noise(Math.floor(along) * 5.3, row * 3.9) + .18 * (fbm(u * .7, up * .7, 3) - .5));
      if (near > .2 && along - Math.floor(along) < .07) c = times(c, 1 - .2 * near);
    } else if (s.style === 'metal') {
      c = times(s.color, .84 + .22 * Math.sin(u * 9) * near + .14 * noise(u * .7, up * .9));
      if (noise(u * 1.4 + 40, up * .35) > .7) c = mix(c, [138, 92, 60], .45);
    } else if (s.style === 'canvas') {
      c = times(s.color, .86 + .28 * fbm(u * 1.3, up * 1.3, 3));
      const flap = Math.abs(u - wide / 2) < (1 - up / (s.h + s.rise)) * wide * .2;
      if (!side && flap) c = s.lit ? mix([255, 178, 82], [120, 62, 26], clamp(up / s.h + noise(u * 4, up * 4) * .4)) : times(s.color, .3);
      return c;
    } else {
      c = times(s.color, .86 + .22 * fbm(u * .55, up * .55, 4));
      c = mix(c, [110, 92, 70], clamp((1.1 - up) * .5) * fbm(u * 2, up * 2, 3));
    }
    // windows and a door
    if (s.glass !== false && s.style !== 'metal' && up > .2 && up < s.h - .35) {
      const cols = Math.max(1, Math.round(wide / 2.6)), cw = wide / cols, col = Math.floor(u / cw), row = Math.floor(up / 2.9);
      const fx = u / cw - col, fy = up / 2.9 - row;
      if (!side && s.door && row === 0 && col === Math.floor(cols / 2) && Math.abs(fx - .5) < .2 && fy < .8) return times([92, 62, 40], .7 + .4 * noise(u * 14, up));
      if (Math.abs(fx - .5) < .23 && fy > .3 && fy < .82) {
        const chance = noise(col * 7.7 + s.x, row * 3.3 + s.z);
        let pane = mix([28, 36, 46], v.sky[1], clamp((fy - .45) * .9 + noise(u * 2.3, up * 2.3) * .3));
        if (chance < (s.lit || 0)) pane = mix([255, 196, 104], [190, 120, 50], noise(u * 5, up * 5));
        if (near > .15 && (Math.abs(fx - .5) < .022 || Math.abs(fy - .56) < .025 || Math.abs(fx - .5) > .19 || fy < .345 || fy > .775)) pane = [206, 198, 178];
        return pane;
      }
      if (Math.abs(fx - .5) < .28 && fy > .24 && fy <= .3) c = times([205, 195, 172], .9); // sill
      if (s.shutters && Math.abs(fx - .5) >= .23 && Math.abs(fx - .5) < .35 && fy > .3 && fy < .82) c = times(s.shutters, (up * 11) % 1 < .3 ? .68 : 1);
    }
    return c;
  }
  function roofing(s, u, up, near) {
    const c = times(s.roofColor, .76 + .4 * noise(Math.floor(u / .34) * 3.1, Math.floor(up / .28) * 5.7) * near + .2 * (1 - near) + .14 * fbm(u * .4, up * .4, 3));
    return near > .2 && (up / .28) % 1 < .22 ? times(c, .72) : c;
  }

  function render(kind) {
    const v = VIEWS[kind](), pic = canvas(W, H), g = pic.getContext('2d'), image = g.createImageData(W, H), px = image.data;
    const far = new Float32Array(W * H).fill(Infinity), wet = new Uint8Array(W * H);
    v.builds = v.builds || [];
    for (const s of v.builds) s.base = s.base ?? v.height(s.x, s.z + s.d / 2);
    const [lx, ly, lz] = v.light, len = Math.hypot(lx, ly, lz), L = [lx / len, ly / len, lz / len];
    const put = (i, c) => { px[i * 4] = c[0]; px[i * 4 + 1] = c[1]; px[i * 4 + 2] = c[2]; px[i * 4 + 3] = 255; };
    const lit = (c, diffuse) => [c[0] * (v.ambient[0] + v.sunlight[0] * diffuse), c[1] * (v.ambient[1] + v.sunlight[1] * diffuse), c[2] * (v.ambient[2] + v.sunlight[2] * diffuse)];
    const hazy = (c, z) => mix(c, v.haze, clamp(1 - Math.exp(-Math.max(0, z - 30) / v.fog)));

    // the land, a column at a time from the near ground out to the horizon
    for (let x = X0; x < X1; x++) {
      const kx = (x - W / 2) / F;
      let low = H, z = v.near || 12, before = z, inside = null, face = false, last = null;
      while (z < (v.far || 5000) && low > 0) {
        const step = Math.max(.22, z * .0065), wx = kx * z, h = surface(v, wx, z), s = under;
        if (s !== inside) { inside = s; if (s) face = z - s.z <= step * 1.7; }
        const top = Math.max(0, Math.ceil(HOR + ((v.eye - h) * F) / z));
        if (top < low) {
          if (s) {
            const near = clamp(1.6 - z / 110), side = !face, dx = wx - s.x;
            last = null;
            for (let y = top; y < low; y++) {
              const up = v.eye - ((y + .5 - HOR) * z) / F - s.base;
              const roof = s.roof !== 'arch' && up > s.h + .03 && !(s.roof === 'gable' && face) && s.roofColor;
              let c, n;
              if (s.roof === 'arch' && !face) { const a = clamp(dx / (s.w / 2), -1, 1); n = [a, Math.sqrt(1 - a * a), -.15]; c = facing(v, s, z - s.z, up, true, near); }
              else if (roof) { c = roofing(s, s.roof === 'ridge' ? wx : z, up, near); n = s.roof === 'gable' ? [Math.sign(dx) * .6, .8, 0] : [0, .72, -.7]; }
              else { c = facing(v, s, side ? z - s.z : dx + s.w / 2, up, side, near); n = side ? [kx > 0 ? -1 : 1, 0, 0] : [0, 0, -1]; }
              c = lit(c, Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]));
              if (!roof && s.roofColor && up > s.h - .45 && up <= s.h + .03) c = times(c, .6); // under the eaves
              if (up < .5) c = times(c, .62 + up * .76); // shade where it meets the ground
              put(y * W + x, hazy(c, z)); far[y * W + x] = z;
            }
          } else if (v.sea !== undefined && h <= v.sea + 1e-4) {
            last = null;
            for (let y = top; y < low; y++) { wet[y * W + x] = 1; far[y * W + x] = z; }
          } else {
            const e = Math.max(.4, z * .004), hx = v.height(wx + e, z), hz = v.height(wx, z + e);
            const nx = -(hx - h) / e, nz = -(hz - h) / e, nl = Math.hypot(nx, 1, nz);
            let diffuse = Math.max(0, (nx * L[0] + L[1] + nz * L[2]) / nl);
            if (v.shadows) for (let i = 1; i < 9; i++) { // is the sun hidden behind higher ground?
              const d = i * i * v.shadows;
              if (v.height(wx + L[0] * d, z + L[2] * d) > h + L[1] * d + .6) { diffuse *= .2; break; }
            }
            const steep = 1 - 1 / nl;
            const from = last || { diffuse, steep, h };
            for (let y = top; y < low; y++) {
              const t = (low - y) / (low - top), zp = before + (z - before) * t, xp = kx * zp;
              let c = v.ground(xp, zp, from.h + (h - from.h) * t, from.steep + (steep - from.steep) * t);
              const fine = clamp(45 / zp);
              c = times(c, 1 + (noise(xp * 7, zp * 7) - .5) * .5 * fine + (noise(xp * 1.7, zp * 1.7) - .5) * .25 * clamp(140 / zp));
              put(y * W + x, hazy(lit(c, from.diffuse + (diffuse - from.diffuse) * t), zp)); far[y * W + x] = zp;
              if (v.shine && v.shine(xp, zp) > 0) wet[y * W + x] = 2;
            }
            last = { diffuse, steep, h };
          }
          low = top;
        } else last = null;
        before = z; z += step;
      }
    }

    // the sky wherever nothing stands
    for (let y = Y0; y < H; y++) for (let x = X0; x < X1; x++) if (far[y * W + x] === Infinity) put(y * W + x, sky(v, x, y));

    // water, and wet paving, mirror what is above them, broken up by the ripples
    for (let y = HOR + 1; y < H; y++) for (let x = X0; x < X1; x++) {
      const i = y * W + x, kind_ = wet[i];
      if (!kind_) continue;
      const z = Math.min(far[i], 4000), xp = ((x - W / 2) / F) * z, fine = clamp(90 / z, .08, 1);
      const rip = (noise(xp * .5, z * 1.5) - .5) + (noise(xp * 2.1, z * 4.5) - .5) * .5, swell = noise(xp * .09, z * .22) - .5;
      const rx = clamp(Math.round(x + rip * 16 * fine), X0, X1 - 1), ry = clamp(Math.round(2 * HOR - y + (rip * 60 + swell * 40) * fine - (kind_ === 2 ? 14 : 0)), Y0, HOR);
      const r = (ry * W + rx) * 4, seen = [px[r], px[r + 1], px[r + 2]];
      if (kind_ === 2) { put(i, mix([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], seen, .42)); continue; }
      const deep = v.water(xp, z), glance = clamp(.92 - (y - HOR) / 520, .18, .92);
      let c = mix(deep, seen, glance);
      c = times(c, 1 + rip * .42 * clamp(160 / z) + swell * .2);
      if (v.sun) {
        const path = Math.abs(x - v.sun[0]) / (26 + (y - HOR) * .5);
        if (path < 1 && noise(xp * 3.3, z * 2.6) > .62 + path * .25) c = mix(c, v.sun[2], (1 - path) * .85);
      }
      if (v.foam) c = mix(c, [240, 248, 250], v.foam(xp, z));
      put(i, hazy(c, z));
    }

    // the unseen margins just carry the edge outward
    for (let y = Y0; y < H; y++) {
      for (let x = 0; x < X0; x++) px.copyWithin((y * W + x) * 4, (y * W + X0) * 4, (y * W + X0 + 1) * 4);
      for (let x = X1; x < W; x++) px.copyWithin((y * W + x) * 4, (y * W + X1 - 1) * 4, (y * W + X1) * 4);
    }
    for (let y = 0; y < Y0; y++) px.copyWithin(y * W * 4, Y0 * W * 4, (Y0 + 1) * W * 4);

    // things standing in the view, the farthest first
    const things = v.things ? v.things() : [];
    for (const t of things) {
      t.z = Math.max(t.z, 6);
      t.base = t.y !== undefined ? t.y : Math.max(v.height(t.x, t.z), v.sea ?? -Infinity);
    }
    for (const t of things.sort((a, b) => b.z - a.z)) {
      const levels = sprite(t.kind, t.look || 0), full = levels[0], tall = (t.h * F) / t.z;
      if (tall < 1.5) continue;
      const wide = (tall * full.width) / full.height, x0 = W / 2 + (t.x * F) / t.z - wide / 2, y0 = HOR + ((v.eye - t.base) * F) / t.z - tall * (t.sit ?? 1);
      let n = 0;
      while (n + 1 < levels.length && levels[n + 1].height >= tall) n++;
      const src = levels[n];
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y0 + tall); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x0 + wide); x++) {
        const i = y * W + x;
        if (far[i] < t.z - .5) continue;
        const u = Math.floor(((t.flip ? x0 + wide - x : x - x0) / wide) * src.width), w = Math.floor(((y - y0) / tall) * src.height);
        if (u < 0 || w < 0 || u >= src.width || w >= src.height) continue;
        const k = (w * src.width + u) * 4, a = src.data[k + 3] / 255;
        if (a < .02) continue;
        let c = [src.data[k], src.data[k + 1], src.data[k + 2]];
        if (!t.glow) c = hazy([c[0] * v.tint[0], c[1] * v.tint[1], c[2] * v.tint[2]], t.z);
        put(i, mix([px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], c, a));
      }
    }

    // a little grain, as any photograph has
    const speck = seeded(5);
    for (let i = 0; i < px.length; i += 4) { const d = (speck() - .5) * 9; px[i] += d; px[i + 1] += d; px[i + 2] += d; }
    g.putImageData(image, 0, 0);
    if (v.after) v.after(g, seeded(77));
    return pic;
  }

  // ---------- trees, aircraft, ships and the rest ----------
  const sprites = new Map();
  // Leaves, needles and the like: many small strokes, lighter toward the sun.
  function foliage(g, rand, cx, cy, rx, ry, n, size, dark, light) {
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, d = Math.sqrt(rand()), x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
      const sun = clamp(.5 - (x - cx) / rx * .3 - (y - cy) / ry * .45 + (rand() - .5) * .7);
      g.fillStyle = `rgb(${mix(dark, light, sun).map(Math.round)})`;
      g.beginPath(); g.ellipse(x, y, size * (.6 + rand()), size * (.3 + rand() * .4), rand() * TAU, 0, TAU); g.fill();
    }
  }
  function bark(g, rand, x0, y0, x1, y1, w0, w1, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(x0 - w0 / 2, y0); g.lineTo(x1 - w1 / 2, y1); g.lineTo(x1 + w1 / 2, y1); g.lineTo(x0 + w0 / 2, y0); g.fill();
    for (let i = 0; i < 140; i++) {
      const t = rand(), k = rand() - .5, x = x0 + (x1 - x0) * t + k * (w0 + (w1 - w0) * t), y = y0 + (y1 - y0) * t;
      g.strokeStyle = k < -.1 ? 'rgba(255,225,180,.22)' : 'rgba(10,5,2,.42)'; g.lineWidth = .8 + rand() * 1.8;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x1 - x0) * .06, y - 4 - rand() * 14); g.stroke();
    }
  }
  const box = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  const shape = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
  const disc = (g, x, y, rx, ry, fill) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  const grad = (g, x0, y0, x1, y1, ...stops) => { const f = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s)); return f; };
  const stroke = (g, pts, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };

  const DRAW = {
    tree: [256, 320, (g, rand) => {
      bark(g, rand, 128, 320, 126, 170, 26, 14, '#43301f');
      for (const [x, y] of [[70, 140], [190, 150], [128, 90]]) stroke(g, [[126, 210], [x, y]], '#3a2a1a', 7);
      for (let i = 0; i < 46; i++) {
        const a = rand() * TAU, d = Math.sqrt(rand()), x = 128 + Math.cos(a) * d * 92, y = 130 + Math.sin(a) * d * 92;
        const high = clamp((200 - y) / 150 - (x - 128) / 500);
        foliage(g, rand, x, y, 30, 25, 130, 4.2, mix([20, 36, 14], [34, 56, 20], high), mix([62, 94, 34], [156, 176, 76], high));
      }
    }],
    pine: [192, 384, (g, rand) => {
      bark(g, rand, 96, 384, 96, 40, 17, 3, '#3a2a1c');
      for (let y = 40; y < 352; y += 11) {
        const reach = 7 + (y - 30) * .25 * (.8 + rand() * .4);
        for (const k of [-1, 1]) for (let i = 0; i < reach * 1.5; i++) {
          const t = rand(), x = 96 + k * t * reach, yy = y + t * t * 20 + (rand() - .5) * 13;
          stroke(g, [[x, yy], [x + k * (3 + rand() * 6), yy + 2 + rand() * 7]], `rgb(${mix([14, 32, 22], [66, 100, 62], clamp((k < 0 ? .7 : .25) * rand() + t * .3))})`, 1.6 + rand() * 1.6);
        }
      }
    }],
    snowpine: [192, 384, (g, rand) => {
      DRAW.pine[2](g, rand);
      for (let y = 40; y < 352; y += 22) {
        const reach = 7 + (y - 30) * .24;
        for (let i = 0; i < reach * 1.7; i++) {
          const x = 96 + (rand() - .5) * 1.9 * reach, yy = y + ((x - 96) / reach) ** 2 * 15 + rand() * 5;
          disc(g, x, yy, 2.5 + rand() * 5, 1.5 + rand() * 2.4, `rgba(${x < 96 ? '246,250,255' : '196,212,236'},.93)`);
        }
      }
    }],
    cypress: [96, 384, (g, rand) => {
      bark(g, rand, 48, 384, 48, 340, 10, 9, '#43301f');
      for (let y = 30; y < 355; y += 9) foliage(g, rand, 48, y, 6 + Math.sin(Math.min(1, (y - 20) / 270) * Math.PI * .72) * 27, 17, 80, 2.8, [16, 34, 20], [78, 104, 46]);
    }],
    palm: [384, 384, (g, rand) => {
      let px = 170, py = 384;
      for (let i = 1; i <= 26; i++) {
        const t = i / 26, x = 170 + t * t * 52, y = 384 - t * 262, w = 19 - t * 9;
        stroke(g, [[px, py], [x, y]], i % 2 ? '#6a5034' : '#80633f', w); stroke(g, [[x - w / 2, y], [x + w / 2, y + 2]], 'rgba(30,18,8,.6)', 2);
        px = x; py = y;
      }
      for (let n = 0; n < 11; n++) {
        const a = -Math.PI * (n / 10) * 1.2 + .3, reach = 110 + rand() * 50, pts = [];
        for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push([px + Math.cos(a) * reach * t, py + Math.sin(a) * reach * t * .75 + t * t * 80]); }
        const shade = n % 3;
        for (let i = 1; i < 16; i++) for (const k of [-1, 1]) {
          const [x, y] = pts[i], long = 34 * (1 - (i / 16) ** 2) + 6;
          stroke(g, [[x, y], [x + Math.cos(a) * long * .7 + k * Math.sin(a) * long * .35, y + long * .55 + k * 6 + rand() * 6]], ['#1f4a22', '#336a2a', '#5a8a32'][shade], 2.4);
        }
        stroke(g, pts, '#8a9a46', 2.5);
      }
      for (const [x, y] of [[-9, 6], [7, 9], [1, 17]]) disc(g, px + x, py + y, 8, 9, '#5a3a18');
    }],
    trunk: [256, 512, (g, rand) => {
      stroke(g, [[124, 170], [176, 112], [198, 52]], '#3c332a', 9); stroke(g, [[120, 262], [76, 206], [58, 160]], '#3c332a', 7);
      shape(g, [[96, 512], [110, 478], [112, 0], [142, 0], [148, 478], [166, 512]], grad(g, 96, 0, 166, 0, '#8a7a62', '#5a4d3c', '#1e1912'));
      for (let i = 0; i < 520; i++) {
        const x = 112 + rand() * 32, y = rand() * 512;
        stroke(g, [[x, y], [x + (rand() - .5) * 3, y + 8 + rand() * 26]], rand() < .35 ? 'rgba(196,178,146,.28)' : 'rgba(18,12,6,.38)', 1 + rand() * 1.6);
      }
      for (let i = 0; i < 60; i++) disc(g, 112 + rand() * 12, 250 + rand() * 250, 1 + rand() * 4, 1 + rand() * 5, 'rgba(96,128,52,.4)');
      for (const [x, y] of [[62, 66], [196, 58], [128, 40], [56, 150], [204, 120]]) for (let i = 0; i < 4; i++) foliage(g, rand, x + (rand() - .5) * 50, y + (rand() - .5) * 40, 28, 24, 90, 4.4, [24, 40, 18], [124, 146, 76]);
    }],
    bush: [192, 128, (g, rand) => { for (let i = 0; i < 9; i++) foliage(g, rand, 40 + rand() * 112, 70 + rand() * 30, 38, 30, 150, 3.6, [22, 36, 14], [128, 146, 66]); }],
    tuft: [128, 128, (g, rand) => {
      for (let i = 0; i < 90; i++) { const x = 64 + (rand() - .5) * 70; stroke(g, [[x, 128], [x + (rand() - .5) * 26, 90 - rand() * 20], [x + (rand() - .5) * 52, 56 + rand() * 40]], `rgb(${mix([46, 66, 22], [156, 168, 78], rand())})`, 1.8); }
    }],
    poppies: [128, 128, (g, rand) => {
      DRAW.tuft[2](g, rand);
      for (let i = 0; i < 7; i++) { const x = 20 + rand() * 88, y = 34 + rand() * 46; stroke(g, [[x, 122], [x, y]], '#4a6026', 2); disc(g, x, y, 10, 7, '#a81e16'); disc(g, x - 3, y - 2, 6, 4, '#d8452c'); disc(g, x, y, 3, 2, '#1c0c08'); }
    }],
    // a single-engined fighter with a red tail, standing on its wheels
    fighter: [512, 192, g => {
      disc(g, 256, 178, 215, 9, 'rgba(20,16,8,.45)');
      const skin = grad(g, 0, 56, 0, 130, '#f4f7fa', '#aab3bc', '#5c656e');
      shape(g, [[58, 96], [92, 78], [180, 72], [250, 66], [300, 70], [430, 84], [486, 90], [486, 100], [420, 112], [250, 124], [130, 122], [66, 112]], skin);
      shape(g, [[428, 84], [462, 22], [488, 22], [490, 92]], grad(g, 430, 20, 490, 90, '#e0443a', '#8e1a14'));
      shape(g, [[420, 96], [500, 90], [500, 100], [430, 104]], '#b0261e');
      shape(g, [[58, 96], [92, 78], [96, 120], [66, 112]], '#b9281e');
      shape(g, [[210, 72], [244, 48], [290, 52], [318, 72]], grad(g, 215, 48, 310, 72, '#cfe6f6', '#33485a', '#7d93a6'));
      stroke(g, [[262, 50], [258, 72]], '#54606a', 3);
      shape(g, [[220, 116], [300, 114], [322, 128], [292, 134]], '#58606a'); // belly scoop
      shape(g, [[178, 98], [292, 96], [214, 146], [166, 144]], grad(g, 180, 96, 200, 146, '#d2d8de', '#5e6771'));
      stroke(g, [[178, 98], [166, 144]], '#eef2f6', 3); shape(g, [[214, 146], [166, 144], [168, 136], [222, 138]], '#c0342a');
      disc(g, 52, 100, 7, 66, 'rgba(60,64,70,.28)'); shape(g, [[36, 100], [58, 84], [62, 116]], '#b9281e');
      for (const x of [178, 250]) { stroke(g, [[x, 122], [x - 8, 160]], '#3a3f44', 6); disc(g, x - 8, 162, 15, 15, '#141414'); disc(g, x - 8, 162, 6, 6, '#8a9096'); }
      stroke(g, [[440, 108], [446, 160]], '#3a3f44', 4); disc(g, 446, 164, 8, 8, '#141414');
      disc(g, 372, 97, 15, 15, '#1d2f6a'); shape(g, [[372, 84], [376, 94], [386, 94], [378, 100], [381, 110], [372, 104], [363, 110], [366, 100], [358, 94], [368, 94]], '#f2f4f6');
      stroke(g, [[100, 84], [300, 74], [440, 88]], 'rgba(255,255,255,.55)', 2);
    }],
    jet: [512, 192, g => {
      const skin = grad(g, 0, 60, 0, 130, '#c3cbd4', '#76808c', '#414a56');
      shape(g, [[20, 108], [110, 92], [200, 76], [330, 80], [470, 92], [480, 112], [330, 124], [150, 120]], skin);
      shape(g, [[370, 84], [440, 24], [466, 24], [454, 92]], '#4a525e'); shape(g, [[438, 34], [466, 34], [462, 48], [428, 48]], '#14161a');
      shape(g, [[210, 100], [360, 98], [430, 136], [380, 140]], grad(g, 0, 98, 0, 140, '#8d97a3', '#4a535f'));
      shape(g, [[130, 88], [176, 62], [232, 76]], grad(g, 140, 62, 220, 80, '#bfe0f4', '#2a3c4e'));
      disc(g, 478, 102, 9, 13, '#1a1c20'); disc(g, 492, 102, 13, 7, 'rgba(255,170,90,.8)');
      stroke(g, [[40, 106], [200, 82], [440, 94]], 'rgba(255,255,255,.4)', 2);
    }],
    carrier: [768, 192, (g, rand) => {
      shape(g, [[20, 120], [748, 116], [700, 172], [80, 176]], grad(g, 0, 116, 0, 176, '#7d8894', '#48525e'));
      box(g, 14, 110, 740, 12, '#59636f');
      box(g, 440, 60, 110, 52, '#76818d'); box(g, 462, 36, 62, 26, '#6a7480'); stroke(g, [[492, 36], [492, 4]], '#56606c', 4); stroke(g, [[466, 18], [520, 18]], '#56606c', 3);
      for (let x = 450; x < 545; x += 12) box(g, x, 70, 6, 6, '#2a323c');
      for (let x = 90; x < 700; x += 46) if (x < 410 || x > 570) { shape(g, [[x, 108], [x + 30, 104], [x + 36, 110]], '#3c4550'); shape(g, [[x + 24, 105], [x + 30, 94], [x + 33, 108]], '#3c4550'); }
      for (let i = 0; i < 160; i++) box(g, 80 + rand() * 620, 124 + rand() * 44, 2 + rand() * 9, 2, 'rgba(20,26,34,.4)');
      stroke(g, [[30, 178], [200, 174], [520, 180], [740, 172]], 'rgba(236,244,250,.75)', 6);
    }],
    cutter: [512, 256, g => {
      shape(g, [[30, 168], [486, 160], [440, 226], [90, 228]], grad(g, 0, 160, 0, 228, '#54606c', '#1a2028'));
      box(g, 170, 118, 170, 48, '#8c98a4'); box(g, 200, 88, 90, 34, '#76828e');
      for (const x of [186, 372]) { stroke(g, [[x, 164], [x, 24]], '#2a323c', 6); stroke(g, [[x - 34, 58], [x + 34, 58]], '#2a323c', 3); stroke(g, [[x, 24], [30 + x / 2, 165]], 'rgba(30,38,48,.7)', 2); }
      for (let x = 100; x < 430; x += 30) { disc(g, x, 190, 9, 9, 'rgba(255,200,110,.25)'); disc(g, x, 190, 4, 4, '#ffd680'); }
      for (let x = 208; x < 285; x += 18) box(g, x, 96, 9, 10, '#ffdc90');
      disc(g, 372, 22, 12, 12, 'rgba(255,220,150,.35)'); disc(g, 372, 22, 4, 4, '#ffe9b0');
      stroke(g, [[60, 232], [250, 228], [470, 232]], 'rgba(220,236,250,.55)', 5);
    }],
    truck: [384, 224, (g, rand) => {
      disc(g, 196, 206, 170, 10, 'rgba(10,8,4,.5)');
      shape(g, [[168, 74], [352, 66], [362, 158], [164, 160]], grad(g, 0, 66, 0, 160, '#7a7a52', '#3c3c26'));
      for (let x = 184; x < 360; x += 34) stroke(g, [[x, 72], [x + 3, 154]], 'rgba(20,18,8,.45)', 3);
      shape(g, [[40, 160], [42, 116], [86, 106], [104, 66], [162, 68], [166, 160]], grad(g, 0, 66, 0, 160, '#6a6c3e', '#34361e'));
      shape(g, [[108, 76], [156, 76], [156, 108], [94, 108]], grad(g, 100, 76, 160, 108, '#b8cdd8', '#27333c'));
      for (let i = 0; i < 260; i++) box(g, 44 + rand() * 312, 122 + rand() * 40, 2 + rand() * 5, 2, `rgba(130,100,66,${rand() * .5})`);
      for (const x of [88, 258, 322]) { disc(g, x, 170, 34, 34, '#111'); disc(g, x, 170, 15, 15, '#4a4a30'); disc(g, x, 170, 5, 5, '#1a1a10'); }
    }],
    dozer: [384, 256, (g, rand) => {
      disc(g, 190, 232, 170, 12, 'rgba(60,40,10,.45)');
      shape(g, [[70, 188], [96, 160], [292, 160], [322, 192], [296, 228], [92, 228]], '#22211e');
      for (let x = 92; x < 300; x += 17) box(g, x, 220, 9, 12, '#4a4840');
      for (const x of [112, 196, 280]) { disc(g, x, 194, 25, 25, '#3c3a34'); disc(g, x, 194, 9, 9, '#8a8678'); }
      shape(g, [[92, 158], [100, 108], [230, 104], [236, 158]], grad(g, 0, 104, 0, 160, '#f0c038', '#8a6410'));
      shape(g, [[232, 158], [236, 62], [306, 64], [306, 158]], grad(g, 232, 62, 310, 160, '#dcae2c', '#7a580e'));
      box(g, 244, 74, 50, 46, '#26323a'); stroke(g, [[248, 80], [276, 114]], 'rgba(200,230,245,.35)', 7);
      stroke(g, [[130, 106], [130, 52]], '#2c2a24', 11);
      shape(g, [[36, 140], [58, 134], [74, 222], [30, 232]], grad(g, 30, 0, 76, 0, '#c9962a', '#6a4a0e'));
      stroke(g, [[58, 188], [110, 180]], '#3a382e', 11);
      for (let i = 0; i < 300; i++) box(g, 40 + rand() * 270, 140 + rand() * 80, 2 + rand() * 6, 2, `rgba(120,80,40,${rand() * .55})`);
    }],
    // the steel ribs of a hut going up
    ribs: [384, 224, g => {
      for (let i = 0; i < 6; i++) {
        const x = 70 + i * 34, y = 214 - i * 7, r = 150 - i * 9;
        g.strokeStyle = i % 2 ? '#8a5a3a' : '#6a4630'; g.lineWidth = 7 - i * .6;
        g.beginPath(); g.ellipse(x + 40, y, r * .46, r, 0, Math.PI, TAU); g.stroke();
      }
      for (const [a, b] of [[30, 214], [110, 64], [178, 64]]) stroke(g, [[a, b], [a + 180, b - 36]], '#7a5034', 4);
    }],
    // a barrage balloon: fat silver body, three fins at the tail, cables under it
    balloon: [256, 192, g => {
      const skin = grad(g, 60, 28, 150, 140, '#c2c7cf', '#767d88', '#3e434d');
      for (const x of [62, 112, 164]) stroke(g, [[x, 112], [122, 190]], '#3a3e46', 1.5);
      shape(g, [[168, 62], [232, 14], [248, 30], [214, 84]], '#666d78');
      shape(g, [[168, 100], [232, 148], [248, 132], [214, 78]], '#454a54');
      disc(g, 112, 80, 96, 47, skin);
      shape(g, [[170, 78], [240, 72], [246, 92], [180, 94]], '#5a606b');
      stroke(g, [[24, 76], [112, 62], [200, 74]], 'rgba(255,255,255,.35)', 2);
    }],
    smoke: [192, 256, (g, rand) => {
      for (let i = 0; i < 46; i++) {
        const t = i / 46, x = 56 + t * 90 + (rand() - .5) * 40 * t, y = 240 - t * 210 + (rand() - .5) * 18, r = 9 + t * 34;
        const f = g.createRadialGradient(x, y, 0, x, y, r);
        f.addColorStop(0, `rgba(158,158,162,${.3 * (1 - t * .7)})`); f.addColorStop(1, 'rgba(158,158,162,0)');
        g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }],
  };
  // A sprite and ever smaller copies of it, so that a far-off one stays clean.
  function sprite(kind, look) {
    const key = kind + look;
    if (!sprites.has(key)) {
      const [w, h, draw] = DRAW[kind], levels = [];
      let c = canvas(w, h);
      draw(c.getContext('2d'), seeded(1009 + look * 331));
      for (;;) {
        levels.push(c.getContext('2d').getImageData(0, 0, c.width, c.height));
        if (c.height < 12 || c.width < 6) break;
        const half = canvas(c.width >> 1, c.height >> 1);
        half.getContext('2d').drawImage(c, 0, 0, half.width, half.height);
        c = half;
      }
      sprites.set(key, levels);
    }
    return sprites.get(key);
  }

  // Many of one kind of thing, scattered over a patch of ground.
  function scatter(seed, n, x0, x1, z0, z1, kind, h0, h1, where) {
    const rand = seeded(seed), out = [];
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const z = z0 + (z1 - z0) * rand() ** 1.4, x = (x0 + rand() * (x1 - x0)), h = h0 + rand() * (h1 - h0);
      const look = Math.floor(rand() * 3), flip = rand() < .5;
      if (where && !where(x, z)) continue;
      out.push({ kind, x, z, h, look, flip });
      i++;
    }
    return out;
  }
  // Hills that start flat by the building and rise with distance.
  const rolling = (scale, tall, from = 40, to = 300, seed = 0) => (x, z) => (fbm(x * scale + seed, z * scale, 5) - .5) * tall * smooth(from, to, z);
  const peak = (x, z, px, pz, high, wide) => high * Math.exp(-(((x - px) ** 2 + (z - pz) ** 2) / (wide * wide)));
  const house = (x, z, w, d, h, rise, roof, color, roofColor, more) => ({ x, z, w, d, h, rise, roof, color, roofColor, style: 'plaster', door: true, ...more });
  const chimney = s => ({ x: s.x + s.w * .24, z: s.z + s.d / 2 - .6, w: 1.1, d: 1.1, h: s.h + s.rise + .5, color: [140, 84, 66], style: 'brick', glass: false, base: s.base });

  // ---------- the twelve views ----------
  const VIEWS = {
    // Toccoa, Georgia: summer farmland with Currahee mountain behind it
    fields() {
      const rolls = rolling(.006, 44, 50, 420, 2.3);
      const height = (x, z) => rolls(x, z) + (peak(x, z, -430, 2300, 330, 420) + peak(x, z, 800, 3200, 190, 600)) * (.8 + .4 * fbm(x * .008, z * .008, 4));
      const plot = (x, z) => [Math.floor((x + noise(z * .02, 4) * 30) / 62), Math.floor((z + noise(x * .02, 9) * 40) / 90)];
      return {
        eye: 11, height, shadows: 5, light: [-.55, .62, -.45], ambient: [.56, .62, .72], sunlight: [.82, .74, .56], tint: [1, .98, .92],
        sky: [[76, 128, 202], [134, 178, 224], [210, 224, 232]], haze: [166, 190, 214], fog: 2100, far: 4600,
        clouds: { scale: 1, seed: 4, from: .54, toward: -1, lit: [255, 251, 242], dark: [152, 168, 192] },
        ground(x, z, h) {
          if (h > 70) return times(mix([36, 58, 28], [84, 108, 48], smooth(.35, .65, fbm(x * .03, z * .02, 4))), .8 + .45 * noise(x * .16, z * .1));
          const [i, j] = plot(x, z), pick = noise(i * 7.31, j * 3.17);
          let c = pick < .3 ? [92, 124, 44] : pick < .52 ? [124, 138, 56] : pick < .72 ? [184, 158, 82] : pick < .86 ? [70, 102, 36] : [134, 104, 66];
          if (pick > .5 && Math.sin(x * 2.1 + noise(z * .1, i) * 3) > .6) c = times(c, .86); // furrows
          const edge = plot(x + 1.3, z + 1.8);
          c = mix(c, [150, 140, 80], fbm(x * .2, z * .2, 3) * .35);
          c = mix(c, [80, 112, 40], smooth(.45, .65, fbm(x * .04 + 5, z * .05, 4)) * .5);
          return edge[0] !== i || edge[1] !== j ? mix(c, [52, 70, 28], .35 + .6 * noise(x * .9, z * .9)) : c;
        },
        builds: [house(-21, 112, 13, 10, 5.4, 3.6, 'ridge', [226, 220, 204], [118, 52, 40], { style: 'plaster' }),
          house(27, 150, 12, 16, 6.5, 4.4, 'gable', [148, 50, 38], [72, 70, 76], { style: 'metal', glass: false })],
        things: () => [
          ...scatter(3, 420, -700, 700, 130, 1400, 'tree', 6, 12, (x, z) => noise(x * .011 + 8, z * .009) > .57),
          ...scatter(4, 260, -420, 420, 90, 600, 'bush', 1, 2.4, (x, z) => { const a = plot(x, z), b = plot(x + 5, z + 6); return a[0] !== b[0] || a[1] !== b[1]; }),
          ...scatter(5, 420, -40, 40, 14, 70, 'tuft', .4, .9),
          { kind: 'tree', x: -38, z: 92, h: 15, look: 1 }, { kind: 'tree', x: -10, z: 126, h: 11, look: 2 }, { kind: 'tree', x: 44, z: 124, h: 14 },
        ],
      };
    },
    // Ramitelli, Italy: a dirt and matting airstrip with red-tailed fighters
    airfield() {
      const far = rolling(.0016, 190, 500, 1600, 8);
      return {
        eye: 10, height: (x, z) => Math.max(-2, far(x, z) * 1.2), shadows: 7, light: [.5, .66, -.5], ambient: [.58, .62, .7], sunlight: [.84, .74, .56], tint: [1, .97, .92],
        sky: [[70, 126, 204], [136, 180, 226], [222, 224, 216]], haze: [180, 192, 208], fog: 1900, far: 4200,
        clouds: { scale: .8, seed: 11, from: .6, toward: 1, lit: [255, 250, 240], dark: [166, 176, 194] },
        ground(x, z, h) {
          if (h > 14) return mix([96, 104, 58], [138, 122, 74], fbm(x * .02, z * .02, 4));
          if (z > 58 && z < 92) { // the strip: pierced steel matting
            let c = mix([128, 122, 108], [150, 142, 122], noise(Math.floor(x / 3) * 3.3, Math.floor(z / 1.5) * 1.7));
            if (Math.abs(x / 3 - Math.round(x / 3)) < .03 || Math.abs(z / 1.5 - Math.round(z / 1.5)) < .06) c = times(c, .74);
            return mix(c, [120, 96, 64], smooth(.5, .72, fbm(x * .08, z * .11, 4)));
          }
          return mix(mix([124, 124, 62], [172, 146, 90], smooth(.4, .62, fbm(x * .05, z * .05, 4))), [142, 112, 74], smooth(.56, .7, fbm(x * .16 + 9, z * .1, 3)));
        },
        builds: [
          ...[[-34, 118], [-18, 124], [34, 132], [52, 128]].map(([x, z]) => ({ x, z, w: 11, d: 20, h: 5.2, roof: 'arch', color: [150, 156, 150], style: 'metal' })),
          house(5, 150, 15, 8, 4.6, 2.8, 'ridge', [200, 172, 130], [134, 70, 46], { style: 'stone', shutters: [74, 92, 66] }),
        ],
        things: () => [
          { kind: 'fighter', x: -11, z: 50, h: 4.4 }, { kind: 'fighter', x: 14, z: 72, h: 4.4, flip: true }, { kind: 'fighter', x: -30, z: 96, h: 4.4 },
          { kind: 'jet', x: 0, z: 9999, h: 0 }, { kind: 'truck', x: 22, z: 100, h: 3.6, flip: true },
          ...scatter(12, 240, -600, 600, 170, 900, 'tree', 5, 9, (x, z) => noise(x * .012, z * .012 + 3) > .6),
          ...scatter(13, 380, -34, 34, 14, 56, 'tuft', .3, .7),
        ],
      };
    },
    // a French village in the evening, the church beyond the roofs
    village() {
      const rolls = rolling(.005, 60, 180, 700, 14);
      const stone = (x, z, w, h, rise, roof, color, tile, lit) => { const s = house(x, z, w, 9, h, rise, roof, color, tile, { style: 'stone', lit, shutters: w % 2 ? [76, 104, 112] : [96, 70, 52], base: rolls(x, z + 4.5) }); return [s, chimney(s)]; };
      return {
        eye: 8, height: rolls, shadows: 4, light: [-.8, .34, -.4], ambient: [.52, .52, .64], sunlight: [1.02, .72, .44], tint: [1.02, .9, .78],
        sky: [[86, 108, 170], [178, 158, 182], [250, 196, 138]], haze: [200, 168, 162], fog: 1100, far: 3600,
        sun: [190, 360, [255, 206, 130], .85, 15],
        clouds: { scale: 1.1, seed: 21, from: .55, toward: -1.5, lit: [255, 200, 150], dark: [118, 102, 140] },
        ground(x, z, h) {
          const off = Math.abs(x + Math.sin(z * .03) * 5);
          if (z < 100 && off >= 4.6 && off < 6.4) return mix([150, 124, 92], [102, 104, 54], smooth(4.6, 6.4, off + (noise(x * .9, z * .7) - .5) * 2)); // the worn verge
          if (z < 100 && off < 4.6) { // the cobbled street
            const c = times([138, 120, 104], .72 + .5 * noise(Math.floor(x * 2.2) * 1.7, Math.floor(z * 2 + (Math.floor(x * 2.2) % 2) * .5) * 2.3));
            return (x * 2.2) % 1 < .1 ? times(c, .7) : c;
          }
          return mix(mix([80, 100, 40], [128, 124, 56], fbm(x * .06, z * .06, 3)), [176, 140, 70], smooth(.54, .66, fbm(x * .012, z * .012 + 5, 3)));
        },
        builds: [
          ...stone(-19, 64, 11, 6.2, 4, 'gable', [190, 166, 132], [128, 58, 40], .35), stone(-31, 80, 12, 7, 3.6, 'ridge', [172, 150, 122], [104, 52, 44], .25),
          ...stone(19, 70, 12, 5.6, 3.8, 'ridge', [202, 180, 144], [142, 66, 42], .3), stone(32, 88, 10, 8.4, 4.2, 'gable', [180, 158, 130], [112, 54, 40], .4),
          ...stone(-16, 100, 11, 5.4, 3.4, 'ridge', [196, 172, 140], [134, 66, 46], .3), stone(13, 112, 10, 6, 4, 'gable', [168, 148, 124], [96, 58, 52], .35),
          { x: -2, z: 148, w: 7.5, d: 8, h: 17, rise: 11, roof: 'spire', color: [188, 170, 142], roofColor: [88, 74, 76], style: 'stone', lit: .2 },
          ...stone(8, 151, 18, 8, 6, 'ridge', [182, 164, 136], [106, 62, 52], .15),
        ],
        things: () => [
          ...scatter(22, 360, -600, 600, 130, 1200, 'tree', 6, 11, (x, z) => noise(x * .012, z * .012 + 7) > .55 && Math.abs(x) > 20),
          ...scatter(23, 200, -36, 36, 14, 60, 'tuft', .3, .7, x => Math.abs(x) > 8),
          { kind: 'tree', x: -40, z: 58, h: 12, look: 2 }, { kind: 'tree', x: 36, z: 56, h: 10, look: 1 },
        ],
      };
    },
    // Tuscany: ridge after ridge, cypresses and a farmhouse
    hills() {
      const rolls = rolling(.0048, 96, 40, 520, 31);
      const height = (x, z) => rolls(x, z) + peak(x, z, -44, 170, 9, 46) + peak(x, z, 0, 3000, 210, 1400) * fbm(x * .002, z * .002, 4);
      return {
        eye: 15, height, shadows: 6, light: [-.7, .46, -.3], ambient: [.54, .56, .68], sunlight: [1, .8, .5], tint: [1.03, .95, .84],
        sky: [[88, 138, 204], [160, 190, 224], [250, 222, 176]], haze: [190, 188, 204], fog: 1500, far: 4800,
        sun: [230, 270, [255, 236, 180], .6, 13],
        clouds: { scale: .9, seed: 33, from: .57, toward: -1.4, lit: [255, 238, 208], dark: [168, 160, 188] },
        ground(x, z) {
          const band = fbm(x * .009 + 3, z * .009, 3);
          let c = band < .42 ? [96, 106, 46] : band < .52 ? [186, 156, 76] : band < .6 ? [126, 130, 56] : [164, 124, 72];
          if (band >= .6 && Math.sin((x + z * .4) * 1.5) > .3) c = [92, 100, 44]; // vine rows
          return mix(c, [204, 178, 108], fbm(x * .12, z * .12, 3) * .3);
        },
        builds: [house(-44, 168, 17, 10, 7, 2.8, 'ridge', [220, 176, 120], [164, 80, 48], { style: 'stone' }),
          house(-33, 171, 6, 7, 11, 2, 'spire', [210, 166, 114], [150, 72, 44], { style: 'stone', door: false })],
        things: () => [
          ...[-62, -57, -51, -26, -20, -15, -9].map((x, i) => ({ kind: 'cypress', x, z: 160 + (i % 3) * 6, h: 12 + (i % 3) * 2.5, look: i % 3 })),
          ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ({ kind: 'cypress', x: 20 + i * 5.5 + Math.sin(i) * 2, z: 105 + i * 19, h: 11 + (i % 2) * 2, look: i % 3 })),
          ...scatter(32, 380, -650, 650, 120, 1300, 'tree', 4, 8, (x, z) => noise(x * .014 + 2, z * .014) > .6),
          ...scatter(34, 90, -300, 300, 140, 800, 'cypress', 9, 15, (x, z) => noise(x * .02, z * .02) > .66),
          ...scatter(35, 340, -46, 46, 16, 90, 'tuft', .4, .9),
        ],
      };
    },
    // Birmingham in the rain: brick terraces, smoke and a barrage balloon
    city() {
      const rand = seeded(41), brick = [[132, 66, 52], [112, 60, 50], [146, 84, 62], [98, 70, 62], [124, 98, 84]];
      const block = (x, z, w, h) => ({ x, z, w, d: 12, h, rise: 3, roof: rand() < .5 ? 'gable' : 'ridge', color: brick[Math.floor(rand() * brick.length)], roofColor: [58, 62, 74], style: 'brick', lit: .2, door: true });
      const builds = [];
      for (const [z, tall, gap] of [[70, 11, 17], [120, 14, 9], [190, 17, 3], [300, 20, 0]]) {
        for (let x = -z * .8; x < z * .8; x += 14) if (Math.abs(x) > gap) { const s = block(x + rand() * 3, z + rand() * 16, 11 + rand() * 4, tall * (.7 + rand() * .6)); s.base = 0; builds.push(s); if (z < 150) builds.push(chimney(s)); }
      }
      for (const [x, z, h] of [[-52, 210, 46], [30, 330, 58], [78, 250, 40]]) builds.push({ x, z, w: 4.2, d: 4, h, color: [118, 62, 48], style: 'brick', glass: false });
      return {
        eye: 9, height: () => 0, light: [-.3, .8, -.5], ambient: [.74, .77, .84], sunlight: [.3, .3, .32], tint: [.82, .84, .9],
        sky: [[102, 112, 130], [134, 142, 154], [178, 180, 180]], haze: [158, 164, 174], fog: 520, far: 900,
        clouds: { scale: 1.3, seed: 42, from: .4, soft: .26, toward: 0, lit: [190, 194, 200], dark: [88, 96, 112] },
        builds,
        ground(x, z) {
          if (Math.abs(x) > 9) return times([128, 122, 116], .8 + .35 * noise(Math.floor(x / 1.2) * 2.1, Math.floor(z / 1.2) * 1.3)); // flags
          const c = times([78, 76, 80], .7 + .55 * noise(Math.floor(x * 2.4) * 1.9, Math.floor(z * 2.2 + (Math.floor(x * 2.4) % 2) * .5) * 2.7));
          return Math.abs(Math.abs(x) - 8.6) < .35 ? [156, 150, 142] : c;
        },
        shine: (x, z) => (fbm(x * .22, z * .09, 4) > .47 ? 1 : 0),
        things: () => [
          { kind: 'balloon', x: -38, z: 330, h: 30, y: 66 }, { kind: 'balloon', x: 120, z: 620, h: 30, y: 110 },
          ...[[-52, 210, 50], [30, 330, 62]].map(([x, z, y]) => ({ kind: 'smoke', x: x + 7, z: z - 3, h: 30, y: y - 6 })),
          { kind: 'truck', x: -4, z: 56, h: 3.6 }, { kind: 'truck', x: 5, z: 118, h: 3.6, flip: true },
        ],
        after(g, drop) {
          for (let i = 0; i < 1100; i++) {
            const x = drop() * W, y = drop() * H, n = drop();
            g.strokeStyle = `rgba(214,224,240,${.08 + n * .2})`; g.lineWidth = .7 + n;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x - 3 - n * 4, y + 14 + n * 22); g.stroke();
          }
        },
      };
    },
    // the last of the sun over a bivouac: tents, a truck and dark country
    dusk() {
      const rolls = rolling(.004, 50, 150, 700, 51);
      const height = (x, z) => rolls(x, z) + peak(x, z, -700, 2600, 180, 600) + peak(x, z, 650, 2900, 230, 700);
      const tent = (x, z, lit) => ({ x, z, w: 8, d: 10, h: 1.6, rise: 2.8, roof: 'gable', color: [128, 118, 76], roofColor: [112, 104, 66], style: 'canvas', lit });
      return {
        eye: 8, height, shadows: 6, light: [-.3, .2, .9], ambient: [.62, .54, .66], sunlight: [1.3, .78, .46], tint: [.74, .56, .5],
        sky: [[38, 50, 100], [178, 94, 100], [255, 170, 82]], haze: [150, 90, 88], fog: 1300, far: 4200,
        sun: [330, 420, [255, 188, 92], 1, 30], disc: [255, 232, 160],
        clouds: { scale: 1.2, seed: 53, from: .52, toward: 0, lit: [255, 146, 86], dark: [82, 54, 88] },
        ground(x, z) { return mix(mix([98, 80, 42], [62, 58, 30], fbm(x * .04, z * .04, 4)), [128, 96, 56], smooth(.56, .7, fbm(x * .09 + 4, z * .06, 3))); },
        builds: [tent(-18, 62, true), tent(-29, 82, false), tent(17, 76, true), tent(30, 98, true), tent(-10, 110, false)],
        things: () => [
          { kind: 'truck', x: 8, z: 55, h: 3.8 }, { kind: 'truck', x: -36, z: 120, h: 3.8, flip: true },
          ...scatter(52, 420, -700, 700, 180, 1500, 'tree', 6, 11, (x, z) => noise(x * .009, z * .012) > .55),
          ...scatter(54, 320, -40, 40, 14, 60, 'tuft', .4, 1),
          { kind: 'tree', x: -44, z: 90, h: 14, look: 1 }, { kind: 'tree', x: 46, z: 104, h: 12, look: 2 },
        ],
      };
    },
    // Camp Hale, Colorado: deep snow, pines and the Rockies
    mountains() {
      const ridge = (x, z) => { const a = 1 - Math.abs(2 * noise(x, z) - 1); return a * a; };
      const height = (x, z) => {
        const rise = smooth(220, 1500, z);
        if (!rise) return (fbm(x * .03, z * .03, 3) - .5) * 2.4;
        const m = ridge(x * .0021 + 3, z * .0021) * 330 + ridge(x * .0052, z * .0052 + 7) * 115 + ridge(x * .013 + 5, z * .013) * 42 + fbm(x * .03, z * .03, 3) * 20;
        return (fbm(x * .03, z * .03, 3) - .5) * 2.4 + rise * m * (.55 + .75 * smooth(900, 2600, z));
      };
      return {
        eye: 14, height, shadows: 9, light: [-.75, .48, -.35], ambient: [.56, .66, .86], sunlight: [.62, .55, .42], tint: [.98, 1, 1.04],
        sky: [[42, 98, 178], [108, 164, 220], [200, 222, 240]], haze: [164, 192, 224], fog: 3000, far: 5600,
        clouds: { scale: .8, seed: 61, from: .6, toward: -1.4, lit: [255, 252, 248], dark: [160, 180, 210] },
        ground(x, z, h, steep) {
          const rock = mix([78, 76, 86], [126, 116, 112], fbm(x * .03, z * .08 + h * .06, 4));
          const snow = mix([226, 234, 248], [252, 253, 255], fbm(x * .06, z * .06, 3));
          return mix(snow, rock, smooth(.3, .52, steep + (fbm(x * .022, z * .022, 4) - .5) * .42) * smooth(20, 70, h));
        },
        things: () => [
          ...scatter(62, 1500, -800, 800, 200, 950, 'snowpine', 7, 14, (x, z) => noise(x * .012, z * .012) > .5 && height(x, z) < 70),
          ...scatter(63, 80, -110, 110, 70, 210, 'snowpine', 8, 15, x => Math.abs(x) > 14),
          { kind: 'snowpine', x: -26, z: 56, h: 15, look: 1 }, { kind: 'snowpine', x: 24, z: 62, h: 13, look: 2 }, { kind: 'snowpine', x: -34, z: 72, h: 11 },
        ],
        builds: [house(13, 120, 11, 8, 4, 3.4, 'gable', [118, 82, 52], [232, 238, 250], { style: 'plaster', lit: .8 })],
      };
    },
    // Belleau Wood: mist among the trunks, poppies at their feet
    forest() {
      return {
        eye: 7, height: rolling(.02, 6, 25, 140, 71), light: [-.5, .7, -.3], ambient: [.62, .66, .62], sunlight: [.55, .55, .42], tint: [.92, .96, .9],
        sky: [[142, 160, 152], [176, 188, 166], [206, 208, 180]], haze: [176, 188, 164], fog: 120, far: 500,
        clouds: { scale: 1.4, seed: 72, from: .46, soft: .3, toward: 0, lit: [224, 224, 196], dark: [128, 142, 132] },
        ground(x, z) {
          const moss = mix([52, 74, 28], [110, 118, 46], fbm(x * .18, z * .18, 3));
          return mix(moss, mix([92, 66, 38], [142, 104, 54], noise(x * 4, z * 4)), smooth(.44, .62, fbm(x * .07 + 2, z * .07, 4)));
        },
        things: () => [
          ...scatter(73, 420, -300, 300, 110, 330, 'tree', 12, 20),
          ...scatter(74, 190, -130, 130, 40, 190, 'trunk', 16, 26, (x, z) => Math.abs(x) > 4 || z > 90),
          ...scatter(75, 130, -80, 80, 30, 130, 'bush', 1.2, 2.8),
          ...scatter(76, 520, -34, 34, 13, 75, 'tuft', .4, 1),
          ...scatter(77, 130, -26, 26, 16, 60, 'poppies', .5, .9, (x, z) => noise(x * .1, z * .1) > .45),
          { kind: 'trunk', x: -15, z: 33, h: 24 }, { kind: 'trunk', x: 16, z: 40, h: 26, look: 1, flip: true },
        ],
        after(g, leaf) {
          for (let i = 0; i < 150; i++) { // the canopy overhead, thinning toward the middle distance
            const y = leaf() ** 1.7 * 300 - 10, high = clamp(1 - y / 300);
            foliage(g, leaf, leaf() * W, y, 34 + leaf() * 26, 20 + leaf() * 14, 60 + high * 50, 4.6, mix([70, 92, 56], [18, 34, 14], high), mix([168, 182, 118], [96, 124, 52], high));
          }
          for (let i = 0; i < 5; i++) { // shafts of light through the canopy
            const x = 180 + i * 170;
            g.fillStyle = grad(g, x, 0, x - 220, 700, 'rgba(255,240,190,.17)', 'rgba(255,240,190,0)');
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 46 + i * 7, 0); g.lineTo(x - 180, 760); g.lineTo(x - 290, 760); g.fill();
          }
        },
      };
    },
    // the Solomons: white sand, clear shallows, palms and a green island
    lagoon() {
      const shore = x => 46 + (fbm(x * .03, 3, 3) - .5) * 22;
      const height = (x, z) => {
        const beach = (shore(x) - z) * .09;
        const isle = peak(x, z, 190, 1000, 190, 170) * (.6 + .8 * fbm(x * .012, z * .012, 4)) + peak(x, z, -520, 1900, 210, 330) * (.6 + .8 * fbm(x * .008, z * .008, 4));
        return Math.max(isle - 3, Math.min(1.6, beach));
      };
      return {
        eye: 9, height, sea: 0, shadows: 6, light: [-.45, .75, -.4], ambient: [.6, .68, .76], sunlight: [.76, .7, .56], tint: [1.02, 1, .94],
        sky: [[34, 116, 206], [92, 174, 232], [190, 230, 244]], haze: [156, 204, 230], fog: 2600, far: 4200,
        sun: [790, 120, [255, 250, 220], .45, 0],
        clouds: { scale: 1.15, seed: 81, from: .53, toward: 1.2, lit: [255, 253, 246], dark: [150, 176, 206] },
        ground(x, z, h) {
          if (z > 300) return mix([24, 66, 32], [74, 122, 48], fbm(x * .07, z * .07, 4)); // jungle
          return mix(mix([238, 218, 168], [214, 188, 138], fbm(x * .3, z * .3, 3)), [160, 136, 96], smooth(.35, .05, h));
        },
        water(x, z) {
          const out = clamp((z - shore(x)) / 150), reef = smooth(.55, .7, fbm(x * .05, z * .05, 4)) * (1 - out);
          return mix(mix(mix([128, 214, 196], [20, 156, 170], smooth(0, .25, out)), [10, 62, 120], smooth(.25, 1, out)), [44, 96, 84], reef);
        },
        foam: (x, z) => clamp((1 - Math.abs(z - shore(x) - 1.2 - noise(x * .2, 2) * 2) / 1.6) * fbm(x * .9, z * .9, 3) * 1.6),
        things: () => [
          { kind: 'palm', x: -10, z: 36, h: 13 }, { kind: 'palm', x: -27, z: 40, h: 15, look: 1, flip: true }, { kind: 'palm', x: 11, z: 38, h: 12, look: 2 },
          { kind: 'palm', x: -44, z: 39, h: 12, look: 2 }, { kind: 'palm', x: 30, z: 42, h: 14, look: 1, flip: true },
          ...scatter(82, 26, -60, 60, 16, 30, 'bush', .8, 2, x => Math.abs(x) > 9),
          { kind: 'jet', x: 0, z: 9999, h: 0 },
        ],
      };
    },
    // open ocean from a flight deck: the swell, a carrier in company and a jet going over
    sea() {
      return {
        eye: 18, height: () => -5, sea: 0, light: [-.5, .6, -.5], ambient: [.62, .68, .78], sunlight: [.6, .56, .48], tint: [.96, .98, 1.02],
        sky: [[56, 112, 178], [122, 166, 208], [212, 224, 230]], haze: [170, 192, 210], fog: 2600, far: 4600,
        sun: [270, 230, [255, 244, 214], .55, 0],
        clouds: { scale: 1, seed: 91, from: .5, toward: -1, lit: [250, 250, 248], dark: [126, 144, 170] },
        ground: () => [40, 60, 80], water: (x, z) => mix([14, 42, 66], [28, 76, 100], fbm(x * .015, z * .03, 3)),
        foam: (x, z) => clamp((noise(x * .13, z * .34) * noise(x * .4 + 3, z * .9) - .52) * 5) * clamp(300 / z),
        things: () => [{ kind: 'carrier', x: -80, z: 500, h: 52, y: -5 }, { kind: 'jet', x: 26, z: 150, h: 7, y: 33 }, { kind: 'jet', x: 52, z: 230, h: 7, y: 39, look: 1 }],
        after(g) {
          for (const [x, y] of [[320, 350], [383, 346]]) { // the trails behind the jets
            g.strokeStyle = grad(g, x, y, 1024, y - 46, 'rgba(255,255,255,.75)', 'rgba(255,255,255,0)'); g.lineWidth = 3;
            g.beginPath(); g.moveTo(x + 24, y - 2); g.lineTo(1024, y - 46); g.stroke();
          }
        },
      };
    },
    // a Seabee job on a coral island: graded earth, a hut going up and the dozer
    worksite() {
      const height = (x, z) => peak(x, z, -600, 1700, 230, 420) * (.6 + .8 * fbm(x * .008, z * .008, 4)) + (z > 260 && z < 1100 ? -4 : 0) + rolling(.04, 3, 30, 90, 101)(x, z) * (z < 260 ? 1 : 0);
      return {
        eye: 10, height, sea: -1.5, shadows: 6, light: [.55, .66, -.4], ambient: [.6, .63, .72], sunlight: [.82, .72, .52], tint: [1.02, .98, .9],
        sky: [[54, 126, 208], [122, 182, 230], [236, 228, 196]], haze: [180, 204, 218], fog: 2000, far: 4200,
        clouds: { scale: 1, seed: 102, from: .56, toward: 1.2, lit: [255, 248, 232], dark: [164, 172, 192] },
        water: (x, z) => mix([30, 150, 164], [12, 70, 122], clamp((z - 260) / 600)),
        ground(x, z, h) {
          if (z > 1000) return mix([30, 72, 34], [80, 118, 50], fbm(x * .06, z * .06, 4));
          let c = mix([212, 180, 128], [182, 142, 96], fbm(x * .09, z * .09, 4));
          const track = x + Math.sin(z * .05) * 7;
          if ((Math.abs(track - 2) < .7 || Math.abs(track + 2) < .7) && Math.sin(z * 4) > -.3) c = times(c, .72);
          return z > 190 ? mix([64, 100, 44], c, smooth(.5, .62, fbm(x * .05, z * .05, 3))) : c;
        },
        builds: [{ x: -27, z: 96, w: 12, d: 20, h: 5.4, roof: 'arch', color: [146, 156, 148], style: 'metal' }, { x: -44, z: 110, w: 12, d: 20, h: 5.4, roof: 'arch', color: [128, 138, 118], style: 'metal' },
          house(27, 108, 8, 7, 3.6, 2, 'gable', [186, 146, 96], [124, 110, 92], { style: 'plaster' })],
        things: () => [
          { kind: 'dozer', x: -8, z: 46, h: 5 }, { kind: 'ribs', x: 11, z: 70, h: 7 }, { kind: 'truck', x: 24, z: 62, h: 3.6, flip: true },
          ...scatter(103, 130, -200, 200, 150, 258, 'palm', 9, 14), ...scatter(104, 90, -90, 90, 90, 200, 'bush', 1.2, 2.6, x => Math.abs(x) > 16),
          { kind: 'palm', x: -30, z: 58, h: 13, look: 1 }, { kind: 'palm', x: 34, z: 66, h: 14, flip: true },
          ...scatter(105, 120, -30, 30, 14, 40, 'tuft', .25, .6, x => Math.abs(x) > 8),
        ],
      };
    },
    // Greenland by night: bergs on black water under the northern lights, a cutter standing by
    ice() {
      const bergs = [[-120, 420, 46, 48], [-80, 440, 22, 30], [70, 300, 24, 30], [190, 640, 70, 90], [-300, 900, 90, 130], [16, 1100, 60, 90], [330, 1400, 120, 200]];
      const height = (x, z) => {
        let h = z < 40 ? Math.min(1.5, (34 + (fbm(x * .06, 1, 3) - .5) * 14 - z) * .14) : -4;
        for (const [bx, bz, high, wide] of bergs) {
          const d = Math.hypot(x - bx, (z - bz) * 1.4) / wide + (fbm(x * .045 + bx, z * .045, 4) - .5) * .9;
          if (d < 1) h = Math.max(h, high * Math.min(1, (1 - d) * 3.2) * (.45 + .55 * (1 - Math.abs(2 * noise(x * .07, z * .07) - 1))));
        }
        return h;
      };
      return {
        eye: 11, height, sea: 0, night: true, shadows: 3, light: [-.65, .5, -.4], ambient: [.26, .38, .56], sunlight: [.6, .7, .86], tint: [.5, .6, .78],
        sky: [[5, 9, 26], [12, 30, 58], [38, 74, 102]], haze: [30, 58, 86], fog: 2400, far: 2600,
        ground(x, z, h, steep) { return mix(mix([214, 232, 248], [128, 190, 222], smooth(.4, .8, steep)), [240, 248, 255], fbm(x * .2, z * .2, 3) * .5); },
        water: (x, z) => mix([4, 14, 28], [8, 30, 48], fbm(x * .02, z * .04, 3)),
        things: () => [{ kind: 'cutter', x: 2, z: 190, h: 20, y: -2, glow: true }],
      };
    },
  };

  // The ground just outside the door, seen close: a patch of the view's own earth.
  function floor(kind) {
    const v = VIEWS[kind](), c = canvas(256, 512), g = c.getContext('2d'), image = g.createImageData(256, 512), px = image.data;
    for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4, wx = x / 56 - 2.3, wz = y / 56 + 15;
      let col;
      if (kind === 'sea') { // a steel deck with its non-skid
        col = times([78, 84, 90], .8 + .4 * noise(x * .7, y * .7) + (y % 128 < 3 || x % 128 < 3 ? -.25 : 0));
      } else if (kind === 'ice') col = [206, 224, 244];
      else col = v.ground(kind === 'village' ? wx * 2.4 : wx + (kind === 'city' ? 12 : 0), wz, kind === 'lagoon' ? 1 : 0, 0);
      const grain = 1 + (noise(x * .45, y * .45) - .5) * .45 + (noise(x * .08, y * .08) - .5) * .35;
      for (let k = 0; k < 3; k++) px[i + k] = col[k] * grain * (v.ambient[k] + v.sunlight[k] * .6);
      px[i + 3] = 255;
    }
    g.putImageData(image, 0, 0);
    return c;
  }

  let last = null;
  return {
    horizon: HOR / H,
    // The view from one kind of room, as a square picture.
    view(kind) {
      if (!last || last.kind !== kind) last = { kind, picture: render(VIEWS[kind] ? kind : 'fields') };
      return last.picture;
    },
    floor,
    kinds: Object.keys(VIEWS),
  };
})();
