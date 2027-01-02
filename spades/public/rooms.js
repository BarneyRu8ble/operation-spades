'use strict';
// Each lobby's briefing room and card table, themed on the unit it is named after. Walls, floor and
// table top are painted here on canvases; the things standing about are built from simple shapes.
const briefing = (() => {
  const TAU = Math.PI * 2, GOLD = '#e8c46a', FONT = 'Oswald, "Arial Narrow", Impact, sans-serif';

  const THEMES = {
    easy: { wall: ['stone', '#a2967e'], floor: ['boards', '#80592f'], felt: '#2f6038', rug: '#56622f', color: '#35522c', motto: 'CURRAHEE', sub: '506th PARACHUTE INFANTRY', stars: 48, stencil: 'TOCCOA', view: 'fields', props: ['lantern', 'map', 'canteen', 'chips'], stock: ['crates', 'crates'] },
    tuskegee: { wall: ['corrugated', '#969da4'], floor: ['concrete', '#7c7870'], felt: '#6e242b', rug: '#86222a', color: '#8f1d1d', motto: 'RED TAILS', sub: '332nd FIGHTER GROUP', stars: 48, stencil: 'RAMITELLI', view: 'airfield', props: ['mug', 'compass', 'score', 'chips'], stock: ['drums', 'crates'] },
    hellfighters: { wall: ['brick', '#9c563e'], floor: ['boards', '#704d31'], felt: '#234364', rug: '#2b3c66', color: '#24325a', motto: 'MEN OF BRONZE', sub: '369th INFANTRY REGIMENT', stars: 48, stencil: '369th INF', view: 'village', props: ['music', 'mug', 'lantern', 'chips'], stock: ['bassdrum', 'crates'] },
    '442nd': { wall: ['stone', '#bcaa8b'], floor: ['flagstone', '#8d806d'], felt: '#265672', rug: '#76302a', color: '#2a4f78', motto: 'GO FOR BROKE', sub: '442nd REGIMENTAL COMBAT TEAM', stars: 48, stencil: '442nd RCT', view: 'hills', props: ['dice', 'mug', 'letters', 'chips'], stock: ['crates', 'bags'] },
    sixtripleeight: { wall: ['plaster', '#c0ad91'], floor: ['boards', '#734f36'], felt: '#52346a', rug: '#503364', color: '#523466', motto: 'NO MAIL, LOW MORALE', sub: '6888th CENTRAL POSTAL BATTALION', stars: 48, stencil: 'U.S. MAIL', view: 'city', props: ['letters', 'stamp', 'mug', 'chips'], stock: ['sacks', 'parcels'] },
    bigredone: { wall: ['canvas', '#999266'], floor: ['boards', '#665034'], felt: '#404f2d', rug: '#46542f', color: '#46542f', motto: 'DUTY FIRST', sub: '1st INFANTRY DIVISION', stars: 50, stencil: '1ID', view: 'dusk', props: ['compass', 'map', 'canteen', 'chips'], stock: ['bags', 'ammo'] },
    tenthmountain: { wall: ['logs', '#8e6134'], floor: ['boards', '#735030'], felt: '#2d5570', rug: '#315c78', color: '#2d5570', motto: 'CLIMB TO GLORY', sub: '10th MOUNTAIN DIVISION', stars: 48, stencil: 'CAMP HALE', view: 'mountains', props: ['cocoa', 'compass', 'lantern', 'chips'], stock: ['crates', 'hearth'] },
    devildogs: { wall: ['planks', '#745333'], floor: ['dirt', '#735a3e'], felt: '#702323', rug: null, color: '#7a1d1d', motto: 'SEMPER FIDELIS', sub: 'BELLEAU WOOD · 1918', stars: 48, stencil: 'U.S.M.C.', view: 'forest', props: ['lantern', 'canteen', 'score', 'chips'], stock: ['bags', 'bags'] },
    blacksheep: { wall: ['bamboo', '#b99453'], floor: ['boards', '#83623e'], felt: '#273e54', rug: '#90703a', color: '#26353d', motto: 'BLACK SHEEP', sub: 'VMF-214 · SOLOMON ISLANDS', stars: 48, stencil: 'VMF-214', view: 'lagoon', props: ['baseball', 'mug', 'map', 'chips'], stock: ['drums', 'crates'] },
    jollyrogers: { wall: ['steel', '#8d969f'], floor: ['deck', '#60666e'], felt: '#1b212c', rug: null, color: '#171a20', motto: 'FEAR THE BONES', sub: 'NAVY FIGHTER SQUADRON', stars: 50, stencil: 'NAVAIR', view: 'sea', props: ['mug', 'score', 'compass', 'chips'], stock: ['lockers', 'lockers'] },
    seabees: { wall: ['corrugated', '#879590'], floor: ['concrete', '#80796c'], felt: '#205059', rug: null, color: '#1f5059', motto: 'CAN DO', sub: 'WE BUILD · WE FIGHT', stars: 48, stencil: 'NCB', view: 'worksite', props: ['blueprint', 'mug', 'level', 'chips'], stock: ['drums', 'lumber'] },
    greenland: { wall: ['frost', '#b4c3c9'], floor: ['boards', '#6c5842'], felt: '#185774', rug: '#175876', color: '#175876', motto: 'SEMPER PARATUS', sub: 'U.S. COAST GUARD · GREENLAND PATROL', stars: 48, stencil: 'USCG', view: 'ice', props: ['lantern', 'spyglass', 'mug', 'chips'], stock: ['barrels', 'crates'] },
  };
  const theme = id => THEMES[id] || THEMES.easy;

  // ---------- painting ----------
  const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  // k from -1 (black) through 0 (unchanged) to 1 (white)
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(Math.max(0, Math.min(255, k > 0 ? v + (255 - v) * k : v * (1 + k))))).join()})`;
  };
  const box = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
  const oval = (g, x, y, rx, ry, fill, from = 0, to = TAU) => { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, 0, from, to); g.fill(); };
  const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fill(); };
  const line = (g, pts, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  const ring = (g, x, y, rx, ry, color, width, from = 0, to = TAU) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.ellipse(x, y, rx, ry, 0, from, to); g.stroke(); };
  const path = (g, d, fill) => { g.fillStyle = fill; g.fill(new Path2D(d)); };
  const text = (g, s, x, y, size, color, max, font = FONT) => {
    g.fillStyle = color; g.font = `700 ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y, max);
  };
  const fade = (g, x0, y0, x1, y1, stops) => { const grad = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([at, c]) => grad.addColorStop(at, c)); return grad; };
  const halo = (g, x, y, r, stops) => { const grad = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([at, c]) => grad.addColorStop(at, c)); g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2); };
  const speckle = (g, rand, x, y, w, h, n, size, colors) => {
    for (let i = 0; i < n; i++) box(g, x + rand() * w, y + rand() * h, size * (.4 + rand()), size * (.4 + rand()), colors[i % colors.length]);
  };

  // Wall and floor materials fill a w by h canvas; u is pixels per room unit.
  const MATERIALS = {
    planks(g, w, h, u, base, rand) {
      for (let x = 0; x < w;) {
        const wide = u * (.45 + rand() * .2);
        box(g, x, 0, wide, h, shade(base, (rand() - .5) * .3));
        for (let i = 0; i < 9; i++) {
          const gx = x + rand() * wide;
          line(g, [[gx, 0], [gx + (rand() - .5) * 8, h * .33], [gx + (rand() - .5) * 8, h * .66], [gx, h]], 'rgba(30,14,4,.2)', 1 + rand() * 2);
        }
        if (rand() < .5) { const y = rand() * h; oval(g, x + wide / 2, y, wide * .14, wide * .22, 'rgba(30,14,4,.55)'); ring(g, x + wide / 2, y, wide * .22, wide * .34, 'rgba(30,14,4,.3)', 2); }
        box(g, x, 0, u * .03, h, 'rgba(0,0,0,.5)');
        box(g, x + u * .03, 0, u * .015, h, 'rgba(255,240,210,.14)');
        for (const y of [h * .12, h * .62]) oval(g, x + wide / 2, y, u * .025, u * .025, 'rgba(20,20,20,.6)');
        x += wide;
      }
    },
    boards(g, w, h, u, base, rand) {
      MATERIALS.planks(g, w, h, u * 1.5, base, rand);
      for (let x = 0; x < w; x += u * .8) box(g, x, rand() * h, u * .8, 2, 'rgba(0,0,0,.45)');
    },
    logs(g, w, h, u, base, rand) {
      const tall = u * .55;
      for (let y = 0; y < h; y += tall) {
        const col = shade(base, (rand() - .5) * .22);
        box(g, 0, y, w, tall, fade(g, 0, y, 0, y + tall, [[0, '#2a170a'], [.3, shade(base, .18)], [.65, col], [1, '#1e1006']]));
        for (let i = 0; i < 40; i++) { const x = rand() * w, gy = y + tall * (.2 + rand() * .6); line(g, [[x, gy], [x + 30 + rand() * 120, gy + (rand() - .5) * 5]], 'rgba(40,18,4,.35)', 1.5); }
        for (let i = 0; i < 3; i++) { const x = rand() * w; oval(g, x, y + tall / 2, 9, 7, '#3a200c'); }
        box(g, 0, y + tall - u * .07, w, u * .07, '#b7a78a');
        speckle(g, rand, 0, y + tall - u * .07, w, u * .07, 300, 3, ['rgba(60,40,20,.4)', 'rgba(255,255,255,.25)']);
      }
    },
    stone(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, shade(base, -.45));
      for (let y = 0; y < h;) {
        const tall = u * (.42 + rand() * .25);
        for (let x = -rand() * u; x < w;) {
          const wide = u * (.5 + rand() * .7), r = u * .12, col = shade(base, (rand() - .5) * .4);
          const [l, t, rr, b] = [x + 4, y + 4, x + wide - 4, y + tall - 4];
          poly(g, [[l + r, t], [rr - r, t + rand() * 6], [rr, t + r], [rr - rand() * 6, b - r], [rr - r, b], [l + r, b - rand() * 6], [l, b - r], [l + rand() * 6, t + r]], col);
          line(g, [[l + r, t + 3], [rr - r, t + 5]], 'rgba(255,250,235,.3)', 3);
          line(g, [[l + r, b - 3], [rr - r, b - 4]], 'rgba(0,0,0,.35)', 4);
          speckle(g, rand, l, t, wide - 8, tall - 8, 24, 3, ['rgba(0,0,0,.2)', 'rgba(255,255,255,.18)']);
          x += wide;
        }
        y += tall;
      }
    },
    flagstone(g, w, h, u, base, rand) { MATERIALS.stone(g, w, h, u * 1.8, base, rand); },
    brick(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, '#b9ab93');
      const tall = u * .22, wide = u * .55;
      for (let row = 0; row * tall < h; row++) {
        for (let x = row % 2 ? -wide / 2 : 0; x < w; x += wide) {
          box(g, x + 2, row * tall + 2, wide - 4, tall - 4, shade(base, (rand() - .5) * .45));
          box(g, x + 2, row * tall + tall - 6, wide - 4, 4, 'rgba(0,0,0,.25)');
          speckle(g, rand, x + 2, row * tall + 2, wide - 6, tall - 6, 9, 3, ['rgba(0,0,0,.3)', 'rgba(255,230,200,.25)']);
        }
      }
    },
    corrugated(g, w, h, u, base, rand) {
      for (let x = 0; x < w; x += 2) box(g, x, 0, 2, h, shade(base, Math.sin((x / (u * .3)) * TAU) * .3));
      for (let i = 0; i < 60; i++) { const x = rand() * w, y = rand() * h; box(g, x, y, 3 + rand() * 6, 30 + rand() * 120, 'rgba(120,62,24,.22)'); }
      for (let y = u * 1.1; y < h; y += u * 2.4) {
        box(g, 0, y, w, 6, 'rgba(0,0,0,.35)');
        for (let x = u * .15; x < w; x += u * .6) { oval(g, x, y - 9, 6, 6, shade(base, -.45)); oval(g, x - 1, y - 11, 3, 3, shade(base, .4)); }
      }
    },
    steel(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      speckle(g, rand, 0, 0, w, h, 2600, 4, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.08)']);
      const rivet = (x, y) => { oval(g, x, y, 6, 6, shade(base, -.4)); oval(g, x - 1.5, y - 1.5, 3, 3, shade(base, .45)); };
      for (let x = 0; x < w; x += u * 1.9) {
        box(g, x, 0, 5, h, shade(base, -.35)); box(g, x + 5, 0, 3, h, shade(base, .3));
        for (let y = 14; y < h; y += u * .28) rivet(x + 20, y);
      }
      for (let y = u * .9; y < h; y += u * 1.8) {
        box(g, 0, y, w, 5, shade(base, -.35)); box(g, 0, y + 5, w, 3, shade(base, .3));
        for (let x = 14; x < w; x += u * .28) rivet(x, y - 12);
      }
    },
    canvas(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      speckle(g, rand, 0, 0, w, h, 16000, 3, ['rgba(0,0,0,.14)', 'rgba(255,250,200,.1)']);
      for (let x = 0; x < w; x += u * 1.7) {
        box(g, x, 0, u * 1.7, h, fade(g, x, 0, x + u * 1.7, 0, [[0, 'rgba(0,0,0,.28)'], [.3, 'rgba(255,250,210,.14)'], [.7, 'rgba(0,0,0,.02)'], [1, 'rgba(0,0,0,.28)']]));
        line(g, [[x, 0], [x, h]], 'rgba(20,18,6,.6)', 4);
        g.setLineDash([9, 8]); line(g, [[x + 12, 0], [x + 12, h]], 'rgba(230,220,170,.45)', 2.5); g.setLineDash([]);
      }
    },
    bamboo(g, w, h, u, base, rand) {
      const wide = u * .22;
      for (let x = 0; x < w; x += wide) {
        const col = shade(base, (rand() - .5) * .35);
        box(g, x, 0, wide, h, fade(g, x, 0, x + wide, 0, [[0, '#3c2a0e'], [.35, shade(base, .3)], [.6, col], [1, '#33230a']]));
        for (let y = rand() * u; y < h; y += u * (.6 + rand() * .4)) { box(g, x, y, wide, 5, '#4a3312'); box(g, x, y + 5, wide, 3, 'rgba(255,235,170,.45)'); }
      }
      for (const y of [h * .22, h * .56]) { box(g, 0, y, w, u * .09, '#6a4a1e'); for (let x = 0; x < w; x += wide) line(g, [[x + 3, y - 4], [x + wide - 3, y + u * .09 + 4]], '#2c1c08', 3); }
    },
    plaster(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      for (let i = 0; i < 90; i++) halo(g, rand() * w, rand() * h, u * (.3 + rand()), [[0, rand() < .5 ? 'rgba(90,70,40,.13)' : 'rgba(255,250,235,.13)'], [1, 'rgba(0,0,0,0)']]);
      speckle(g, rand, 0, 0, w, h, 5000, 3, ['rgba(0,0,0,.1)', 'rgba(255,255,255,.12)']);
      for (let i = 0; i < 7; i++) {
        let x = rand() * w, y = rand() * h;
        const pts = [[x, y]];
        for (let n = 0; n < 6; n++) pts.push([(x += (rand() - .5) * 60), (y += rand() * 30)]);
        line(g, pts, 'rgba(70,50,30,.45)', 1.5);
      }
    },
    frost(g, w, h, u, base, rand) {
      for (let y = 0; y < h; y += u * .42) {
        box(g, 0, y, w, u * .42, shade(base, (rand() - .5) * .2));
        box(g, 0, y, w, 4, 'rgba(30,50,70,.55)');
        for (let i = 0; i < 18; i++) { const x = rand() * w, gy = y + u * (.08 + rand() * .28); line(g, [[x, gy], [x + 40 + rand() * 100, gy]], 'rgba(60,80,100,.18)', 1.5); }
      }
      for (let i = 0; i < 70; i++) halo(g, rand() * w, rand() < .6 ? h * .04 * rand() : rand() * h, u * (.25 + rand() * .5), [[0, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
      speckle(g, rand, 0, 0, w, h, 2400, 3, ['rgba(255,255,255,.7)']);
    },
    concrete(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      speckle(g, rand, 0, 0, w, h, 9000, 3, ['rgba(0,0,0,.18)', 'rgba(255,255,255,.12)']);
      for (let i = 0; i < 40; i++) halo(g, rand() * w, rand() * h, u * (.4 + rand()), [[0, 'rgba(20,16,10,.22)'], [1, 'rgba(0,0,0,0)']]);
      for (let a = 0; a < w; a += u * 3.3) { line(g, [[a, 0], [a, h]], 'rgba(0,0,0,.45)', 3); line(g, [[0, a], [w, a]], 'rgba(0,0,0,.45)', 3); }
    },
    deck(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      speckle(g, rand, 0, 0, w, h, 4000, 3, ['rgba(0,0,0,.2)', 'rgba(255,255,255,.1)']);
      const step = u * .32;
      for (let j = 0; j * step < h; j++) for (let i = 0; i * step < w; i++) {
        const x = i * step + step / 2, y = j * step + step / 2, d = (i + j) % 2 ? 1 : -1;
        line(g, [[x - step * .25, y - step * .25 * d], [x + step * .25, y + step * .25 * d]], 'rgba(220,230,240,.35)', 3.5);
      }
      for (let a = 0; a < w; a += u * 4) { line(g, [[a, 0], [a, h]], 'rgba(0,0,0,.55)', 4); line(g, [[0, a], [w, a]], 'rgba(0,0,0,.55)', 4); }
    },
    dirt(g, w, h, u, base, rand) {
      box(g, 0, 0, w, h, base);
      for (let i = 0; i < 160; i++) halo(g, rand() * w, rand() * h, u * (.2 + rand() * .8), [[0, rand() < .5 ? 'rgba(40,24,8,.3)' : 'rgba(200,170,120,.2)'], [1, 'rgba(0,0,0,0)']]);
      speckle(g, rand, 0, 0, w, h, 7000, 4, ['rgba(30,18,6,.4)', 'rgba(210,190,150,.3)']);
      for (let i = 0; i < 500; i++) { const x = rand() * w, y = rand() * h; line(g, [[x, y], [x + (rand() - .5) * 22, y + (rand() - .5) * 22]], 'rgba(220,190,100,.35)', 1.5); }
    },
  };

  // Things that hang on the wall. Each is drawn about (0, 0), one unit to a centimetre of the room.
  const shadow = (g, on) => { g.shadowColor = on ? 'rgba(0,0,0,.55)' : 'transparent'; g.shadowBlur = on ? 18 : 0; g.shadowOffsetY = on ? 9 : 0; };
  function frame(g, w, h, fill, wood = '#6f4a22') {
    if (hung) hung.frames.push([hung.x, hung.y, w, h, wood]);
    shadow(g, true); box(g, -w / 2 - 11, -h / 2 - 11, w + 22, h + 22, wood); shadow(g, false);
    box(g, -w / 2 - 11, -h / 2 - 11, w + 22, 4, 'rgba(255,230,180,.35)');
    box(g, -w / 2 - 3, -h / 2 - 3, w + 6, h + 6, GOLD);
    box(g, -w / 2, -h / 2, w, h, fill);
  }
  const peg = g => { oval(g, 0, 0, 7, 7, '#2a1a0c'); oval(g, -2, -2, 3, 3, '#8a6a40'); };

  function p51(g, tail) {
    path(g, 'M-78 2C-60 -12 -20 -16 10 -13L62 -6L74 -2L70 6C40 12 -20 16 -62 12Z', '#c3c9cf');
    path(g, 'M46 -8L68 -38H80L76 -2Z', tail); path(g, 'M58 0L84 4L82 9L58 7Z', tail);
    path(g, 'M-34 4L-6 4L14 34H-4Z', '#aab1b8');
    oval(g, -16, -13, 17, 8, '#5d7f95', Math.PI, TAU);
    oval(g, -80, 4, 7, 6, tail); oval(g, -86, 4, 3, 30, 'rgba(40,40,40,.5)');
    oval(g, 16, 0, 8, 8, '#f4f4f4'); oval(g, 16, 0, 5, 5, '#1d3a7a');
  }
  function jet(g, color) { path(g, 'M0 -60L8 -22L48 10V20L8 6L6 34L22 48V55L0 48L-22 55V48L-6 34L-8 6L-48 20V10L-8 -22Z', color); }

  function flag(g, w, h, stars) {
    frame(g, w, h, '#b22234');
    for (let i = 1; i < 13; i += 2) box(g, -w / 2, -h / 2 + (i * h) / 13, w, h / 13, '#f4f2ea');
    const cw = w * .44, ch = (h * 7) / 13;
    box(g, -w / 2, -h / 2, cw, ch, '#20305c');
    const star = (x, y) => poly(g, Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 1.3 : 3.2; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; }), '#fff');
    const rows = stars === 48 ? 6 : 9;
    for (let j = 0; j < rows; j++) {
      const n = stars === 48 ? 8 : j % 2 ? 5 : 6, gap = cw / (stars === 48 ? 8 : 6);
      for (let i = 0; i < n; i++) star(-w / 2 + gap * (i + .5) + (stars === 50 && j % 2 ? gap / 2 : 0), -h / 2 + (ch / rows) * (j + .5));
    }
    for (let x = -w / 2; x < w / 2; x += w / 5) box(g, x, -h / 2, w / 10, h, fade(g, x, 0, x + w / 10, 0, [[0, 'rgba(0,0,0,0)'], [.5, 'rgba(0,0,0,.2)'], [1, 'rgba(0,0,0,0)']]));
  }
  function banner(g, t) {
    line(g, [[-285, -58], [285, -58]], '#3a2410', 9);
    for (const x of [-288, 288]) oval(g, x, -58, 9, 9, GOLD);
    shadow(g, true); poly(g, [[-266, -54], [266, -54], [266, 40], [232, 62], [0, 48], [-232, 62], [-266, 40]], t.color); shadow(g, false);
    poly(g, [[-266, -54], [266, -54], [266, -44], [-266, -44]], 'rgba(255,255,255,.14)');
    line(g, [[-254, -42], [254, -42], [254, 34], [229, 49], [0, 36], [-229, 49], [-254, 34], [-254, -42]], GOLD, 4);
    text(g, t.motto, 0, -11, 54, '#fbf3d8', 396);
    text(g, t.sub, 0, 24, 21, GOLD, 396);
    for (const x of [-236, 236]) path(g, `M${x} -28c8 11 17 15 17 24 0 5-4 8-8 8-3 0-5-1-7-3 1 5 2 7 4 8h-12c2-1 3-3 4-8-2 2-4 3-7 3-4 0-8-3-8-8 0-9 9-13 17-24Z`, GOLD);
  }

  function chart(g, w, h, title, rand, sea = '#9fb9bd', land = '#d9c796') {
    frame(g, w, h, sea);
    g.save(); g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.clip();
    const blob = (x, y, r, n) => poly(g, Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, k = r * (.7 + rand() * .55); return [x + Math.cos(a) * k * 1.35, y + Math.sin(a) * k]; }), land);
    blob(-w * .12, h * .18, h * .42, 22); blob(w * .34, -h * .2, h * .24, 14); blob(-w * .42, -h * .3, h * .16, 10);
    for (let i = 1; i < 6; i++) { line(g, [[-w / 2 + (w * i) / 6, -h / 2], [-w / 2 + (w * i) / 6, h / 2]], 'rgba(70,60,40,.25)', 1); line(g, [[-w / 2, -h / 2 + (h * i) / 6], [w / 2, -h / 2 + (h * i) / 6]], 'rgba(70,60,40,.25)', 1); }
    line(g, [[-w * .4, h * .1], [-w * .2, h * .2], [-w * .06, h * .08], [w * .1, h * .22]], '#5b86a0', 3);
    for (const [a, b] of [[[-w * .34, -h * .14], [-w * .08, h * .16]], [[w * .3, h * .3], [w * .06, h * .06]]]) {
      const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
      line(g, [a, [(a[0] + b[0]) / 2, a[1]], b], '#a8231c', 6);
      poly(g, [[b[0] + Math.cos(ang) * 12, b[1] + Math.sin(ang) * 12], [b[0] + Math.cos(ang + 2.4) * 13, b[1] + Math.sin(ang + 2.4) * 13], [b[0] + Math.cos(ang - 2.4) * 13, b[1] + Math.sin(ang - 2.4) * 13]], '#a8231c');
    }
    for (let i = 0; i < 9; i++) { const x = (rand() - .5) * w * .8, y = (rand() - .3) * h * .6; oval(g, x + 2, y + 3, 5, 5, 'rgba(0,0,0,.35)'); oval(g, x, y, 5, 5, ['#c62828', '#1f4f9a', '#e0a82e'][i % 3]); }
    g.restore();
    box(g, -w * .34, -h / 2 + 7, w * .68, 27, '#efe4c2'); text(g, title, 0, -h / 2 + 21, 20, '#3b2c14', w * .62);
    const [cx, cy] = [w / 2 - 28, h / 2 - 28];
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; poly(g, [[cx + Math.sin(a) * 22, cy - Math.cos(a) * 22], [cx + Math.sin(a + 1.57) * 5, cy - Math.cos(a + 1.57) * 5], [cx, cy], [cx + Math.sin(a - 1.57) * 5, cy - Math.cos(a - 1.57) * 5]], '#4a3618'); }
  }
  function slate(g, w, h, title, rows) {
    frame(g, w, h, '#24322b');
    text(g, title, 0, -h / 2 + 24, 24, '#f2f2e8', w - 20);
    line(g, [[-w * .4, -h / 2 + 41], [w * .4, -h / 2 + 41]], 'rgba(240,240,230,.7)', 2);
    rows.forEach((row, i) => {
      const y = -h / 2 + 64 + i * 29;
      g.textAlign = 'left'; g.font = `500 19px ${FONT}`; g.fillStyle = '#e8ecdf'; g.fillText(row, -w / 2 + 16, y, w * .55);
      for (let n = 0; n < 2 + ((i * 3) % 6); n++) { const x = w * .14 + n * 11 + Math.floor(n / 5) * 8; line(g, n % 5 === 4 ? [[x - 46, y + 8], [x - 2, y - 8]] : [[x, y - 9], [x - 2, y + 9]], '#e8ecdf', 2); }
    });
    box(g, -w / 2, h / 2 - 7, w, 7, '#8a6a40'); box(g, -30, h / 2 - 11, 20, 5, '#fff'); box(g, 6, h / 2 - 11, 14, 5, '#f0d070');
  }
  function pigeonholes(g, w, h, rand) {
    frame(g, w, h, '#7d5a32');
    const cw = w / 6, ch = h / 4;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const x = -w / 2 + i * cw, y = -h / 2 + j * ch;
      box(g, x + 3, y + 3, cw - 6, ch - 6, '#2a1a0c');
      for (let n = 0; n < 1 + rand() * 4; n++) {
        g.save(); g.translate(x + cw / 2 + (rand() - .5) * 6, y + ch - 9 - n * 6); g.rotate((rand() - .5) * .22);
        box(g, -cw * .36, -11, cw * .72, 16, ['#f0e8d0', '#e0d0a8', '#cfd8e0'][Math.floor(rand() * 3)]);
        box(g, cw * .2, -9, 6, 6, '#b03a30'); g.restore();
      }
      box(g, x + cw * .3, y + ch - 7, cw * .4, 6, '#e8dcb8');
    }
  }
  function pegboard(g, w, h) {
    frame(g, w, h, '#a88558');
    for (let x = -w / 2 + 10; x < w / 2; x += 16) for (let y = -h / 2 + 10; y < h / 2; y += 16) oval(g, x, y, 2, 2, '#4a3418');
    shadow(g, true);
    shadow(g, false); if (hung) hung.things.push([hung.x, hung.y, 'tools', 0]);
    for (const [x, y, w, h] of [[-90, -40, 14, 96], [44, -58, 12, 120], [75, -52, 12, 116]]) box(g, x + 3, y + 8, w, h, 'rgba(40,24,8,.35)');
    shadow(g, true);
    poly(g, [[-52, -58], [6, -10], [-8, 8], [-52, -34]], '#c6ccd2'); box(g, -64, -70, 26, 26, '#8a4a1e'); // saw
    for (let i = 0; i < 9; i++) poly(g, [[-52 + i * 4.9, -34 + i * 4.7], [-50 + i * 4.9, -26 + i * 4.7], [-47 + i * 4.9, -29 + i * 4.7]], '#8a9096');
    shadow(g, false);
  }
  function helmet(g, kind) {
    g.save(); g.translate(0, -50); peg(g); g.restore();
    shadow(g, true);
    if (kind === 'brodie') {
      line(g, [[-44, 16], [0, -46], [44, 16]], '#3a2a16', 3);
      oval(g, 0, 20, 66, 19, '#5d5a36'); oval(g, 0, 15, 40, 30, '#6d6a40', Math.PI, TAU); ring(g, 0, 19, 64, 17, '#43412a', 3);
    } else if (kind === 'flight') {
      path(g, 'M-42 24C-48 -22 -20 -44 2 -44S48 -20 44 24L30 40L20 8H-18L-28 40Z', '#6a4424');
      line(g, [[-44, -8], [44, -8]], '#2a1a0c', 9);
      for (const x of [-19, 19]) { oval(g, x, -8, 17, 13, '#c9a44c'); oval(g, x, -8, 12, 9, '#7ab0c8'); oval(g, x - 4, -11, 4, 3, '#fff'); }
    } else if (kind === 'deck') {
      oval(g, 0, 12, 46, 50, '#e9eaec', Math.PI * .88, Math.PI * 2.12);
      oval(g, 0, 4, 36, 24, '#1a2330'); oval(g, -12, -3, 12, 7, 'rgba(160,200,235,.55)');
      box(g, -46, 16, 92, 9, '#c9a44c'); path(g, 'M-6 -36h12l-2 12h-8Z', '#1b1b1f');
    } else {
      const color = kind === 'hard' ? '#aab06a' : '#5a5f38';
      oval(g, 0, 18, 56, 55, color, Math.PI, TAU); box(g, -60, 14, 120, 10, shade('#5a5f38', -.25));
      if (kind === 'net') {
        g.save(); g.beginPath(); g.ellipse(0, 18, 56, 55, 0, Math.PI, TAU); g.clip();
        for (let i = -130; i < 130; i += 14) { line(g, [[i, 20], [i + 60, -40]], 'rgba(30,24,8,.7)', 1.5); line(g, [[i, 20], [i - 60, -40]], 'rgba(30,24,8,.7)', 1.5); }
        g.restore();
      }
      oval(g, -20, -12, 10, 16, 'rgba(255,255,230,.2)');
      line(g, [[-50, 24], [-30, 52], [-8, 62]], '#8a7a4a', 6); line(g, [[50, 24], [34, 48]], '#8a7a4a', 6);
    }
    shadow(g, false);
  }
  function parachute(g) {
    const gores = 8, r = 92;
    shadow(g, true);
    for (let i = 0; i < gores; i++) {
      const a = Math.PI + (i * Math.PI) / gores, b = a + Math.PI / gores, m = (a + b) / 2;
      g.fillStyle = i % 2 ? '#d9d6c2' : '#eeecdb';
      g.beginPath(); g.moveTo(0, -72); g.quadraticCurveTo(Math.cos(a) * r, -72 + Math.sin(a) * 24, Math.cos(a) * r, -12 - Math.abs(Math.cos(a)) * 0);
      g.quadraticCurveTo(Math.cos(m) * r, -28, Math.cos(b) * r, -12); g.quadraticCurveTo(Math.cos(b) * r, -72 + Math.sin(b) * 24, 0, -72); g.fill();
    }
    shadow(g, false);
    for (let i = 0; i <= gores; i++) line(g, [[Math.cos(Math.PI + (i * Math.PI) / gores) * r, -12], [0, 66]], '#e6e2cc', 1.6);
    box(g, -13, 60, 26, 14, '#6a6438'); line(g, [[-9, 72], [-14, 92]], '#6a6438', 6); line(g, [[9, 72], [14, 92]], '#6a6438', 6);
  }
  function propeller(g) {
    shadow(g, true);
    for (const k of [-1, 1]) {
      path(g, `M-7 0C${-20} ${k * 30} -17 ${k * 70} 0 ${k * 96}C13 ${k * 72} 12 ${k * 30} 7 0Z`, '#8a5524');
      line(g, [[0, k * 12], [-2, k * 82]], '#5a3212', 2.5);
      box(g, -8, k > 0 ? 70 : -80, 16, 9, '#e0c060');
    }
    oval(g, 0, 0, 18, 18, '#c9a44c'); oval(g, 0, 0, 7, 7, '#6a5420');
    shadow(g, false);
  }
  function cornet(g) {
    g.save(); g.translate(0, -52); peg(g); g.restore();
    line(g, [[0, -50], [-30, -8]], '#3a2410', 2); line(g, [[0, -50], [34, -8]], '#3a2410', 2);
    shadow(g, true);
    line(g, [[-62, -6], [40, -6]], '#d8b04a', 9); line(g, [[-40, -6], [-46, 20], [22, 20], [30, -6]], '#c99c38', 8);
    path(g, 'M36 -12C52 -13 62 -26 72 -34V22C62 14 52 0 36 0Z', '#e8c460'); oval(g, 72, -6, 6, 28, '#8a6a20');
    for (const x of [-22, -6, 10]) { box(g, x, -28, 9, 42, '#e8c460'); oval(g, x + 4.5, -31, 7, 4, '#fff0c0'); }
    box(g, -72, -10, 12, 8, '#f4e0a0');
    shadow(g, false);
  }
  function snare(g) {
    shadow(g, true);
    oval(g, 0, 30, 54, 15, '#a8242c'); box(g, -54, -12, 108, 42, '#b92a32'); oval(g, 0, -12, 54, 15, '#efe6cc'); ring(g, 0, -12, 54, 15, '#c9a44c', 5); ring(g, 0, 30, 54, 15, '#c9a44c', 5, 0, Math.PI);
    for (let x = -46; x <= 46; x += 23) line(g, [[x, -4], [x + 11, 32], [x + 23, -4]], '#efe6cc', 2);
    line(g, [[-50, -46], [20, -14]], '#d8b070', 5); line(g, [[50, -46], [-20, -14]], '#d8b070', 5);
    shadow(g, false);
    box(g, -74, 45, 148, 11, '#6f4a22');
  }
  function gramophone(g) {
    shadow(g, true);
    box(g, -52, 30, 90, 40, '#6a3a18'); box(g, -52, 30, 90, 6, '#b88a40'); oval(g, -8, 30, 36, 8, '#17151a'); oval(g, -8, 30, 9, 2.5, '#c9a44c');
    line(g, [[24, 28], [26, -6], [0, -18]], '#c9a44c', 7);
    path(g, 'M6 -22C-20 -34 -40 -62 -78 -68C-90 -40 -70 6 -38 10C-22 0 -10 -8 6 -12Z', '#d4a843');
    oval(g, -58, -30, 24, 40, '#7a5a1a'); ring(g, -58, -30, 24, 40, '#f0d070', 4);
    line(g, [[40, 46], [62, 46], [62, 34]], '#c9a44c', 4);
    shadow(g, false);
    box(g, -80, 70, 160, 11, '#6f4a22');
  }
  function uke(g) {
    g.save(); g.translate(0, -92); peg(g); g.restore();
    g.save(); g.rotate(-.12); shadow(g, true);
    oval(g, 0, 40, 38, 40, '#b9752e'); oval(g, 0, -4, 28, 28, '#b9752e'); shadow(g, false);
    oval(g, 0, 20, 14, 14, '#2a1608'); ring(g, 0, 20, 18, 18, '#e8d0a0', 3);
    box(g, -8, -74, 16, 76, '#4a2a10'); box(g, -13, -90, 26, 20, '#7a4a1c'); box(g, -18, 52, 36, 7, '#2a1608');
    for (const x of [-5, -1.7, 1.7, 5]) line(g, [[x, -82], [x, 55]], '#f4ead0', 1);
    for (let y = -62; y < -6; y += 11) box(g, -8, y, 16, 2, '#c9a44c');
    g.restore();
  }
  function dice(g) {
    frame(g, 118, 132, '#23506b');
    const die = (x, y, a, pips) => {
      g.save(); g.translate(x, y); g.rotate(a); shadow(g, true); box(g, -24, -24, 48, 48, '#f6f1e2'); shadow(g, false);
      for (const [px, py] of pips) oval(g, px * 13, py * 13, 5, 5, '#1a1a1a');
      g.restore();
    };
    die(-18, -18, -.3, [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]]); die(20, 16, .25, [[-1, -1], [1, 1]]);
    text(g, 'SEVEN', 0, 52, 17, GOLD, 100);
  }
  function clock(g) {
    if (hung) hung.things.push([hung.x, hung.y, 'clock', 0]);
    shadow(g, true); oval(g, 0, 0, 56, 56, '#7a5220'); shadow(g, false);
    oval(g, 0, 0, 47, 47, '#f4efdc'); ring(g, 0, 0, 52, 52, GOLD, 4);
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; line(g, [[Math.sin(a) * 37, -Math.cos(a) * 37], [Math.sin(a) * 43, -Math.cos(a) * 43]], '#222', i % 3 ? 2 : 5); }
    line(g, [[0, 0], [-21, -13]], '#111', 5); line(g, [[0, 0], [7, -34]], '#111', 3.5); oval(g, 0, 0, 4, 4, '#a8231c');
  }
  function lifeRing(g) {
    g.save(); g.translate(0, -68); peg(g); g.restore();
    shadow(g, true); ring(g, 0, 0, 50, 50, '#f4f4ee', 27); shadow(g, false);
    for (const a of [0, 1.57, 3.14, 4.71]) ring(g, 0, 0, 50, 50, '#c8342c', 27, a + .55, a + 1.02);
    ring(g, 0, 0, 66, 66, '#d8c9a0', 3); text(g, 'USCG', 0, -50, 17, '#1d2e55', 70);
  }
  function rope(g) {
    g.save(); g.translate(0, -52); peg(g); g.restore();
    shadow(g, true);
    for (let i = 0; i < 6; i++) ring(g, (i % 3) * 3 - 3, i * 4, 36 - i, 46, i % 2 ? '#b99b62' : '#c9ad74', 7);
    line(g, [[20, 40], [30, 72], [24, 88]], '#c9ad74', 7);
    shadow(g, false);
  }
  function skis(g) {
    shadow(g, true);
    for (const k of [-1, 1]) {
      g.save(); g.rotate(k * .42);
      path(g, 'M-7 -124Q0 -142 7 -124L8 112H-8Z', k > 0 ? '#e8e2cc' : '#ddd5bb');
      box(g, -9, -8, 18, 22, '#3a2a18'); line(g, [[0, -108], [0, 100]], 'rgba(120,90,40,.5)', 2);
      g.restore();
    }
    for (const k of [-1, 1]) { line(g, [[k * 74, -70], [k * -22, 96]], '#8a6a3a', 4); ring(g, k * -10, 76, 11, 11, '#4a3418', 3); }
    for (const x of [-104, 104]) {
      ring(g, x, 8, 28, 62, '#7a4a1e', 7);
      for (let y = -36; y <= 52; y += 15) line(g, [[x - 24, y], [x + 24, y + 9]], '#d8c090', 2);
      for (let i = -18; i <= 18; i += 12) line(g, [[x + i, -40], [x + i, 56]], '#d8c090', 1.5);
    }
    shadow(g, false);
  }
  function caps(g) {
    box(g, -98, -40, 196, 14, '#5a3a1c');
    for (const x of [-62, 0, 62]) {
      g.save(); g.translate(x, -32); peg(g); shadow(g, true);
      oval(g, 0, 30, 28, 28, '#b0242c', Math.PI, TAU); oval(g, 14, 31, 28, 7, '#8a1a22'); oval(g, 0, 3, 4, 3, '#6a1018'); shadow(g, false);
      line(g, [[0, 3], [0, 28]], 'rgba(0,0,0,.3)', 1.5); g.restore();
    }
    g.save(); g.rotate(-.1); shadow(g, true); path(g, 'M-92 42L-60 40L60 33Q94 34 92 45Q92 55 60 53L-60 48L-92 50Z', '#d2a05c'); oval(g, -92, 46, 6, 8, '#8a5a24'); shadow(g, false); g.restore();
  }
  function pirate(g, w, h) {
    frame(g, w, h, '#101216', '#3a3f46');
    for (const k of [-1, 1]) {
      line(g, [[-w * .3, k * h * .26], [w * .3, -k * h * .26]], '#f2f0e6', 13);
      for (const s of [-1, 1]) for (const d of [-6, 6]) oval(g, s * w * .3 + d * .4, -s * k * h * .26 + d, 8, 8, '#f2f0e6');
    }
    oval(g, 0, -10, 40, 36, '#f7f5ec'); box(g, -23, 12, 46, 26, '#f7f5ec');
    for (const x of [-16, 16]) oval(g, x, -8, 11, 12, '#101216');
    poly(g, [[0, 6], [-7, 18], [7, 18]], '#101216'); for (let x = -15; x <= 15; x += 10) line(g, [[x, 27], [x, 37]], '#101216', 2.5);
  }
  function trenchTools(g) {
    frame(g, 156, 204, '#cdbb92');
    if (hung) hung.things.push([hung.x, hung.y, 'trench', 0]);
    g.save(); g.translate(5, 12); for (const k of [-1, 1]) line(g, [[k * 42, -62], [k * -36, 58]], 'rgba(40,24,8,.35)', 12); g.restore();
    shadow(g, true);
    for (let i = 0; i < 3; i++) ring(g, 0, 26, 56 - i * 9, 26 - i * 4, '#5a564c', 3);
    for (let a = 0; a < TAU; a += .5) { const x = Math.cos(a) * 56, y = 26 + Math.sin(a) * 26; line(g, [[x - 6, y - 6], [x + 6, y + 6]], '#5a564c', 2.5); line(g, [[x + 6, y - 6], [x - 6, y + 6]], '#5a564c', 2.5); }
    shadow(g, false);
  }
  function skiPoster(g) {
    frame(g, 150, 176, '#9cc4e4');
    poly(g, [[-75, 34], [-30, -30], [2, 8], [34, -44], [75, 22], [75, 88], [-75, 88]], '#5f7a99');
    poly(g, [[34, -44], [20, -22], [32, -26], [40, -16], [48, -25]], '#f7fbff');
    poly(g, [[-75, 40], [75, 12], [75, 88], [-75, 88]], '#f2f6fb');
    oval(g, -6, 2, 9, 9, '#c98a60'); poly(g, [[-18, 12], [6, 10], [10, 40], [-12, 42]], '#e9eef4'); line(g, [[-12, 40], [-24, 58]], '#2a3a4a', 7); line(g, [[6, 40], [8, 58]], '#2a3a4a', 7);
    line(g, [[-46, 66], [34, 56]], '#4a2a12', 5); line(g, [[-6, 20], [28, 30], [40, 62]], '#3a2410', 3);
    box(g, -75, 58, 150, 30, '#24466b'); text(g, 'SKI TROOPERS', 0, 73, 22, '#fbf3d8', 140);
  }
  function netting(g, w, h, rand) {
    for (let i = -w; i < w; i += 22) { line(g, [[i, -h / 2], [i + h * .7, h / 2]], 'rgba(40,34,14,.8)', 2); line(g, [[i, -h / 2], [i - h * .7, h / 2]], 'rgba(40,34,14,.8)', 2); }
    for (let i = 0; i < 170; i++) oval(g, (rand() - .5) * w, -h / 2 + rand() * rand() * h, 7 + rand() * 9, 4 + rand() * 5, ['#3f4a1f', '#5c5a26', '#6a4a24'][i % 3]);
  }
  function parcels(g, rand) {
    for (const y of [-8, 62]) {
      for (let x = -92; x < 70;) {
        const w = 30 + rand() * 26, h = 24 + rand() * 32;
        shadow(g, true); box(g, x, y - h, w, h, shade('#b08a56', (rand() - .5) * .35)); shadow(g, false);
        line(g, [[x + w / 2, y - h], [x + w / 2, y]], '#5a4020', 2); line(g, [[x, y - h / 2], [x + w, y - h / 2]], '#5a4020', 2);
        box(g, x + 5, y - h + 5, w * .34, 9, '#f2ead2');
        x += w + 5;
      }
      box(g, -104, y, 208, 10, '#6f4a22');
    }
  }
  function bulldog(g) {
    frame(g, 126, 138, '#c9b790');
    for (const k of [-1, 1]) poly(g, [[k * 30, -34], [k * 56, -40], [k * 46, -6]], '#8a6238');
    oval(g, 0, -4, 43, 40, '#d8bd92'); oval(g, -20, -16, 20, 18, '#a87a48');
    for (const k of [-1, 1]) { oval(g, k * 24, 20, 22, 20, '#e8d4b0'); oval(g, k * 17, -12, 7, 7, '#241608'); oval(g, k * 17 - 2, -14, 2, 2, '#fff'); }
    oval(g, 0, 16, 18, 12, '#efe0c0'); oval(g, 0, 6, 12, 8, '#1c1008');
    line(g, [[0, 14], [0, 25]], '#3a2410', 2.5); line(g, [[-24, 36], [0, 26], [24, 36]], '#3a2410', 3);
    for (const x of [-12, 12]) box(g, x - 3, 29, 6, 8, '#fffaf0');
    line(g, [[-36, 50], [36, 50]], '#7a1d1d', 10); oval(g, 0, 56, 6, 6, GOLD);
    text(g, 'DEVIL DOG', 0, -56, 15, '#3b2c14', 110);
  }
  function radio(g) {
    line(g, [[32, -30], [52, -104]], '#1c1c18', 3);
    shadow(g, true); box(g, -56, -30, 112, 82, '#4f5434'); shadow(g, false);
    box(g, -48, -22, 56, 30, '#1b1d14'); line(g, [[-42, -6], [-34, -12], [-26, -2], [-18, -10], [0, -7]], '#8ee060', 2);
    for (const x of [24, 43]) { oval(g, x, -8, 8, 8, '#17170f'); line(g, [[x, -8], [x + 5, -13]], '#ddd', 2); }
    for (let y = 18; y < 46; y += 6) box(g, -46, y, 52, 3, '#24261a');
    ring(g, 36, 30, 16, 14, '#17170f', 7, -.3, 3.6);
    box(g, -76, 52, 152, 11, '#6f4a22');
  }
  function iceAxe(g) {
    g.save(); g.translate(-28, -66); peg(g); g.restore();
    shadow(g, true);
    line(g, [[-28, -60], [-28, 66]], '#9a6a32', 8); line(g, [[-58, -54], [-28, -64], [6, -52]], '#aab2ba', 9); poly(g, [[-33, 66], [-23, 66], [-28, 86]], '#aab2ba');
    shadow(g, false);
    g.save(); g.translate(34, 14); rope(g); g.restore();
  }
  function statusBoard(g, w, h) {
    frame(g, w, h, '#eef0f2', '#4a525a');
    box(g, -w / 2, -h / 2, w, 36, '#1d2632'); text(g, 'FLIGHT SCHEDULE', 0, -h / 2 + 18, 23, '#fff', w - 20);
    ['BONES 101', 'BONES 103', 'BONES 107', 'BONES 110', 'BONES 112'].forEach((s, i) => {
      const y = -h / 2 + 56 + i * 29;
      g.textAlign = 'left'; g.font = `600 18px ${FONT}`; g.fillStyle = '#1d2632'; g.fillText(s, -w / 2 + 12, y, w * .4);
      line(g, [[-w / 2 + 6, y + 14], [w / 2 - 6, y + 14]], '#9aa4ae', 1.5);
      for (let n = 0; n < 4; n++) box(g, -w * .02 + n * 36, y - 9, 28, 17, ['#2e8b57', '#e0a82e', '#c0392b', '#2f6db0'][(i + n * 2) % 4]);
    });
  }
  function blueprint(g, w, h) {
    frame(g, w, h, '#1f548f');
    for (let x = -w / 2; x < w / 2; x += 16) line(g, [[x, -h / 2], [x, h / 2]], 'rgba(255,255,255,.14)', 1);
    for (let y = -h / 2; y < h / 2; y += 16) line(g, [[-w / 2, y], [w / 2, y]], 'rgba(255,255,255,.14)', 1);
    const ink = '#e8f2ff';
    ring(g, 0, 40, 96, 90, ink, 3, Math.PI, TAU); ring(g, 0, 40, 84, 78, ink, 1.5, Math.PI, TAU); line(g, [[-108, 40], [108, 40]], ink, 3);
    for (const [x, y, ww, hh] of [[-18, -2, 36, 42], [-62, 2, 24, 20], [38, 2, 24, 20]]) line(g, [[x, y], [x + ww, y], [x + ww, y + hh], [x, y + hh], [x, y]], ink, 2);
    line(g, [[-96, 56], [96, 56]], ink, 1.5); for (const x of [-96, 96]) line(g, [[x, 48], [x, 64]], ink, 1.5);
    text(g, "20'", 0, 66, 15, ink, 60); text(g, 'QUONSET HUT', 0, -h / 2 + 22, 24, ink, w - 30);
  }
  function mailPoster(g) {
    frame(g, 112, 140, '#efe4c4');
    text(g, 'WRITE', 0, -48, 30, '#8f1d1d', 100); text(g, 'HOME', 0, -19, 30, '#8f1d1d', 100);
    box(g, -36, 2, 72, 46, '#fbf6e4'); line(g, [[-36, 2], [0, 28], [36, 2]], '#6a5a38', 2.5); line(g, [[-36, 2], [36, 2], [36, 48], [-36, 48], [-36, 2]], '#6a5a38', 2);
    box(g, 16, 30, 14, 12, '#1f4f9a'); text(g, 'V-MAIL', 0, 61, 15, '#24466b', 90);
  }

  // ---------- what hangs on the walls ----------
  // Anything made once for each renderer and kept.
  const made = (r, key, fn) => { const parts = turnedParts(r); return parts[key] || (parts[key] = fn()); };
  const cord = (r, color, points, rad = .012, shine = .1) => r.sweep(color, points.map(p => [...p, rad]), shine, { per: 4 });
  const loop = (rx, ry, z, rad, from = 0, to = TAU, x = 0, y = 0, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, z, rad]; });
  // A surface from fn(u, v), its normals worked out from the points beside each point. flip turns them round.
  const sheet = (r, fn, nu, nv, flip = 1) => r.mesh((u, v) => {
    const e = .004, a = fn(Math.min(1, u + e), v), b = fn(Math.max(0, u - e), v), c = fn(u, Math.min(1, v + e)), d = fn(u, Math.max(0, v - e));
    const p = a.map((x, i) => x - b[i]), q = c.map((x, i) => x - d[i]);
    const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], len = (Math.hypot(...n) || 1) * flip;
    return [fn(u, v), n.map(x => x / len)];
  }, nu, nv);

  // The moulding round a picture w by h centimetres, mitred at the corners: the wood, or the gilt lip inside it.
  function moulding(r, w, h, lip) {
    return made(r, 'frame' + lip + w + 'x' + h, () => {
      const W = w / 200 + (lip ? .035 : .11), H = h / 200 + (lip ? .035 : .11); // [in from the edge, out from the wall]
      const profile = lip ? [[0, 0], [0, .06], [.012, .068], [.026, .06], [.036, .03], [.036, 0]] : [[0, 0], [0, .055], [.014, .085], [.04, .098], [.062, .09], [.074, .066], [.084, .062], [.084, 0]], n = profile.length - 1;
      return r.mesh((u, v) => {
        const i = Math.round(u * 7), side = i >> 1, [cx, cy] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][(side + (i & 1)) % 4], [ox, oy] = [[0, 1], [1, 0], [0, -1], [-1, 0]][side];
        const j = Math.round(v * n), [inset, out] = profile[j], a = profile[Math.max(0, j - 1)], b = profile[Math.min(n, j + 1)], rise = b[1] - a[1], run = b[0] - a[0], len = Math.hypot(rise, run) || 1;
        return [[cx * (W - inset), cy * (H - inset), out], [ox * rise / len, oy * rise / len, run / len]];
      }, 7, n);
    });
  }

  const HELMETS = {
    steel: [[.001, .4], [.1, .392], [.2, .355], [.29, .28], [.35, .17], [.375, .06], [.385, 0], [.42, -.05], [.425, -.065], [.405, -.06], [.36, 0]],
    brodie: [[.001, .25], [.1, .245], [.2, .215], [.27, .15], [.3, .07], [.33, .03], [.42, .005], [.5, -.03], [.505, -.042], [.42, -.012], [.3, .03]],
  };
  const shelf = (r, w, d, y, color = '#6f4a22') => {
    BLOCK(r, color, 0, y, d / 2, w, .08, d, 0, .3); BLOCK(r, '#4a3018', 0, y - .11, .04, w * .86, .14, .08, 0, .2);
    for (const x of [-w * .36, w * .36]) r.limb('#4a3018', [x, y - .3, .05], [x, y - .05, d * .72], .03);
  };
  // A rope hung up in loops, bound together at the top.
  const coiled = (r, x, y, rx, ry, turns) => {
    for (let i = 0; i < turns; i++) { const n = (i * 3) % turns, k = 1 - n * .062; r.draw('rim', ['#c9ad74', '#b2935a', '#bfa169'][i % 3], [x + ((i * 5) % 3 - 1) * .012, y + n * .024, .07 + ((i * 2) % 3) * .05], [rx * k, ry * k, .9 * rx / .3], 0, ((i * 3) % 5 - 2) * .025, .08, { pattern: 1 }); }
    for (let i = -2; i <= 2; i++) r.draw('ring', '#a68850', [x + i * .034, y + ry * .88, .12], [.1, .1, .25], 0, 0, .08, { pattern: 1, ry: UP });
  };
  // A wooden ski, its tip curving up toward +z.
  const ski = r => made(r, 'ski', () => sheet(r, (u, v) => {
    const a = u * TAU, y = -1.12 + 2.4 * v, t = Math.max(0, (y - .88) / .4), w = (.078 - .012 * Math.cos(Math.min(1, (y + 1.12) / 2) * TAU)) * Math.sqrt(Math.max(0, 1 - t ** 3)) * Math.min(1, .5 + v * 20);
    return [Math.cos(a) * w, y, .2 * t * t + Math.sin(a) * .02];
  }, 16, 48, -1));
  const hook = (r, y, out = .2) => { r.draw('blob', '#3a2410', [0, y, .01], [.085, .085, .035], 0, 0, .3); r.limb(BRASS, [0, y, .03], [0, y + .03, out], .022); r.draw('blob', BRASS, [0, y + .04, out], [.035, .035, .035], 0, 0, .8); };

  const HUNG = {
    // A helmet on a bracket, tipped forward a little.
    helmet(r, tex, t, kind) {
      BLOCK(r, '#4a2c14', 0, -.08, .035, .22, .46, .07, 0, .3); r.limb('#4a2c14', [0, -.06, .05], [0, .02, .46], .045);
      if (kind === 'flight') {
        const hide = '#6a4424', at = [0, .05, .42];
        r.draw('ball', hide, at, [.33, .37, .35], 0, 0, .3); r.draw('rim', '#4a2c14', at, [.355, .375, .35], 0, 0, .3, { ry: UP });
        for (const k of [-1, 1]) {
          r.draw('ball', '#4a2c14', [k * .31, -.04, .44], [.08, .15, .14], 0, 0, .35);
          r.sweep(hide, [[k * .29, -.02, .5, .09], [k * .27, -.24, .56, .07], [k * .17, -.42, .58, .035], [k * .1, -.54, .56, .018]], .25);
          r.draw('disc', '#7ab0c8', [k * .14, .2, .8], [.115, 1, .095], UP, 0, .95, { ry: k * .3 }); r.draw('ring', BRASS, [k * .14, .2, .8], [.12, .1, .35], 0, 0, .9, { ry: k * .3 });
        }
        r.draw('blob', BRASS, [0, .2, .815], [.04, .025, .02], 0, 0, .8); r.draw('rim', '#1f1710', [0, .2, .42], [.315, .325, .9], UP, 0, .2);
      } else if (kind === 'deck') {
        const at = [0, .06, .45];
        r.draw('ball', '#eceef0', at, [.36, .4, .41], 0, 0, .7); r.draw('ball', '#101823', [0, .07, .61], [.325, .2, .33], 0, 0, .95); r.draw('rim', '#c9a44c', at, [.415, .41, .5], 0, 0, .6, { ry: UP });
        for (const k of [-1, 1]) { r.draw('ball', '#d4d8dc', [k * .32, -.08, .45], [.09, .16, .16], 0, 0, .5); r.draw('blob', '#1b1b1f', [k * .345, .12, .6], [.03, .05, .05], 0, 0, .5); }
        r.sweep('#1b1b1f', [[-.3, -.18, .52, .025], [-.18, -.36, .62, .025], [.1, -.38, .64, .025], [.3, -.18, .52, .025]], .2);
      } else {
        const dish = kind === 'brodie', net = kind === 'net' && tex.helmetNet, lean = dish ? .75 : .28;
        r.draw(made(r, 'helmet' + (dish ? 'brodie' : 'steel'), () => r.lathe(HELMETS[dish ? 'brodie' : 'steel'], 64)), net ? '#fff' : { brodie: '#686437', hard: '#b3b56c' }[kind] || '#565c34', [0, dish ? .02 : .04, .48], [1, 1, dish ? 1 : 1.12], lean, 0, net ? .06 : .3, net ? { tex: net } : {});
        r.sweep('#8a7a4a', dish ? [[-.3, .0, .5, .014], [-.2, -.34, .5, .014], [0, -.48, .5, .014], [.2, -.34, .5, .014], [.3, 0, .5, .014]] : [[-.37, -.02, .5, .016], [-.28, -.27, .6, .016], [-.07, -.4, .64, .016], [.16, -.35, .62, .016], [.37, -.02, .5, .016]], .1);
      }
    },
    propeller(r) {
      const blade = (y0, y1, pad) => r.mesh((u, v) => {
        const a = u * TAU, y = y0 + (y1 - y0) * v, q = Math.min(1, Math.abs(y) / .98), tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (q - .86) / .14) ** 2));
        const w = (.05 + .1 * Math.sin(Math.PI * Math.min(1, .08 + q * .8))) * tip + pad, thick = .055 * (1 - .72 * q) * tip + pad, tw = Math.sign(y) * Math.min(1, q / .2) * (.8 - .5 * q);
        const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tw), st = Math.sin(tw), nx = c * thick, nz = s * w, len = Math.hypot(nx, nz) || 1;
        return [[c * w * ct - s * thick * st, y, .15 + c * w * st + s * thick * ct], [(nx * ct - nz * st) / len, 0, (nx * st + nz * ct) / len]];
      }, 28, 40);
      r.draw(made(r, 'blades', () => blade(-.98, .98, 0)), '#8a5524', [0, 0, 0], [1, 1, 1], 0, 0, .6);
      for (const k of [-1, 1]) r.draw(made(r, 'tip' + k, () => blade(k * .74, k * .982, .004)), '#d8ac50', [0, 0, 0], [1, 1, 1], 0, 0, .8);
      r.draw('tube', BRASS, [0, 0, .12], [.17, .22, .17], UP, 0, .8); r.draw('disc', BRASS, [0, 0, .231], [.17, 1, .17], UP, 0, .8); r.draw('disc', '#4a3812', [0, 0, .235], [.05, 1, .05], UP, 0, .3);
      for (let i = 0; i < 6; i++) r.draw('blob', '#6a5420', [Math.cos(i * 1.047) * .11, Math.sin(i * 1.047) * .11, .236], [.02, .02, .014], 0, 0, .7);
    },
    parachute(r) {
      const gores = 8, skirt = .9;
      const point = (u, v) => { const a = Math.PI * u, s = Math.sin(v * UP), b = Math.abs(Math.sin(u * gores * Math.PI)); return [Math.cos(a) * s * skirt * (1 + .05 * b), .3 + .62 * Math.cos(v * UP) + .07 * v * v * b, .03 + .34 * Math.sin(a) * s * (1 + .12 * b)]; };
      hook(r, .94, .1);
      r.draw(made(r, 'canopy', () => sheet(r, point, gores * 10, 16)), '#e6e1cb', [0, 0, 0], [1, 1, 1], 0, 0, .12, { pattern: 1 });
      for (let i = 0; i <= gores; i++) { const a = (Math.PI * i) / gores; cord(r, '#d8d2b6', [[Math.cos(a) * skirt, .3, .03 + .34 * Math.sin(a)], [Math.cos(a) * .42, -.2, .1 + .12 * Math.sin(a)], [(i - gores / 2) * .012, -.66, .13]], .009); }
      BLOCK(r, '#5d5a34', 0, -.74, .14, .34, .22, .16, 0, .15); for (const k of [-1, 1]) r.sweep('#6a6438', [[k * .1, -.66, .16, .022], [k * .17, -.84, .18, .022], [k * .08, -1, .14, .022]], .1); r.draw('ring', '#a8adb2', [0, -.74, .23], [.05, .05, .3], 0, 0, .8);
    },
    cornet(r) {
      const gold = '#dfb450';
      hook(r, .5, .14); cord(r, '#3a2410', [[0, .5, .12], [-.14, .3, .14], [-.3, .09, .14]]); cord(r, '#3a2410', [[0, .5, .12], [.16, .3, .14], [.34, .11, .14]]);
      r.sweep(gold, [[.69, .06, .14, .25], [.64, .06, .14, .17], [.54, .06, .14, .095], [.36, .06, .14, .05], [.1, .06, .14, .032], [-.3, .06, .14, .026], [-.6, .06, .14, .024]], .9, { cuff: true });
      r.sweep(gold, [[-.42, .05, .15, .024], [-.52, -.02, .15, .024], [-.5, -.17, .15, .024], [-.36, -.21, .15, .024], [0, -.21, .15, .024], [.2, -.2, .15, .024], [.28, -.1, .15, .024], [.22, .04, .15, .024]], .9);
      r.sweep('#f0d890', [[-.6, .06, .14, .024], [-.67, .06, .14, .022], [-.74, .06, .14, .048]], .9);
      for (const x of [-.2, -.05, .1]) { ROD(r, '#e9c566', x, -.06, .16, .055, .36, .9); ROD(r, '#c99c38', x, .15, .16, .018, .1, .9); r.draw('blob', '#f4e4b0', [x, .2, .16], [.042, .016, .042], 0, 0, .8); r.draw('blob', '#c99c38', [x, -.24, .16], [.055, .03, .055], 0, 0, .9); }
    },
    snare(r) {
      shelf(r, 1.3, 1.02, -.46);
      ROD(r, '#a8242c', 0, -.19, .52, .45, .42, .5); LID(r, '#efe6cc', 0, .03, .52, .45, .2);
      for (const y of [-.38, .01]) r.draw('ring', BRASS, [0, y, .52], [.455, .455, .5], UP, 0, .8);
      for (let i = 0; i < 9; i++) { const at = (n, y) => { const a = (n / 9) * Math.PI; return [Math.cos(a) * .475, y, .52 + Math.sin(a) * .475]; }; cord(r, '#efe6cc', [at(i, .0), at(i + .5, -.37), at(i + 1, .0)], .01); }
      r.sweep('#d8b070', [[-.34, .07, .36, .014], [.3, .07, .66, .024]], .3); r.sweep('#d8b070', [[.36, .07, .34, .014], [-.26, .1, .7, .024]], .3);
    },
    gramophone(r) {
      shelf(r, 1.5, .98, -.72);
      BLOCK(r, '#6a3a18', .1, -.48, .5, .86, .4, .76, 0, .5); BLOCK(r, '#8a5426', .1, -.27, .5, .92, .05, .82, 0, .5); BLOCK(r, '#c89b4a', .1, -.48, .885, .6, .03, .01, 0, .8);
      r.draw('tube', '#141317', [.1, -.225, .5], [.33, .03, .33], 0, 0, .8); LID(r, '#17151a', .1, -.208, .5, .33, .8); LID(r, '#a8242c', .1, -.206, .5, .1, .3);
      r.sweep('#dcb04a', [[-.28, .42, .8, .38], [-.18, .44, .68, .25], [-.02, .45, .5, .15], [.18, .42, .3, .085], [.38, .22, .17, .05], [.44, .04, .16, .045], [.4, -.2, .2, .04]], .9, { cuff: true }); r.draw('ball', '#4a340c', [-.03, .45, .51], [.13, .13, .1], 0, 0, .1);
      r.limb(BRASS, [.4, -.14, .2], [.22, -.17, .46], .018); r.limb('#8d969f', [.53, -.5, .5], [.68, -.5, .5], .016); r.limb('#8d969f', [.68, -.5, .5], [.68, -.38, .5], .016); r.draw('blob', '#2a1a0c', [.68, -.34, .5], [.03, .05, .03], 0, 0, .4);
    },
    uke(r) {
      const koa = '#b06c2c';
      hook(r, .92, .2);
      for (const [y, rad, wide] of [[-.38, .36, 1.06], [.0, .27, 1]]) { r.draw('tube', '#8a4f1e', [0, y, .12], [rad * wide, .16, rad], UP, 0, .6); r.draw('disc', koa, [0, y, .201], [rad * wide, 1, rad], UP, 0, .6); }
      r.draw('rim', '#e8d0a0', [0, -.2, .204], [.14, .14, .3], 0, 0, .5); r.draw('disc', '#1c0e04', [0, -.2, .206], [.125, 1, .125], UP, 0, .1);
      BLOCK(r, '#4a2a10', 0, .4, .22, .15, .84, .07, 0, .5); BLOCK(r, '#7a4a1c', 0, .88, .2, .24, .22, .06, 0, .5); BLOCK(r, '#2a1608', 0, -.52, .215, .34, .06, .03, 0, .4);
      for (let y = .1; y < .8; y += .11) BLOCK(r, '#d8b860', 0, y, .258, .15, .014, .008, 0, .8);
      for (const x of [-.05, -.017, .017, .05]) cord(r, '#f4ead0', [[x, -.52, .24], [x, .1, .272], [x, .8, .266]], .0045, .5);
      for (const k of [-1, 1]) for (const y of [.83, .94]) r.draw('blob', '#efe6cc', [k * .15, y, .2], [.035, .024, .024], 0, 0, .6);
    },
    clock(r) { // its face is painted on the wall
      r.draw('ring', '#6a4519', [0, 0, .05], [.53, .53, 1], 0, 0, .5); r.draw('ring', '#d8b050', [0, 0, .07], [.475, .475, .5], 0, 0, .9);
    },
    ring(r) {
      hook(r, .7, .24);
      r.sweep('#f1f1ea', loop(.5, .5, .17, .135, 0, TAU, 0, 0, 20), .35, { per: 3 });
      for (let i = 0; i < 4; i++) { const a = i * UP + .55; r.sweep('#c8342c', loop(.5, .5, .17, .14, a, a + .46, 0, 0, 3), .35); }
      for (let i = 0; i < 4; i++) { const a = i * UP + .78; r.sweep('#d8c9a0', Array.from({ length: 7 }, (_, n) => { const b = a + (n / 6) * UP, k = .655 + .05 * Math.sin((n / 6) * Math.PI); return [Math.cos(b) * k, Math.sin(b) * k, .17, .016]; }), .1); }
    },
    rope(r) {
      hook(r, .56, .26);
      coiled(r, 0, .0, .36, .52, 7);
      r.sweep('#c9ad74', [[.16, -.3, .2, .028], [.26, -.6, .2, .028], [.2, -.84, .16, .028]], .1, { pattern: 1 });
    },
    iceaxe(r) {
      hook(r, .62, .16);
      const x = -.3;
      r.limb('#9a6a32', [x, -.6, .12], [x, .5, .12], .036, .042); r.sweep('#aab2ba', [[x, -.6, .12, .03], [x, -.8, .12, .006]], .8);
      r.sweep('#aab2ba', [[x - .34, .4, .12, .008], [x - .2, .5, .12, .026], [x, .54, .12, .04], [x + .18, .51, .12, .036], [x + .3, .47, .12, .02]], .8); r.draw('ball', '#aab2ba', [x + .29, .47, .12], [.045, .012, .09], 0, 0, .8);
      r.sweep('#a8342c', [[x, .44, .16, .014], [x - .1, .16, .17, .014], [x, .0, .17, .014], [x + .1, .16, .17, .014], [x, .44, .16, .014]], .1);
      coiled(r, .3, -.02, .25, .44, 6); r.limb(BRASS, [.3, .37, 0], [.3, .4, .24], .022);
    },
    skis(r) {
      for (const k of [-1, 1]) {
        const a = k * .42, c = Math.cos(a), s = Math.sin(a), z = .1 + (k > 0 ? .07 : 0), at = (d, up = 0) => [-s * d, c * d, z + up];
        r.draw(ski(r), k > 0 ? '#e8e2cc' : '#dad1b4', [0, 0, z], [1, 1, 1], 0, a, .4); BLOCK(r, '#8a6a3a', 0, 0, .03, .1, .1, .06);
        r.draw('box', '#3a2a18', at(-.08, .035), [.17, .24, .05], 0, a, .3); r.draw('box', '#a8adb2', at(.07, .045), [.19, .035, .05], 0, a, .8);
        r.limb('#8a6a3a', [k * .78, .66, .06], [k * -.3, -1.02, .06], .018); r.draw('rim', '#4a3418', [k * -.24, -.92, .07], [.1, .1, .3], UP - .5, k * .5, .2);
      }
    },
    radio(r) {
      shelf(r, 1.4, .72, -.5);
      BLOCK(r, '#4f5434', 0, -.06, .36, 1.1, .8, .56, 0, .25); BLOCK(r, '#3c4024', 0, .36, .36, 1.14, .05, .6, 0, .25);
      BLOCK(r, '#15170f', -.22, .12, .645, .54, .28, .01, 0, .7); cord(r, '#8ee060', [[-.44, .1, .655], [-.36, .18, .655], [-.28, .06, .655], [-.2, .16, .655], [-.1, .1, .655], [0, .12, .655]], .008);
      for (const x of [.2, .4]) { r.draw('tube', '#17170f', [x, .14, .665], [.075, .05, .075], UP, 0, .6); BLOCK(r, '#e8e2cc', x, .17, .692, .012, .06, .004); }
      r.draw('disc', '#24261a', [-.26, -.24, .645], [.2, 1, .17], UP, 0, .2); for (const k of [.15, .1, .05]) r.draw('rim', '#5d6244', [-.26, -.24, .65], [k, k * .85, .2], 0, 0, .4);
      r.sweep('#17170f', [[.2, -.34, .68, .05], [.24, -.27, .7, .026], [.38, -.27, .7, .026], [.44, -.34, .68, .05]], .5); cord(r, '#17170f', [[.44, -.4, .68], [.56, -.62, .6], [.62, -.4, .4], [.5, -.2, .3]], .012);
      r.sweep('#1c1c18', [[.42, .38, .3, .016], [.5, .8, .24, .008], [.56, 1.16, .2, .005]], .4);
    },
    parcels(r) {
      const SETS = [[-.02, [[-.74, .36, .3, 0], [-.3, .42, .42, 1], [.18, .34, .26, 2], [.18, .28, .2, 0, .26], [.62, .4, .36, 1]]], [-.76, [[-.68, .46, .4, 2], [-.2, .34, .3, 0], [.22, .4, .46, 1], [.7, .38, .28, 2]]]];
      for (const [y, boxes] of SETS) {
        shelf(r, 2, .54, y);
        for (const [x, w, h, c, up = 0] of boxes) {
          const turn = ((c * 7 + w * 50) % 5 - 2) * .06, mid = y + .04 + up + h / 2;
          BLOCK(r, ['#b08a56', '#a47c48', '#bd9a68'][c], x, mid, .28, w, h, .36, turn, .05); BLOCK(r, '#5a4020', x, mid, .28, .022, h + .01, .37, turn, .05); BLOCK(r, '#5a4020', x, mid, .28, w + .01, .022, .37, turn, .05);
          BLOCK(r, '#f2ead2', x - w * .2, mid + h * .22, .466 + turn * w * .2, w * .36, h * .22, .006, turn, 0);
        }
      }
    },
    pigeonholes(r) { // the letters at the back of each hole are painted
      const wood = '#8a6436';
      for (let j = 0; j <= 4; j++) BLOCK(r, wood, 0, -.98 + j * .49, .16, 2.72, .045, .32, 0, .25);
      for (let i = 0; i <= 6; i++) BLOCK(r, wood, -1.35 + i * .45, 0, .155, .04, 1.98, .31, 0, .25);
      for (let i = 0; i < 24; i++) if ((i * 7) % 5 < 2) BLOCK(r, ['#f0e8d0', '#e0d0a8', '#cfd8e0'][i % 3], -1.125 + (i % 6) * .45, -.845 + Math.floor(i / 6) * .49 - .03, .17, .3, .2, .05, ((i * 3) % 5 - 2) * .07, 0);
    },
    net(r, tex) { if (tex.net) r.draw('plane', '#fff', [0, 0, .14], [2.2, 1, 1.9], UP - .08, 0, 0, { tex: tex.net, unlit: .55 }); },
    caps(r) {
      BLOCK(r, '#5a3a1c', 0, .42, .05, 2.3, .2, .1, 0, .3);
      [-.76, 0, .76].forEach((x, i) => {
        r.limb('#3a2410', [x, .42, .08], [x, .46, .36], .03); const red = ['#b0242c', '#1f3a78', '#b0242c'][i];
        r.draw('cap', red, [x, .36, .34], [.25, .26, .28], .2, 0, .15, { pattern: 1 }); r.draw('ball', shade_hex(red, .78), [x, .34, .6], [.21, .022, .2], .3, 0, .2, { pattern: 1 });
        r.draw('blob', red, [x, .615, .39], [.025, .018, .025], 0, 0, .2); r.draw('blob', '#f2ead2', [x, .47, .6], [.05, .055, .02], -.45, 0, .1);
      });
      r.sweep('#d2a05c', [[-1, -.32, .12, .034], [-.94, -.315, .12, .024], [-.4, -.27, .12, .03], [.2, -.22, .12, .058], [.7, -.18, .12, .078], [.96, -.16, .12, .07]], .5);
      for (const x of [-.72, .5]) { r.limb('#3a2410', [x, -.36, 0], [x, -.34, .2], .025); r.limb('#3a2410', [x, -.34, .2], [x, -.26, .24], .022); }
      r.draw('ball', '#f3efe0', [.1, -.62, .16], [.1, .1, .1], 0, 0, .25); BLOCK(r, '#5a3a1c', .1, -.74, .16, .26, .05, .3, 0, .3);
    },
    phone(r) { // a ship's sound-powered phone
      BLOCK(r, '#4a525a', 0, .02, .11, .74, 1.1, .2, 0, .5); BLOCK(r, '#e8c46a', 0, .47, .215, .5, .1, .01, 0, .6);
      r.draw('tube', '#2b3036', [0, .18, .23], [.2, .06, .2], UP, 0, .6); r.draw('ring', '#c9ced4', [0, .18, .26], [.19, .19, .4], 0, 0, .9); r.draw('blob', '#c9ced4', [0, .18, .28], [.06, .06, .04], 0, 0, .9); r.limb('#c9ced4', [0, .18, .29], [.1, .27, .29], .016);
      r.sweep('#15171b', [[-.2, -.2, .3, .085], [-.22, -.26, .33, .05], [-.1, -.34, .36, .038], [.1, -.34, .36, .038], [.22, -.26, .33, .05], [.2, -.2, .3, .085]], .6); for (const x of [-.14, .14]) BLOCK(r, '#8d969f', x, -.42, .26, .05, .12, .14, 0, .7);
      cord(r, '#15171b', [[.24, -.28, .3], [.38, -.6, .24], [.2, -.86, .16], [.05, -.7, .12], [.05, -.52, .12]], .018);
    },
    trench(r) { // a spade and a pick on their board
      const lean = (x0, y0, x1, y1) => r.limb('#8a5c2a', [x0, y0, .13], [x1, y1, .13], .036);
      lean(-.44, .66, .32, -.42); r.draw('ball', '#8a9096', [.43, -.57, .13], [.17, .25, .03], 0, .61, .7); BLOCK(r, '#7a8086', .34, -.44, .13, .09, .12, .07); r.limb('#8a5c2a', [-.56, .58, .13], [-.34, .74, .13], .034);
      r.limb('#9a6a32', [.42, .6, .2], [-.4, -.66, .2], .036); r.sweep('#737a81', [[.02, .74, .2, .008], [.2, .74, .2, .03], [.43, .61, .2, .05], [.56, .42, .2, .03], [.6, .24, .2, .008]], .7);
    },
    tools(r) { // hung on the peg board, whose saw is painted
      r.limb('#7a4a1e', [-.86, -.44, .09], [-.86, .44, .09], .042); BLOCK(r, '#4a4f55', -.88, .5, .1, .42, .15, .14, 0, .7); r.sweep('#4a4f55', [[-.7, .5, .1, .05], [-.6, .47, .1, .03], [-.52, .4, .1, .012]], .7);
      r.limb('#9aa2aa', [.46, -.42, .07], [.46, .4, .07], .036); r.sweep('#9aa2aa', loop(.11, .11, .07, .036, -.9, 4, .46, .52, 8), .8); r.draw('ring', '#9aa2aa', [.46, -.52, .07], [.1, .1, .6], 0, 0, .8);
      BLOCK(r, '#c9a44c', .78, .04, .05, .08, 1.1, .03, 0, .5); BLOCK(r, '#a8adb2', .93, -.47, .05, .28, .08, .03, 0, .8);
      for (let i = 0; i < 4; i++) r.draw('rim', i % 2 ? '#b2935a' : '#c9b078', [-.06 + (i % 2) * .02, -.44, .05 + i * .03], [.23 - (i % 2) * .02, .19, .7], 0, 0, .1, { pattern: 1 });
    },
  };
  // What painting a wall left to be built on it: the frames, as [x, y, w, h, wood], and the things, as [x, y, name, out].
  const WALLS = new Map();
  let hung = null;
  function thing(g, name, rx, ry, drop = 14, out = 0) { // the shade it casts is painted here
    if (hung) hung.things.push([hung.x, hung.y, name, out]);
    g.save(); g.translate(0, drop); g.scale(rx / 100, ry / 100); halo(g, 0, 0, 135, [[0, 'rgba(0,0,0,.5)'], [.55, 'rgba(0,0,0,.34)'], [1, 'rgba(0,0,0,0)']]); g.restore();
  }
  function hangings(r, tex, t, { frames, things }, put) {
    for (const [x, y, w, h, wood] of frames) { put(x, y, 0); r.draw(moulding(r, w, h, 0), wood, [0, 0, 0], [1, 1, 1], 0, 0, .4); r.draw(moulding(r, w, h, 1), GOLD, [0, 0, 0], [1, 1, 1], 0, 0, .8); }
    for (const [x, y, name, out] of things) { const [what, kind] = name.split(':'); put(x, y, out); HUNG[what](r, tex, t, kind); }
  }
  // A steel helmet's net, garnished with strips of cloth.
  function helmetNet() {
    const c = canvas(512, 256), g = c.getContext('2d'), rand = seeded(41);
    box(g, 0, 0, 512, 256, '#50562f');
    for (let i = -256; i < 512; i += 21.33) { line(g, [[i, 0], [i + 256, 256]], '#2b2c16', 3); line(g, [[i + 256, 0], [i, 256]], '#2b2c16', 3); }
    for (let i = 0; i < 90; i++) { const x = rand() * 512, y = 30 + rand() * 220, s = rand() < .5 ? 1 : -1; line(g, [[x, y], [x + 16 * s, y + 16]], ['#6a6a38', '#7a6238', '#454d26'][i % 3], 7); }
    return c;
  }

  // What hangs where on the wall behind the player across from you. (x, y) are room units. Flat things are painted,
  // and the rest are built by HUNG.
  function decorate(id, t, at, g, rand) {
    const put = (x, y, fn) => at(x, y, () => fn(g));
    const E = [-2.2, 1.5], F = [2.2, 1.5], B = [4.6, 1.15], D = [7.3, 2.9], G = [-4.5, 3.17];
    const sign = (s, color = '#4c3418') => put(...G, () => { frame(g, 196, 62, color); text(g, s, 0, 2, 30, '#f6ecd0', 180); });
    const hang = {
      easy() { put(...B, () => chart(g, 270, 196, 'NORMANDY · JUNE 1944', rand)); put(...E, () => thing(g, 'helmet:net', 42, 40)); put(...F, () => thing(g, 'propeller', 17, 90)); put(...D, () => thing(g, 'parachute', 80, 80, 0)); sign('EASY CO · 2/506'); },
      tuskegee() { put(...B, () => slate(g, 270, 196, 'ESCORT MISSIONS', ['RAMITELLI - BERLIN', 'PLOIESTI', 'MUNICH', 'VIENNA'])); put(...E, () => thing(g, 'helmet:flight', 38, 46)); put(...F, () => thing(g, 'propeller', 17, 90)); put(...D, () => { frame(g, 180, 126, '#d9e4ee'); g.save(); g.translate(0, -8); p51(g, '#c62828'); g.restore(); text(g, 'P-51 MUSTANG', 0, 46, 17, '#3b2c14', 160); }); sign('SPIT FIRE', '#8f1d1d'); },
      hellfighters() { put(...B, () => { frame(g, 270, 196, '#e9dcb8'); text(g, 'THE 369th BAND', 0, -68, 30, '#1f2b4d', 250); text(g, 'LT. JAMES REESE EUROPE', 0, -40, 17, '#7a2a1c', 250); g.save(); g.translate(0, 22); cornet(g); g.restore(); for (const [x, y] of [[-104, 40], [-70, 66], [78, 58], [104, 30]]) { oval(g, x, y, 9, 7, '#1f2b4d'); line(g, [[x + 8, y], [x + 8, y - 30], [x + 18, y - 22]], '#1f2b4d', 3); } }); put(...E, () => thing(g, 'cornet', 64, 26, 6)); put(...F, () => thing(g, 'snare', 62, 46, 26)); put(...D, () => thing(g, 'gramophone', 76, 70, 20)); sign("DON'T TREAD ON ME"); },
      '442nd'() { put(...B, () => chart(g, 270, 196, 'ITALY · FRANCE 1944', rand)); put(...E, () => thing(g, 'uke', 36, 76, 20)); put(...F, () => thing(g, 'helmet:net', 42, 40)); put(...D, () => dice(g)); sign('GO FOR BROKE', '#24466b'); },
      sixtripleeight() { put(...B, () => { pigeonholes(g, 270, 196, rand); hung.things.push([...B, 'pigeonholes', 0]); }); put(...E, () => mailPoster(g)); put(...F, () => clock(g)); put(...D, () => thing(g, 'parcels', 100, 72, 24)); sign('SIX TRIPLE EIGHT', '#4a2f5c'); },
      bigredone() { put(...D, () => thing(g, 'net', 96, 84, 8)); put(...B, () => chart(g, 270, 196, 'OPERATIONS MAP', rand, '#c9bd8e', '#d9d0a4')); put(...E, () => thing(g, 'radio', 62, 50, 16)); put(...F, () => thing(g, 'helmet:net', 42, 40)); sign('NO MISSION TOO DIFFICULT'); },
      tenthmountain() { put(4.65, 1.2, () => thing(g, 'skis', 10, 10, 0, .48)); put(...E, () => thing(g, 'iceaxe', 48, 54, 8)); put(...F, () => clock(g)); sign('RIVA RIDGE · 1945', '#2d5570'); },
      devildogs() { put(...B, () => chart(g, 270, 196, 'BELLEAU WOOD', rand, '#8fa07a', '#d3c394')); put(...E, () => thing(g, 'helmet:brodie', 48, 44)); put(...F, () => bulldog(g)); put(...D, () => trenchTools(g)); sign('TEUFEL HUNDEN', '#7a1d1d'); },
      blacksheep() { put(...B, () => slate(g, 270, 196, 'SCOREBOARD', ['SORTIES', 'ZEROS DOWNED', 'CAPS EARNED', 'HOME RUNS'])); put(...E, () => thing(g, 'propeller', 17, 90)); put(...F, () => thing(g, 'helmet:flight', 38, 46)); put(...D, () => thing(g, 'caps', 108, 56, 4)); sign('VELLA LAVELLA · 1943'); },
      jollyrogers() { put(...B, () => statusBoard(g, 270, 196)); put(...E, () => thing(g, 'helmet:deck', 40, 44)); put(...F, () => thing(g, 'phone', 44, 62, 10)); put(...D, () => pirate(g, 190, 140)); sign('READY ROOM', '#20262e'); },
      seabees() { put(...B, () => blueprint(g, 270, 196)); put(...E, () => thing(g, 'helmet:hard', 42, 40)); put(...F, () => clock(g)); put(...D, () => pegboard(g, 220, 156)); sign('CONSTRUIMUS BATUIMUS', '#1d4a52'); },
      greenland() { put(...B, () => chart(g, 270, 196, 'GREENLAND · 1943', rand, '#7fa8c4', '#eef4f6')); put(...E, () => thing(g, 'ring', 64, 64, 12)); put(...F, () => clock(g)); put(...D, () => thing(g, 'rope', 40, 60, 10)); sign('GREENLAND PATROL', '#14506b'); },
    };
    hang[id]();
  }
  function lifeRingPlain(g) { // a ship's sound-powered phone
    shadow(g, true); box(g, -38, -56, 76, 112, '#4a525a'); shadow(g, false);
    ring(g, 0, -20, 22, 22, '#c9ced4', 5); oval(g, 0, -20, 8, 8, '#c9ced4');
    line(g, [[-18, 18], [-22, 40], [0, 46], [22, 40], [18, 18]], '#15171b', 13); line(g, [[24, 44], [40, 66], [20, 78]], '#15171b', 4);
    box(g, -28, -52, 56, 12, '#e8c46a'); text(g, '1MC', 0, -46, 11, '#15171b', 50);
  }

  // Panelling below the rail, on walls that would have it. Stone, steel and the rest are only darker there.
  function panels(g, t, rail) {
    if (!['plaster', 'planks', 'frost'].includes(t.wall[0])) return;
    for (let x = 20; x < 2048; x += 150) {
      const y = rail + 36, w = 112, h = 190;
      box(g, x, y, w, h, 'rgba(0,0,0,.14)');
      for (const [d, wide, dark, light] of [[0, 7, 'rgba(0,0,0,.5)', 'rgba(255,225,175,.26)'], [18, 4, 'rgba(255,225,175,.2)', 'rgba(0,0,0,.42)']]) {
        box(g, x + d, y + d, w - 2 * d, wide, dark); box(g, x + d, y + d, wide, h - 2 * d, dark);
        box(g, x + d, y + h - d - wide, w - 2 * d, wide, light); box(g, x + w - d - wide, y + d, wide, h - 2 * d, light);
      }
    }
  }

  function backWall(id, t, material) {
    const c = canvas(2048, 1024), g = c.getContext('2d'), rand = seeded(91), U = 102.4;
    g.drawImage(material, 0, 0, 2048, 1024);
    // Runs a drawing at a point of the room.
    const at = (x, y, fn) => { hung.x = x; hung.y = y; g.save(); g.translate((x + 10) * U, (6.45 - y) * U); g.scale(U / 100, U / 100); fn(); g.restore(); };
    hung = { frames: [], things: [] };
    // Low wall panelling, its rail, and a beam overhead.
    const rail = (6.45 + .4) * U;
    box(g, 0, rail, 2048, 1024 - rail, 'rgba(30,16,6,.62)');
    g.globalCompositeOperation = 'screen'; box(g, 0, 0, 2048, rail, 'rgba(255,214,160,.12)'); g.globalCompositeOperation = 'source-over';
    panels(g, t, rail);
    box(g, 0, rail - 7, 2048, 15, '#c89b4a'); box(g, 0, rail + 8, 2048, 8, 'rgba(0,0,0,.5)');
    const beam = (6.45 - 4.2) * U;
    box(g, 0, 0, 2048, beam, '#2a190b'); box(g, 0, beam - 16, 2048, 16, '#4a2e14'); box(g, 0, beam, 2048, 34, fade(g, 0, beam, 0, beam + 34, [[0, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]));
    for (let x = 90; x < 2048; x += 205) { box(g, x, 0, 30, beam, '#3c2510'); oval(g, x + 15, beam - 30, 5, 5, '#0c0804'); }
    for (const x of [-3.05, 3.05]) at(x, 2.55, () => halo(g, 0, 0, 170, [[0, 'rgba(255,200,110,.62)'], [.35, 'rgba(255,170,80,.24)'], [1, 'rgba(255,150,60,0)']]));
    if (id === 'blacksheep') for (let x = 0; x < 2048; x += 7) line(g, [[x, beam - 6], [x + (rand() - .5) * 26, beam + 20 + rand() * 46]], rand() < .5 ? '#c9a24a' : '#8a6a2a', 4);
    if (id === 'jollyrogers' || id === 'seabees') for (const [y, color] of [[4.12, '#9a3a30'], [3.94, '#c9ced4']]) {
      const py = (6.45 - y) * U;
      box(g, 0, py, 2048, 13, color); box(g, 0, py + 2, 2048, 3, 'rgba(255,255,255,.45)');
      for (let x = 60; x < 2048; x += 180) box(g, x, py - 3, 16, 19, '#30363d');
    }
    decorate(id, t, at, g, rand);
    at(0, 3.22, () => banner(g, t));
    at(...(id === 'tenthmountain' ? [7.3, 2.95] : [4.65, 3.17]), () => flag(g, 190, 100, t.stars)); // the chimney has its place there
    at(-4.5, 1, () => { frame(g, 250, 196, '#c89b4a'); box(g, -119, -92, 238, 184, '#1c281a'); });
    // Darker toward the corners, so the eye stays on the table.
    box(g, 0, 0, 2048, 1024, fade(g, 0, 0, 2048, 0, [[0, 'rgba(0,0,0,.42)'], [.22, 'rgba(0,0,0,0)'], [.78, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.42)']]));
    // The window is cut right through, like those in the side walls, so that it shows the same land as they do.
    if (t.view === 'sea') for (const x of PORTS.x) at(x, PORTS.y, () => { // two portholes
      const r = PORTS.r * 100;
      shadow(g, true); oval(g, 0, 0, r * 1.24, r * 1.24, '#565f68'); shadow(g, false); ring(g, 0, 0, r * 1.1, r * 1.1, '#c9a55a', 9);
      for (let a = 0; a < 8; a++) oval(g, Math.cos(a * .785) * r * 1.1, Math.sin(a * .785) * r * 1.1, 3.5, 3.5, '#5a451a');
      g.globalCompositeOperation = 'destination-out'; oval(g, 0, 0, r, r, '#000');
    });
    else g.clearRect((PANE.x0 + 10) * U, (6.45 - PANE.y1) * U, (PANE.x1 - PANE.x0) * U, (PANE.y1 - PANE.y0) * U);
    WALLS.set(id, { back: hung }); hung = null;
    return c;
  }

  // ---------- the side walls, the view outside, and soft light and shade ----------
  // Which wall has the door (1 is the right), what stands along each wall (far end first, left then
  // right), and what hangs above it.
  const LAYOUTS = {
    easy: { door: 1, far: ['bunk', 'shelves'], near: ['footlockers', 'desk'], art: ['flag', 'jump', 'bonds', 'clock'], net: true },
    tuskegee: { door: -1, far: ['lockers', 'bunk'], near: ['engine', 'desk'], art: ['wings', 'flag', 'map', 'bonds'] },
    hellfighters: { door: 1, far: ['piano', 'rack'], near: ['bandstand', 'shelves'], art: ['music', 'flag', 'clock', 'bonds'] },
    '442nd': { door: -1, far: ['bunk', 'shelves'], near: ['footlockers', 'stove'], art: ['flag', 'bonds', 'map', 'clock'] },
    sixtripleeight: { door: 1, far: ['mailwall', 'parcels'], near: ['sacks', 'desk'], art: ['bonds', 'clock', 'map', 'mail'] },
    bigredone: { door: -1, far: ['desk', 'bunk'], near: ['ammo', 'bags'], art: ['map', 'flag', 'bonds', 'clock'], net: true },
    tenthmountain: { door: 1, far: ['bunk', 'shelves'], near: ['skirack', 'stove'], art: ['map', 'bonds', 'alps', 'clock'] },
    devildogs: { door: -1, far: ['bags', 'workbench'], near: ['ammo', 'footlockers'], art: ['map', 'bonds', 'flag', 'tools'], net: true },
    blacksheep: { door: 1, far: ['bar', 'bunk'], near: ['palm', 'drums'], art: ['flag', 'wings', 'map', 'propeller'] },
    jollyrogers: { door: -1, far: ['lockers', 'chairs'], near: ['rack', 'desk'], art: ['flag', 'wings', 'clock', 'map'] },
    seabees: { door: 1, far: ['workbench', 'lumber'], near: ['drums', 'desk'], art: ['tools', 'flag', 'clock', 'bonds'] },
    greenland: { door: -1, far: ['shelves', 'bunk'], near: ['barrels', 'stove'], art: ['map', 'ring', 'flag', 'clock'] },
  };
  // Smaller kit left standing on the floor between the table and the walls: left far, left near, right far, right near.
  const KIT = {
    easy: ['duffels', 'cratelamp', 'stool', 'jerrycans'], tuskegee: ['jerrycans', 'stool', 'cratelamp', 'duffels'],
    hellfighters: ['cratelamp', 'duffels', 'stool', 'jerrycans'], '442nd': ['cratelamp', 'duffels', 'stool', 'firewood'],
    sixtripleeight: ['mailbags', 'stool', 'cratelamp', 'mailbags'], bigredone: ['jerrycans', 'cratelamp', 'duffels', 'stool'],
    tenthmountain: ['firewood', 'duffels', 'cratelamp', 'stool'], devildogs: ['cratelamp', 'jerrycans', 'duffels', 'stool'],
    blacksheep: [null, 'cratelamp', 'jerrycans', 'duffels'], jollyrogers: ['coil', 'duffels', 'cratelamp', 'coil'], // the bar has stools of its own
    seabees: ['jerrycans', 'stool', 'cratelamp', 'coil'], greenland: ['coil', 'cratelamp', 'duffels', 'firewood'],
  };
  const layout = id => LAYOUTS[id] || LAYOUTS.easy;
  // The openings, along the wall (z) and up it (y).
  const DOOR = { z0: -2.15, z1: .35, y0: -3.55, y1: 1.6 }, WINDOW = { z0: -2.15, z1: .35, y0: -.55, y1: 1.95 };
  // And those in the back wall, across it (x) and up it: a tall window, or a ship's two portholes.
  const PANE = { x0: -7.8, x1: -6.2, y0: .3, y1: 3.4 }, PORTS = { x: [-7.47, -6.53], y: 1.15, r: .4 };
  // What comes in through them.
  const DAY = {
    fields: [255, 236, 190], airfield: [255, 240, 205], village: [255, 205, 150], hills: [255, 228, 170], city: [180, 195, 220], dusk: [255, 150, 80],
    mountains: [200, 225, 255], forest: [200, 215, 180], lagoon: [225, 250, 255], sea: [190, 220, 255], worksite: [255, 225, 165], ice: [120, 170, 235],
  };
  // A round patch, strong in the middle and fading to nothing, for shade on the floor and glow round a lamp.
  function blot(rgb, strength) {
    const c = canvas(128, 128), g = c.getContext('2d');
    halo(g, 64, 64, 64, [[0, `rgba(${rgb},${strength})`], [.45, `rgba(${rgb},${strength * .62})`], [1, `rgba(${rgb},0)`]]);
    return c;
  }
  // Daylight lying on the floor inside a door or under a window: v = 0 is at the wall.
  function spill([r, gr, b]) {
    const c = canvas(128, 256), g = c.getContext('2d');
    for (let y = 0; y < 256; y += 2) {
      const t = y / 256, half = 34 + t * 28, a = .34 * (1 - t) ** 1.4;
      g.fillStyle = fade(g, 64 - half, 0, 64 + half, 0, [[0, `rgba(${r},${gr},${b},0)`], [.22, `rgba(${r},${gr},${b},${a})`], [.78, `rgba(${r},${gr},${b},${a})`], [1, `rgba(${r},${gr},${b},0)`]]);
      g.fillRect(64 - half, y, half * 2, 2);
    }
    return c;
  }
  // The unit's colours, hung from the rafters.
  function pennant(t) {
    const c = canvas(256, 512), g = c.getContext('2d');
    poly(g, [[0, 0], [256, 0], [256, 420], [128, 512], [0, 420]], t.color);
    line(g, [[16, 14], [240, 14], [240, 410], [128, 488], [16, 410], [16, 14]], GOLD, 7);
    const star = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 30 : 76; return [128 + Math.sin(a) * r, 140 - Math.cos(a) * r]; });
    poly(g, star, GOLD);
    t.motto.split(/[ ,]+/).forEach((word, i) => text(g, word, 128, 262 + i * 48, 44, '#fbf3d8', 200));
    for (let x = 0; x < 256; x += 64) box(g, x, 0, 32, 512, fade(g, x, 0, x + 32, 0, [[0, 'rgba(0,0,0,0)'], [.5, 'rgba(0,0,0,.14)'], [1, 'rgba(0,0,0,0)']]));
    g.globalCompositeOperation = 'destination-in'; poly(g, [[0, 0], [256, 0], [256, 420], [128, 512], [0, 420]], '#000');
    return c;
  }
  function netSheet() {
    const c = canvas(512, 512), g = c.getContext('2d'), rand = seeded(29);
    g.translate(256, 256);
    for (let i = -512; i < 512; i += 40) { line(g, [[i, -256], [i + 360, 256]], '#4a4024', 7); line(g, [[i, -256], [i - 360, 256]], '#4a4024', 7); }
    for (let i = 0; i < 170; i++) oval(g, (rand() - .5) * 512, (rand() - .5) * 512, 8 + rand() * 10, 5 + rand() * 6, ['#3f4a1f', '#5c5a26', '#6a4a24'][i % 3]);
    return c;
  }

  function poster(g, head, big, foot, paper, ink) {
    frame(g, 118, 156, paper, '#2a1a0c');
    text(g, head, 0, -56, 19, ink, 104);
    const star = Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, r = i % 2 ? 13 : 32; return [Math.sin(a) * r, -12 - Math.cos(a) * r]; });
    poly(g, star, ink);
    text(g, big, 0, 36, 30, ink, 106);
    text(g, foot, 0, 62, 14, ink, 104);
  }
  const ART = {
    flag: (g, t) => flag(g, 190, 100, t.stars),
    bonds: g => poster(g, 'BUY', 'WAR BONDS', 'FOR VICTORY', '#e9dcb8', '#8f1d1d'),
    jump: g => poster(g, 'JUMP INTO', 'THE FIGHT', 'PARATROOPS', '#dfd3ab', '#2c4a22'),
    wings: g => poster(g, 'KEEP US', 'FLYING', 'ARMY · NAVY AIR', '#cfe0ea', '#1d2e55'),
    alps: g => skiPoster(g),
    mail: g => mailPoster(g),
    clock: g => clock(g),
    map: (g, t, rand) => chart(g, 230, 164, 'SECTOR MAP', rand),
    music: g => { frame(g, 190, 130, '#e9dcb8'); text(g, 'HARLEM HELLFIGHTERS', 0, -38, 19, '#1f2b4d', 176); text(g, 'JAZZ BAND', 0, 0, 34, '#7a2a1c', 170); text(g, 'ONE NIGHT ONLY', 0, 36, 18, '#1f2b4d', 170); },
    propeller: g => thing(g, 'propeller', 17, 90),
    tools: g => trenchTools(g),
    ring: g => thing(g, 'ring', 64, 64, 12),
  };
  const HELMET = { easy: 'net', tuskegee: 'flight', hellfighters: 'brodie', '442nd': 'net', bigredone: 'net', devildogs: 'brodie', blacksheep: 'flight', jollyrogers: 'deck', seabees: 'hard' };

  // A side wall, painted like the back one. Holes are cut for the door or the window.
  function sideWall(id, t, material, k, plan) {
    const c = canvas(2048, 1024), g = c.getContext('2d'), rand = seeded(k > 0 ? 71 : 67), U = 102.4;
    const px = z => (k > 0 ? z + 10 : 10 - z) * U, py = y => (6.45 - y) * U;
    hung = { frames: [], things: [] };
    const at = (z, y, fn) => { hung.x = z; hung.y = y; g.save(); g.translate(px(z), py(y)); g.scale(U / 100, U / 100); fn(); g.restore(); };
    g.drawImage(material, 0, 0, 2048, 1024);
    const rail = py(-.4);
    box(g, 0, rail, 2048, 1024 - rail, 'rgba(30,16,6,.6)');
    panels(g, t, rail);
    box(g, 0, rail - 7, 2048, 15, '#c89b4a'); box(g, 0, rail + 8, 2048, 8, 'rgba(0,0,0,.5)');
    const beam = py(4.5);
    box(g, 0, 0, 2048, beam, '#2a190b'); box(g, 0, beam - 16, 2048, 16, '#4a2e14');
    for (let x = 90; x < 2048; x += 205) box(g, x, 0, 30, beam, '#3c2510');
    const [farArt, nearArt] = k < 0 ? [plan.art[0], plan.art[1]] : [plan.art[2], plan.art[3]];
    at(-4.9, 2.55, () => ART[farArt](g, t, rand));
    at(6.3, 2.55, () => ART[k < 0 ? plan.art[2] : plan.art[0]](g, t, rand)); // beside your own chair, seen when you turn your head
    const near = plan.near[k < 0 ? 0 : 1];
    at(near === 'stove' ? 1.55 : 2.3, near === 'skirack' ? 2.95 : 2.35, () => ART[nearArt](g, t, rand)); // clear of the stove pipe, and over the skis
    at(-.9, 3.3, () => { frame(g, 220, 62, t.color); text(g, k > 0 ? t.stencil : t.motto, 0, 2, 30, '#f6ecd0', 200); });
    at(-6.68, 2.35, () => thing(g, `helmet:${HELMET[id] || 'steel'}`, 40, 40));
    const hole = k === plan.door ? DOOR : WINDOW;
    g.clearRect(Math.min(px(hole.z0), px(hole.z1)), py(hole.y1), (hole.z1 - hole.z0) * U, (hole.y1 - hole.y0) * U);
    WALLS.get(id)[k < 0 ? 'left' : 'right'] = hung; hung = null;
    return c;
  }

  const SUITS = {
    spade: 'M20 2C28 14 38 18 38 27c0 6-4 9-9 9-3 0-6-1-7-3 1 5 2 7 5 8H13c3-1 4-3 5-8-1 2-4 3-7 3-5 0-9-3-9-9C2 18 12 14 20 2Z',
    heart: 'M20 39C8 28 2 21 2 13 2 7 6 3 11 3c4 0 7 2 9 6 2-4 5-6 9-6 5 0 9 4 9 10 0 8-6 15-18 26Z',
    club: 'M20 2a9 9 0 0 1 7 15 9 9 0 1 1-5 16c0 4 1 6 4 8H14c3-2 4-4 4-8a9 9 0 1 1-5-16 9 9 0 0 1 7-15Z',
    diamond: 'M20 1L35 21L20 41L5 21Z',
  };
  function arcText(g, s, cx, cy, r, size, color, below) {
    g.font = `700 ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    const widths = [...s].map(ch => g.measureText(ch).width + size * .14);
    let a = -widths.reduce((x, y) => x + y, 0) / r / 2;
    [...s].forEach((ch, i) => {
      const half = widths[i] / r / 2, angle = a + half, turn = below ? -angle : angle;
      g.save(); g.translate(cx + Math.sin(angle) * r, cy + (below ? 1 : -1) * Math.cos(angle) * r); g.rotate(turn); g.fillText(ch, 0, 0); g.restore();
      a += half * 2;
    });
  }
  // ---------- the table's woodwork ----------
  // Each timber is its body colour, the dark late wood, and the light figure.
  const TIMBER = {
    walnut: ['#5e3a21', '#24120a', '#94653a'], mahogany: ['#722d18', '#340f07', '#a9502c'], cherry: ['#8d4723', '#4a1d0c', '#c07b43'],
    oak: ['#9a6c36', '#553516', '#c99b59'], pine: ['#b08046', '#704518', '#dbb06f'], teak: ['#86592c', '#422509', '#b5854b'],
    ebony: ['#33221a', '#0d0705', '#624434'], koa: ['#8e4f1f', '#3b1b07', '#d28c3c'],
  };
  const WOODS = { easy: 'walnut', tuskegee: 'mahogany', hellfighters: 'mahogany', '442nd': 'cherry', sixtripleeight: 'cherry', bigredone: 'oak',
    tenthmountain: 'pine', devildogs: 'oak', blacksheep: 'koa', jollyrogers: 'ebony', seabees: 'oak', greenland: 'teak' };

  // Smooth noise for the grain, the same every time.
  const lattice = (() => { const rand = seeded(97), d = new Float32Array(65536); for (let i = 0; i < d.length; i++) d[i] = rand(); return d; })();
  function ripple(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    let u = x - xi, v = y - yi;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x0 = xi & 255, x1 = (xi + 1) & 255, y0 = (yi & 255) << 8, y1 = ((yi + 1) & 255) << 8;
    const a = lattice[y0 | x0] + (lattice[y0 | x1] - lattice[y0 | x0]) * u, b = lattice[y1 | x0] + (lattice[y1 | x1] - lattice[y1 | x0]) * u;
    return a + (b - a) * v;
  }

  // Sawn boards with the grain running across the picture. long and wide say how big the picture is on
  // the table, so the grain keeps the same size on every part; planks is how many boards go end to end.
  function timber(w, h, kind, long, wide, planks = 1, seed = 5) {
    const c = canvas(w, h), g = c.getContext('2d'), img = g.createImageData(w, h), px = img.data, rand = seeded(seed);
    const [base, dark, light] = TIMBER[kind].map(hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
    const knotty = kind === 'pine' || kind === 'oak';
    const boards = Array.from({ length: planks }, () => ({ x: rand() * 200, y: rand() * 200, tone: .88 + rand() * .24,
      knot: rand() < (knotty ? .75 : .25) ? [.18 + rand() * .64, .2 + rand() * .6, .022 + rand() * .02] : null }));
    const length = long / planks;
    for (let y = 0, at = 0; y < h; y++) {
      const v = (y / h) * wide;
      for (let x = 0; x < w; x++, at += 4) {
        const k = Math.min(planks - 1, Math.floor((x / w) * planks)), board = boards[k];
        const u = (x / w) * long - k * length, ux = u + board.x, vy = v + board.y;
        // growth rings: bands across the board that wander, and bunch into arches here and there
        let warp = ripple(ux * .9, vy * 4) * 2.6 + ripple(ux * 3.5, vy * 13) * .55 + ripple(ux * 11, vy * 34) * .16;
        let knot = 0;
        if (board.knot) {
          const [ku, kv, size] = board.knot, du = (u - ku * length) * .45, dv = v - kv * wide, d = Math.hypot(du, dv);
          warp += 2.4 * Math.exp(-d / (size * 2.2)); // the grain parts round a knot
          knot = d < size ? 1 - (d / size) ** 3 : 0;
        }
        const ring = (vy * 15 + warp * 2.1) % 1, late = ring * ring * ring * ring * (ring > .94 ? (1 - ring) / .06 : 1);
        const figure = ripple(ux * 1.6, vy * 7), streak = ripple(ux * 5, vy * 120), pore = ripple(ux * 46, vy * 210);
        let shade = board.tone * (.86 + .28 * streak);
        if (pore > .68) shade *= 1 - (pore - .68) * 1.5;
        if (knot) shade *= 1 - .45 * knot;
        const lift = Math.max(0, figure - .42) * 1.7, deep = Math.min(1, late * .95 + knot * .8);
        for (let i = 0; i < 3; i++) {
          let t = base[i] + (light[i] - base[i]) * Math.min(1, lift);
          t += (dark[i] - t) * deep;
          px[at + i] = t * shade;
        }
        px[at + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // The rail round the felt, from the inner lip over the rounded top and down the outside: [radius, height].
  const RAIL = [[2.49, -.004], [2.5, .022], [2.525, .036], [2.555, .036], [2.578, .025], [2.6, .03], [2.64, .051], [2.69, .066], [2.74, .072],
    [2.8, .068], [2.85, .055], [2.89, .032], [2.912, .004], [2.915, -.024], [2.9, -.05], [2.865, -.063], [2.84, -.07], [2.79, -.085]];
  const BALUSTER = [[.5, 0], [.56, -.07], [.56, -.13], [.38, -.2], [.3, -.34], [.33, -.52], [.48, -.82], [.55, -1.04], [.5, -1.24], [.34, -1.5],
    [.29, -1.62], [.42, -1.67], [.42, -1.75], [.33, -1.8], [.45, -1.92], [.62, -2]];

  // The rail's picture: eight mitred boards, brass and light stringing let in, and a suit inlaid in each board.
  function railTop(kind) {
    const W = 4096, H = 256, c = timber(W, H, kind, 17, .52, 8, 13), g = c.getContext('2d');
    const length = RAIL.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - RAIL[i][0], p[1] - RAIL[i][1]), 0);
    const down = i => H * RAIL.slice(1, i + 1).reduce((sum, p, n) => sum + Math.hypot(p[0] - RAIL[n][0], p[1] - RAIL[n][1]), 0) / length;
    const strip = (y, h, fill) => box(g, 0, y - h / 2, W, h, fill);
    strip(down(2.5), 15, '#1d0f06'); strip(down(2.5), 8, '#d8ac55'); strip(down(2.5) - 2, 2, '#ffedb4'); // brass bead on the inner lip
    strip(down(4.5), 7, 'rgba(18,8,2,.75)');                                                            // the groove beside it
    for (const y of [down(6), down(11)]) { strip(y, 9, '#160b04'); strip(y, 3.5, '#e4c387'); }            // inlaid stringing
    strip(down(8), 30, 'rgba(255,238,205,.09)'); strip(down(8), 9, 'rgba(255,244,220,.13)');             // polish along the crown
    strip(down(14), 8, 'rgba(14,6,2,.6)');
    const mid = (down(6) + down(11)) / 2, tall = (down(11) - down(6)) * .66;
    // the picture is stretched unevenly over the rail, so the inlays are drawn narrow to come out true
    const narrow = (tall / H * length) * (W / (TAU * 2.74)) / tall;
    ['spade', 'heart', 'club', 'diamond', 'spade', 'heart', 'club', 'diamond'].forEach((suit, i) => {
      g.save(); g.translate((i + .5) * W / 8, mid); g.scale(tall / 44 * narrow, tall / 44); g.translate(-20, -20);
      g.strokeStyle = '#140a03'; g.lineWidth = 4; g.stroke(new Path2D(SUITS[suit]));
      path(g, SUITS[suit], '#e9cb8e'); g.restore();
    });
    for (let i = 0; i <= 8; i++) { // the mitre where one board meets the next
      const x = i * W / 8;
      box(g, x - 4, 0, 8, H, 'rgba(16,7,2,.8)'); box(g, x + 4, 0, 3, H, 'rgba(255,214,160,.28)');
    }
    return c;
  }
  // Grain for the chairs, running along each leg, arm and rail. It is mirrored so that no seam shows where it meets itself.
  function postGrain(kind) {
    const board = timber(512, 128, kind, 1.5, .3, 1, 47), c = canvas(256, 512), g = c.getContext('2d');
    for (const flip of [1, -1]) {
      g.setTransform(flip, 0, 0, 1, 128, 0);
      g.translate(0, 512); g.rotate(-Math.PI / 2);
      g.drawImage(board, 0, -128);
    }
    return c;
  }
  // The skirt under the rail: grain, raised panels, two brass rails, a row of beading and studs between.
  function apron(kind) {
    const W = 4096, H = 64, c = timber(W, H, kind, 17.5, .24, 16, 23), g = c.getContext('2d');
    box(g, 0, 0, W, H, 'rgba(0,0,0,.12)');
    for (let i = 0; i < 32; i++) {
      const x = i * W / 32 + 20, w = W / 32 - 40;
      box(g, x, 17, w, 30, 'rgba(12,5,1,.45)'); box(g, x + 3, 20, w - 6, 24, 'rgba(255,214,160,.16)'); box(g, x + 6, 23, w - 12, 18, 'rgba(20,9,3,.2)');
      poly(g, [[x + w / 2, 23], [x + w / 2 + 11, 32], [x + w / 2, 41], [x + w / 2 - 11, 32]], '#d9b068');
      const stud = i * W / 32;
      for (const s of [stud, stud + W]) { oval(g, s, 32, 9, 10, '#1a0d04'); oval(g, s, 31, 7, 8, '#d9ab55'); oval(g, s - 2, 28, 2.5, 3, '#fff1c4'); }
    }
    for (const y of [7, 57]) { box(g, 0, y - 4, W, 8, '#1a0c04'); box(g, 0, y - 2, W, 4, '#c89b4a'); box(g, 0, y - 2, W, 1.5, '#ffe6a6'); }
    for (let x = 8; x < W; x += 16) { oval(g, x, 14, 6, 3.5, 'rgba(20,9,2,.7)'); oval(g, x - 1, 13, 3.5, 2, 'rgba(255,220,165,.4)'); }
    return c;
  }
  function feltTop(t) {
    const c = canvas(2048, 2048), g = c.getContext('2d'), rand = seeded(7), R = 512;
    g.scale(2, 2);
    g.beginPath(); g.arc(R, R, R - 1, 0, TAU); g.clip();
    box(g, 0, 0, 1024, 1024, t.felt);
    speckle(g, rand, 0, 0, 1024, 1024, 26000, 2.4, ['rgba(255,255,255,.06)', 'rgba(0,0,0,.14)', 'rgba(0,0,0,.08)']);
    halo(g, R, R, R, [[0, 'rgba(255,238,190,.2)'], [.55, 'rgba(255,238,190,.04)'], [.82, 'rgba(0,0,0,.14)'], [1, 'rgba(0,0,0,.5)']]);
    g.setLineDash([11, 9]); ring(g, R, R, R * .887, R * .887, 'rgba(240,228,184,.55)', 3); g.setLineDash([]);
    ring(g, R, R, R * .785, R * .785, 'rgba(232,196,106,.9)', 6); ring(g, R, R, R * .762, R * .762, 'rgba(232,196,106,.55)', 2);
    ring(g, R, R, R * .458, R * .458, 'rgba(232,196,106,.6)', 3);
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; line(g, [[R + Math.sin(a) * R * .458, R - Math.cos(a) * R * .458], [R + Math.sin(a) * R * .476, R - Math.cos(a) * R * .476]], 'rgba(232,196,106,.5)', 2); }
    arcText(g, t.sub, R, R, R * .836, 36, '#f3e6bd');
    arcText(g, 'OPERATION SPADES', R, R, R * .836, 40, '#f3e6bd', true);
    // A suit in front of each seat: yours, then round the table.
    ['spade', 'heart', 'club', 'diamond'].forEach((suit, i) => {
      g.save(); g.translate(R, R); g.rotate((i * Math.PI) / 2); g.translate(-27, R * .625 - 27); g.scale(1.35, 1.35);
      path(g, SUITS[suit], 'rgba(232,196,106,.62)'); g.restore();
      g.save(); g.translate(R, R); g.rotate((i * Math.PI) / 2); ring(g, 0, R * .625, 47, 47, 'rgba(232,196,106,.4)', 3); g.restore();
    });
    // the weave of the cloth, over everything printed on it
    const tile = canvas(128, 128), t2 = tile.getContext('2d'), fleck = seeded(19);
    for (let y = 0; y < 128; y += 2) for (let x = 0; x < 128; x += 2) {
      const lit = ((x + y) / 2) % 2, k = fleck();
      t2.fillStyle = lit ? `rgba(255,255,240,${.02 + k * .09})` : `rgba(0,0,0,${.03 + k * .14})`;
      t2.fillRect(x, y, 2, 2);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = g.createPattern(tile, 'repeat');
    g.fillRect(0, 0, 2048, 2048);
    // and where the rail stands over it, a soft shade
    g.scale(2, 2);
    halo(g, R, R, R, [[0, 'rgba(0,0,0,0)'], [.87, 'rgba(0,0,0,0)'], [.9, 'rgba(0,0,0,.42)'], [1, 'rgba(0,0,0,.5)']]);
    return c;
  }
  function woodGrain(w, h, base, seed) {
    const c = canvas(w, h), g = c.getContext('2d'), rand = seeded(seed);
    box(g, 0, 0, w, h, base);
    for (let i = 0; i < h * 1.4; i++) {
      const y = rand() * h, x = rand() * w, len = w * (.1 + rand() * .35);
      line(g, [[x, y], [x + len / 3, y + (rand() - .5) * 5], [x + (len * 2) / 3, y + (rand() - .5) * 5], [x + len, y]], rand() < .65 ? 'rgba(30,12,2,.34)' : 'rgba(255,205,140,.2)', 1 + rand() * 1.6);
    }
    return c;
  }
  function crate(t) {
    const c = woodGrain(256, 256, '#9a7446', 41), g = c.getContext('2d');
    for (let y = 0; y < 256; y += 51) box(g, 0, y, 256, 4, 'rgba(40,22,6,.7)');
    for (const [x, y, w, h] of [[0, 0, 256, 26], [0, 230, 256, 26], [0, 0, 26, 256], [230, 0, 26, 256]]) { box(g, x, y, w, h, '#7a5830'); box(g, x, y, w, 3, 'rgba(255,225,170,.35)'); }
    for (const x of [13, 243]) for (const y of [13, 128, 243]) oval(g, x, y, 5, 5, '#2c2418');
    text(g, t.stencil, 128, 108, 42, 'rgba(28,18,8,.86)', 190);
    text(g, 'THIS SIDE UP', 128, 160, 22, 'rgba(28,18,8,.7)', 180);
    return c;
  }
  function drumhead() {
    const c = canvas(512, 512), g = c.getContext('2d');
    oval(g, 256, 256, 252, 252, '#efe6cc');
    ring(g, 256, 256, 228, 228, '#a8242c', 20); ring(g, 256, 256, 196, 196, '#1f2b4d', 6);
    text(g, '369th', 256, 196, 104, '#1f2b4d', 340); text(g, 'INFANTRY', 256, 292, 62, '#7a2a1c', 330); text(g, 'BAND', 256, 362, 56, '#1f2b4d', 260);
    return c;
  }
  function mailLabel() {
    const c = canvas(256, 128), g = c.getContext('2d');
    box(g, 0, 0, 256, 128, '#d8caa0');
    g.strokeStyle = '#1f3f78'; g.lineWidth = 7; g.strokeRect(9, 9, 238, 110);
    text(g, 'U.S. MAIL', 128, 50, 48, '#1f3f78', 220); text(g, 'A.P.O. 4200', 128, 96, 30, '#7a2a1c', 210);
    return c;
  }
  function rug(color) {
    const c = canvas(512, 512), g = c.getContext('2d'), rand = seeded(3), R = 256;
    g.beginPath(); g.arc(R, R, 254, 0, TAU); g.clip();
    box(g, 0, 0, 512, 512, color);
    speckle(g, rand, 0, 0, 512, 512, 9000, 2.6, ['rgba(255,255,255,.1)', 'rgba(0,0,0,.18)']);
    for (const [r, w, col] of [[248, 14, '#1c100a'], [232, 5, 'rgba(200,155,74,.75)'], [212, 18, 'rgba(216,192,144,.3)'], [192, 5, 'rgba(28,16,10,.8)'], [150, 4, 'rgba(200,155,74,.55)']]) ring(g, R, R, r, r, col, w);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; poly(g, [[R + Math.cos(a) * 190, R + Math.sin(a) * 190], [R + Math.cos(a + .06) * 173, R + Math.sin(a + .06) * 173], [R + Math.cos(a) * 156, R + Math.sin(a) * 156], [R + Math.cos(a - .06) * 173, R + Math.sin(a - .06) * 173]], 'rgba(200,155,74,.45)'); }
    halo(g, R, R, R, [[0, 'rgba(0,0,0,.34)'], [1, 'rgba(0,0,0,.44)']]);
    return c;
  }
  function paper(kind) {
    const c = canvas(256, 256), g = c.getContext('2d'), rand = seeded(5);
    if (kind === 'envelope') {
      box(g, 0, 0, 256, 256, '#f1e9d2');
      for (let x = 0; x < 256; x += 32) { box(g, x, 0, 16, 14, x % 64 ? '#1f4f9a' : '#b03a30'); box(g, x, 242, 16, 14, x % 64 ? '#b03a30' : '#1f4f9a'); }
      for (let y = 120; y < 210; y += 30) line(g, [[70, y], [190 - (y % 60), y]], '#4a4030', 6);
      box(g, 184, 28, 48, 62, '#b03a30'); box(g, 192, 36, 32, 46, '#e8d8b0'); ring(g, 160, 66, 26, 26, 'rgba(40,40,40,.55)', 4);
    } else if (kind === 'map') {
      box(g, 0, 0, 256, 256, '#dccb9c');
      for (let i = 0; i < 16; i++) line(g, [[rand() * 256, rand() * 256], [rand() * 256, rand() * 256], [rand() * 256, rand() * 256]], ['#7a9a6a', '#6a92ac', '#9a7a4a'][i % 3], 2 + rand() * 4);
      for (let i = 1; i < 4; i++) { line(g, [[i * 64, 0], [i * 64, 256]], 'rgba(80,60,30,.45)', 2); line(g, [[0, i * 64], [256, i * 64]], 'rgba(80,60,30,.45)', 2); }
      line(g, [[40, 200], [96, 150], [130, 160], [200, 70]], '#a8231c', 7); ring(g, 200, 70, 18, 18, '#a8231c', 6);
    } else if (kind === 'score') {
      box(g, 0, 0, 256, 256, '#f4efd8');
      for (let y = 50; y < 256; y += 26) line(g, [[10, y], [246, y]], '#8ab0d0', 2);
      line(g, [[128, 14], [128, 244]], '#c05a50', 3); text(g, 'US', 64, 30, 30, '#222', 100); text(g, 'THEM', 192, 30, 30, '#222', 100);
      [['40', '30'], ['92', '71'], ['153', '104']].forEach(([a, b], i) => { text(g, a, 64, 66 + i * 26, 22, '#2a2a3a', 90); text(g, b, 192, 66 + i * 26, 22, '#2a2a3a', 90); });
    } else if (kind === 'music') {
      box(g, 0, 0, 256, 256, '#efe6c8'); text(g, 'CAMP MARCH', 128, 26, 28, '#2a2014', 230);
      for (let s = 0; s < 4; s++) { const top = 58 + s * 50; for (let i = 0; i < 5; i++) line(g, [[16, top + i * 6], [240, top + i * 6]], '#4a4030', 1.2); for (let x = 36; x < 235; x += 22) { const y = top + Math.floor(rand() * 8) * 3; oval(g, x, y, 5.5, 4, '#1a1408'); line(g, [[x + 5, y], [x + 5, y - 20]], '#1a1408', 1.8); } }
    } else if (kind === 'blueprint') {
      g.translate(128, 128); g.scale(.9, .9); blueprint(g, 260, 260);
    } else if (kind === 'dial') {
      oval(g, 128, 128, 128, 128, '#f2ead0');
      for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; line(g, [[128 + Math.sin(a) * 104, 128 - Math.cos(a) * 104], [128 + Math.sin(a) * 122, 128 - Math.cos(a) * 122]], '#222', i % 6 ? 3 : 8); }
      [['N', 0], ['E', 1], ['S', 2], ['W', 3]].forEach(([s, i]) => text(g, s, 128 + Math.sin(i * 1.571) * 78, 128 - Math.cos(i * 1.571) * 78, 36, i ? '#222' : '#a8231c', 40));
      poly(g, [[128, 34], [144, 128], [112, 128]], '#a8231c'); poly(g, [[128, 222], [144, 128], [112, 128]], '#2a2a30'); oval(g, 128, 128, 10, 10, '#c9a44c');
    } else { // one face of a die
      box(g, 0, 0, 256, 256, '#f6f1e2');
      for (const [x, y] of [[64, 64], [192, 192], [128, 128], [64, 192], [192, 64]]) oval(g, x, y, 26, 26, '#1a1a1a');
    }
    return c;
  }

  const wood = id => WOODS[id] || 'walnut';

  // One land lies round the room, and each opening has the part of it that it looks out on.
  const outlook = (id, { door, back, window } = scenery.look(theme(id).view, layout(id).door)) => ({ outDoor: fit(door, 1024, 2048), outBack: fit(back, 512, 1024), outWindow: fit(window, 1024, 1024) });
  function fit(picture, w, h) { // as large as it came, in sides that are powers of two
    while (w / 2 >= picture.width && h / 2 >= picture.height) { w /= 2; h /= 2; }
    const c = canvas(w, h), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(picture, 0, 0, w, h);
    return c;
  }
  // These come twice, quickly and then sharply: fn is given the sharp ones when they are ready.
  const finer = (id, fn) => scenery.finer(theme(id).view, layout(id).door, pictures => fn(outlook(id, pictures)));

  // Every picture one lobby needs, as canvases whose sides are powers of two.
  function paint(id) {
    const t = theme(id);
    const material = (w, h, u, [kind, color], seed) => {
      const c = canvas(w, h);
      MATERIALS[kind](c.getContext('2d'), w, h, u, color, seeded(seed));
      return c;
    };
    const wall = material(1024, 512, 51.2, t.wall, 11);
    const wide = material(2048, 1024, 102.4, t.wall, 11);
    const sheets = {
      back: backWall(THEMES[id] ? id : 'easy', t, wide), side: wall, floor: material(1024, 1024, 51.2, t.floor, 29),
      felt: feltTop(t), crate: crate(t),
      rail: railTop(wood(id)), apron: apron(wood(id)), turned: timber(512, 512, wood(id), 3, 2.6, 1, 31),
      post: postGrain(wood(id)), band: timber(1024, 64, wood(id), 5, .22, 1, 53),
    };
    const plan = layout(id);
    for (const [name, k] of [['left', -1], ['right', 1]]) sheets[name] = sideWall(THEMES[id] ? id : 'easy', t, material(2048, 1024, 102.4, t.wall, k > 0 ? 53 : 37), k, plan);
    Object.assign(sheets, { ...outlook(id), shadow: blot('0,0,0', .62), glow: blot('255,190,100', .5), spill: spill(DAY[t.view]), pennant: pennant(t) });
    if (plan.net) sheets.net = netSheet();
    if (['easy', '442nd', 'bigredone'].includes(THEMES[id] ? id : 'easy')) sheets.helmetNet = helmetNet();
    if (t.stock.includes('barrels')) sheets.staves = material(1024, 256, 110, ['planks', '#8a5a2e'], 19);
    if (t.stock.includes('hearth')) sheets.chimney = material(512, 1024, 200, ['stone', '#8f877a'], 23);
    if (t.rug) sheets.rug = rug(t.rug);
    if (t.stock.includes('sacks')) sheets.label = mailLabel();
    if (t.stock.includes('bassdrum')) sheets.drumhead = drumhead();
    const used = { map: 'map', letters: 'envelope', score: 'score', music: 'music', blueprint: 'blueprint', compass: 'dial', dice: 'die' };
    for (const prop of t.props) if (used[prop]) sheets[prop] = paper(used[prop]);
    return sheets;
  }

  // ---------- the things in the room ----------
  const UP = Math.PI / 2, BRASS = '#c89b4a', WOOD = '#4a2c14';

  // Stacks against the back wall. Each is built standing on the floor at (0, 0, 0).
  const STOCK = {
    crates(r, tex) {
      const one = (x, y, z, s, ry) => r.draw('box', '#fff', [x, y + s / 2, z], [s, s, s], 0, 0, .1, { tex: tex.crate, ry });
      one(-.75, 0, 0, 1.45, .12); one(.8, 0, .15, 1.35, -.2); one(-.1, 1.45, -.05, 1.25, -.08); one(.1, 2.7, 0, .85, .3);
    },
    drums(r) {
      const one = (x, y, z, color) => {
        r.draw('tube', color, [x, y + .8, z], [.55, 1.6, .55], 0, 0, .4); r.draw('disc', '#2e3226', [x, y + 1.6, z], [.55, 1, .55], 0, 0, .4);
        for (const h of [.06, .55, 1.08, 1.56]) r.draw('tube', '#2b2f22', [x, y + h, z], [.575, .07, .575], 0, 0, .5);
        r.draw('tube', BRASS, [x + .2, y + 1.63, z], [.09, .06, .09], 0, 0, .7);
      };
      one(-.62, 0, 0, '#56603a'); one(.62, 0, .2, '#6a3d2a'); one(0, 1.62, 0, '#4c5534');
    },
    barrels(r, tex) {
      const shape = made(r, 'barrel', () => r.lathe([[.44, 1.55], [.445, 1.6], [.485, 1.6], [.5, 1.52], [.56, 1.28], [.605, 1.02], [.62, .8], [.605, .58], [.56, .32], [.5, .08], [.48, 0]], 64));
      const one = (x, y, z) => {
        r.draw(shape, '#fff', [x, y, z], [1, 1, 1], 0, 0, .2, { tex: tex.staves }); r.draw('disc', '#8a5c30', [x, y + 1.555, z], [.45, 1, .45], 0, 0, .1);
        for (const [h, w] of [[.1, .517], [.42, .588], [1.18, .588], [1.5, .517]]) r.draw('tube', '#3a3630', [x, y + h, z], [w, .085, w], 0, 0, .6);
        r.draw('tube', '#4a2c14', [x, y + .8, z + .62], [.05, .05, .05], UP, 0, .2);
      };
      one(-.66, 0, 0); one(.66, 0, .1); one(0, 1.6, 0);
    },
    sacks(r, tex) {
      const one = (x, y, z, tilt) => {
        r.draw('tube', '#a89466', [x, y + .3, z], [.5, .56, .4], 0, tilt * .4, .05, { pattern: 1 });
        r.draw('ball', '#a89466', [x, y + .1, z], [.53, .17, .43], 0, 0, .05, { pattern: 1 });
        r.draw('ball', '#a89466', [x - tilt * .15, y + .6, z], [.5, .32, .4], 0, tilt * .5, .05, { pattern: 1 });
        r.draw('tube', '#8d7a50', [x - tilt * .38, y + .94, z], [.13, .2, .13], 0, tilt);
        r.draw('ball', '#b09c6e', [x - tilt * .46, y + 1.07, z], [.24, .09, .2], 0, tilt);
        r.draw('tube', '#4a3a1c', [x - tilt * .4, y + .97, z], [.15, .05, .15], 0, tilt);
        r.draw('plane', '#fff', [x - tilt * .05, y + .4, z + .46], [.62, 1, .3], UP, 0, 0, { tex: tex.label, unlit: .3 });
      };
      one(-.75, 0, 0, .12); one(.3, 0, .25, -.1); one(1.2, 0, -.1, -.3); one(-.25, .8, -.05, -.15); one(.7, .78, 0, .22); one(.15, 1.5, -.05, .08);
    },
    parcels(r) {
      const one = (x, y, z, w, h, d, ry) => {
        r.draw('box', '#b08a56', [x, y + h / 2, z], [w, h, d], 0, 0, .05, { pattern: 1, ry });
        for (const [sw, sd] of [[.05, d + .01], [w + .01, .05]]) r.draw('box', '#5a4020', [x, y + h / 2, z], [sw, h + .01, sd], 0, 0, .05, { ry });
        r.draw('box', '#f2ead2', [x + Math.sin(ry) * d * .5, y + h * .68, z + Math.cos(ry) * d * .5], [w * .42, h * .26, .02], 0, 0, 0, { ry });
      };
      one(-.55, 0, 0, 1.3, .85, 1, .1); one(.75, 0, .2, 1, 1.15, .9, -.2); one(-.5, .85, 0, 1, .75, .8, -.15); one(.6, 1.15, .1, .85, .6, .7, .25); one(-.4, 1.6, 0, .7, .6, .6, .3);
    },
    bags(r) {
      for (let j = 0; j < 6; j++) {
        const n = 4 - Math.floor(j / 2);
        for (let i = 0; i < n; i++) r.draw('ball', (i + j) % 3 ? '#a8946a' : '#98855e', [(i - (n - 1) / 2) * .78 + (j % 2) * .12, .2 + j * .34, (j % 2) * .06], [.46, .21, .36], 0, ((i * 7 + j * 3) % 5 - 2) * .03, .05, { pattern: 1 });
      }
    },
    ammo(r) {
      const one = (x, y, z, ry) => {
        r.draw('box', '#4f5a30', [x, y + .34, z], [1.25, .68, .72], 0, 0, .25, { ry });
        r.draw('box', '#3d4624', [x, y + .72, z], [1.3, .09, .77], 0, 0, .3, { ry });
        r.draw('box', '#d9b63a', [x + Math.sin(ry) * .37, y + .38, z + Math.cos(ry) * .37], [.9, .09, .01], 0, 0, 0, { ry });
        r.draw('box', '#8a8f70', [x + Math.sin(ry) * .39, y + .6, z + Math.cos(ry) * .39], [.16, .2, .04], 0, 0, .6, { ry });
      };
      one(-.68, 0, 0, .1); one(.68, 0, .15, -.15); one(-.45, .77, 0, -.1); one(.6, .77, 0, .2); one(0, 1.54, 0, .05);
    },
    bassdrum(r, tex) {
      r.draw('tube', '#1f2b4d', [0, 1.15, 0], [1.1, .75, 1.1], UP, 0, .4);
      for (const z of [-.39, .39]) r.draw('ring', BRASS, [0, 1.15, z], [1, 1, .5], 0, 0, .7);
      r.draw('disc', '#efe6cc', [0, 1.15, .385], [1, 1, 1], UP);
      if (tex && tex.drumhead) r.draw('plane', '#fff', [0, 1.15, .4], [2, 1, 2], UP, 0, 0, { tex: tex.drumhead, unlit: .5 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; r.draw('ball', BRASS, [Math.cos(a) * 1.11, 1.15 + Math.sin(a) * 1.11, 0], [.05, .05, .3], 0, 0, .8); }
      for (const x of [-.6, .6]) r.draw('box', WOOD, [x, .12, 0], [.3, .24, 1], 0, 0, .1);
    },
    hearth(r, tex) {
      // A stone fireplace with its fire raised high enough to be seen over the table.
      for (let j = 0; j < 8; j++) for (let i = -2; i <= 2; i++) {
        if (j >= 3 && j < 7 && Math.abs(i) < 2) continue;
        r.draw('box', ['#8b8376', '#9a9284', '#777064'][(i * 2 + j * 5 + 20) % 3], [i * .48 + (j % 2 ? .06 : -.06), .17 + j * .33, 0], [.46, .31, .6], 0, 0, .05, { pattern: 1 });
      }
      r.draw('box', '#160b06', [0, 1.66, -.2], [1.4, 1.34, .1]);
      r.draw('box', '#fff', [0, 6.3, -.1], [2.3, 7.1, .46], 0, 0, .05, { tex: tex.chimney });
      r.draw('box', '#6d675c', [0, .06, .6], [2.9, .12, 1.1], 0, 0, .1, { pattern: 1 });
      r.draw('box', '#5a3a1c', [0, 2.73, .06], [2.75, .18, .8], 0, 0, .3);
      for (const [x, k] of [[-.34, 0], [.34, 1]]) r.limb('#3a2010', [x - .3, 1.08, .2 - k * .2], [x + .3, 1.18, .1 + k * .2], .1);
      for (const [x, h, w, color] of [[-.28, .5, .17, '#ff7a1a'], [.08, .76, .22, '#ff9420'], [.36, .42, .15, '#ff7a1a'], [-.04, .42, .14, '#ffd25a'], [.2, .28, .1, '#ffe9a0']]) {
        r.draw('ball', color, [x, 1.22 + h * .3, .12], [w, h * .34, .1], 0, 0, 0, { unlit: 1 });
        r.draw('cap', color, [x, 1.22 + h * .52, .12], [w * .8, h * .55, .08], 0, 0, 0, { unlit: 1 });
      }
      for (const x of [-.95, .95]) { r.draw('tube', '#8a2a22', [x, 3.01, .1], [.14, .38, .14], 0, 0, .6); r.draw('ring', '#c89b4a', [x, 3.21, .1], [.13, .13, .2], UP, 0, .8); }
    },
    lockers(r) {
      for (const [i, x] of [-.82, 0, .82].entries()) {
        r.draw('box', i === 1 ? '#66717c' : '#5d6873', [x, 1.55, 0], [.79, 3.1, .7], 0, 0, .5);
        for (const y of [2.72, 2.58, 2.44, .7, .56]) r.draw('box', '#2b323a', [x, y, .356], [.46, .05, .01]);
        r.draw('box', BRASS, [x + .24, 1.6, .37], [.07, .26, .05], 0, 0, .8);
        r.draw('box', '#e8e2cc', [x, 2.05, .36], [.34, .15, .01]);
      }
    },
    lumber(r) {
      for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) r.draw('box', (i * 3 + j) % 4 ? '#c29a62' : '#b0875a', [(i - 1.5) * .55 + ((j * 5 + i) % 3 - 1) * .05, .14 + j * .27, 0], [.5, .22, 1.1], 0, 0, .1, { pattern: 1 });
      for (const x of [-.75, .75]) r.draw('box', '#2b2f33', [x, .98, 0], [.07, 1.9, 1.14], 0, 0, .4);
    },
  };

  // Objects on the table, each about (0, 0, 0) on the felt and facing +z toward the middle.
  const PROPS = {
    mug(r, tex, t) {
      r.draw('tube', t.color, [0, .14, 0], [.13, .28, .13], 0, 0, .6);
      r.draw('ring', '#d8d8d0', [0, .28, 0], [.12, .12, .14], UP, 0, .7);
      r.draw('disc', '#2a1406', [0, .25, 0], [.125, 1, .125], 0, 0, .9);
      r.draw('ring', t.color, [-.15, .14, 0], [.075, .085, .2], 0, 0, .6);
      r.draw('ball', GOLD, [0, .15, .128], [.04, .05, .012], 0, 0, .8);
    },
    cocoa(r, tex, t) {
      PROPS.mug(r, tex, t);
      for (const [x, z] of [[-.04, .02], [.05, -.03], [.02, .06]]) r.draw('box', '#fdf8ee', [x, .265, z], [.05, .035, .05], 0, 0, .1, { ry: x * 9 });
    },
    chips(r) {
      for (const [x, z, n, color] of [[-.14, 0, 7, '#a8242c'], [.12, -.06, 5, '#1f3f78'], [.04, .2, 3, '#1c1c20']]) {
        for (let i = 0; i < n; i++) {
          const dx = ((i * 7) % 3 - 1) * .006;
          r.draw('tube', color, [x + dx, .016 + i * .033, z], [.11, .03, .11], 0, 0, .4);
          r.draw('disc', i === n - 1 ? color : '#efe8d4', [x + dx, .032 + i * .033, z], [.11, 1, .11], 0, 0, .3);
        }
        r.draw('ring', '#efe8d4', [x, .033 * n + .002, z], [.072, .072, .08], UP);
      }
      r.draw('tube', '#1f5c34', [.3, .016, .1], [.11, .03, .11], 0, 0, .4); r.draw('disc', '#1f5c34', [.3, .032, .1], [.11, 1, .11]);
    },
    lantern(r) {
      r.draw('tube', '#3b4230', [0, .04, 0], [.17, .08, .17], 0, 0, .5); r.draw('disc', '#2c3224', [0, .082, 0], [.17, 1, .17]);
      r.draw('ball', '#ffd27a', [0, .22, 0], [.1, .14, .1], 0, 0, .2, { unlit: 1 });
      r.draw('ball', '#fff6cf', [0, .2, 0], [.045, .08, .045], 0, 0, 0, { unlit: 1 });
      for (let i = 0; i < 4; i++) { const a = i * UP + .6; r.limb('#3b4230', [Math.cos(a) * .14, .08, Math.sin(a) * .14], [Math.cos(a) * .1, .4, Math.sin(a) * .1], .012); }
      r.draw('cap', '#3b4230', [0, .38, 0], [.14, .09, .14], 0, 0, .6); r.draw('tube', '#3b4230', [0, .48, 0], [.05, .07, .05], 0, 0, .6);
      r.draw('ring', '#6a7058', [0, .54, 0], [.1, .11, .1], 0, 0, .7);
    },
    compass(r, tex) {
      r.draw('tube', BRASS, [0, .045, 0], [.19, .09, .19], 0, 0, .9);
      r.draw('plane', '#fff', [0, .092, 0], [.34, 1, .34], 0, 0, 0, { tex: tex.compass, unlit: .55 });
      r.draw('ring', '#f0d080', [0, .095, 0], [.175, .175, .2], UP, 0, .9);
      r.draw('disc', BRASS, [.28, .02, -.14], [.17, 1, .17], 0, .2, .9); r.draw('ring', '#f0d080', [.28, .025, -.14], [.155, .155, .15], UP, .2, .9);
    },
    map(r, tex) {
      r.draw('plane', '#fff', [0, .008, 0], [.78, 1, .6], 0, 0, 0, { tex: tex.map, unlit: .5, ry: .2 });
      r.limb('#c9a22c', [-.3, .03, .25], [.16, .03, .12], .018); r.limb('#2a2a2a', [.16, .03, .12], [.22, .03, .103], .016, .004);
      r.draw('ball', '#c62828', [.12, .025, -.14], [.028, .028, .028], 0, 0, .7); r.draw('ball', '#1f4f9a', [-.16, .025, -.06], [.028, .028, .028], 0, 0, .7);
    },
    letters(r, tex) {
      [[0, 0, .25], [.05, .03, -.15], [-.06, -.02, .6], [.2, .24, -.5]].forEach(([x, z, ry], i) => r.draw('plane', '#fff', [x, .008 + i * .011, z], [.5, 1, .3], 0, 0, 0, { tex: tex.letters, unlit: .55, ry }));
      r.draw('box', '#8a6a3a', [-.06, .044, -.02], [.54, .006, .025], 0, 0, .1, { ry: .6 });
      r.draw('box', '#8a6a3a', [-.06, .044, -.02], [.025, .006, .33], 0, 0, .1, { ry: .6 });
    },
    stamp(r) {
      r.draw('box', '#2b2e33', [.16, .03, 0], [.3, .06, .22], 0, 0, .5, { ry: -.3 }); r.draw('box', '#6e1f6a', [.16, .062, 0], [.25, .008, .17], 0, 0, .3, { ry: -.3 });
      r.draw('box', '#5a3416', [-.14, .04, .05], [.18, .08, .12], 0, 0, .3, { ry: .4 });
      r.draw('tube', '#8a5424', [-.14, .14, .05], [.035, .13, .035], 0, 0, .4); r.draw('ball', '#8a5424', [-.14, .23, .05], [.07, .055, .07], 0, 0, .5);
    },
    canteen(r) {
      r.draw('ball', '#59603a', [0, .09, 0], [.22, .09, .27], 0, 0, .35, { pattern: 1 });
      r.draw('ring', '#3b3f28', [0, .09, 0], [.21, .26, .12], UP, 0, .3);
      r.limb('#59603a', [0, .1, .24], [0, .1, .33], .05); r.limb('#2a2a24', [0, .1, .33], [0, .1, .38], .062);
      r.limb('#8a7a4a', [-.18, .03, .12], [-.3, .02, -.2], .016); r.limb('#8a7a4a', [-.3, .02, -.2], [.02, .02, -.32], .016);
    },
    score(r, tex) {
      r.draw('box', '#8a6a42', [0, .012, 0], [.54, .024, .7], 0, 0, .1, { ry: -.15 });
      r.draw('plane', '#fff', [0, .027, 0], [.47, 1, .61], 0, 0, 0, { tex: tex.score, unlit: .55, ry: -.15 });
      r.limb('#d9a520', [.3, .045, .26], [.36, .045, -.2], .022); r.limb('#e8c8a0', [.36, .045, -.2], [.368, .045, -.26], .021, .004); r.limb('#c0605a', [.293, .045, .31], [.3, .045, .26], .022);
      r.draw('box', '#b9bec4', [0, .05, -.31], [.2, .04, .07], 0, 0, .8, { ry: -.15 });
    },
    music(r, tex) {
      r.draw('plane', '#fff', [-.04, .008, .02], [.52, 1, .68], 0, 0, 0, { tex: tex.music, unlit: .55, ry: .3 });
      r.draw('plane', '#fff', [.1, .016, -.03], [.52, 1, .68], 0, 0, 0, { tex: tex.music, unlit: .55, ry: -.12 });
      r.limb('#d8b04a', [-.28, .06, .2], [.26, .06, -.2], .03); r.draw('ball', '#f0d070', [.28, .06, -.215], [.075, .07, .075], 0, 0, .9);
    },
    dice(r, tex) {
      for (const [x, z, ry] of [[-.12, .02, .5], [.13, .12, -.3]]) r.draw('box', '#fff', [x, .08, z], [.16, .16, .16], 0, 0, .4, { tex: tex.dice, unlit: .35, ry });
      r.draw('box', '#f2ead0', [.04, .016, -.2], [.34, .03, .24], 0, 0, .2, { ry: .25 });
    },
    baseball(r) {
      r.draw('ball', '#f3efe0', [0, .14, 0], [.14, .14, .14], 0, 0, .25);
      for (const k of [-1, 1]) for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 1.4 - .7 * Math.PI, x = k * (.55 - .2 * Math.cos(a * 1.5)), y = Math.cos(a) * .83, z = Math.sin(a) * .83, n = Math.hypot(x, y, z) / .141;
        r.draw('ball', '#b02a2a', [x / n, .14 + y / n, z / n], [.011, .011, .011]);
      }
      r.draw('ring', '#8a5a2a', [0, .02, 0], [.11, .11, .2], UP);
    },
    blueprint(r, tex) {
      r.draw('plane', '#fff', [0, .008, 0], [.74, 1, .6], 0, 0, 0, { tex: tex.blueprint, unlit: .55, ry: -.2 });
      r.limb('#d5e2f4', [-.32, .055, -.3], [.28, .055, -.36], .048); for (const x of [-.32, .28]) r.draw('ball', '#3a6ea8', [x, .055, x < 0 ? -.3 : -.36], [.034, .034, .034]);
      r.limb('#c9a22c', [-.2, .02, .2], [.26, .02, .28], .018);
    },
    level(r) {
      r.draw('box', '#d9b02c', [0, .07, 0], [.78, .12, .11], 0, 0, .5, { ry: .35 });
      r.draw('box', '#3a3a30', [0, .133, 0], [.18, .012, .08], 0, 0, .6, { ry: .35 });
      r.draw('ball', '#9ae070', [0, .142, 0], [.04, .018, .022], 0, 0, .9, { unlit: .5 });
      for (const [x, z] of [[.2, .22], [.24, .2], [.17, .27], [-.14, .24]]) r.limb('#a8adb2', [x, .012, z], [x + .1, .012, z + .03], .008);
      r.draw('tube', '#d8d0b8', [-.22, .06, .2], [.09, .12, .09], 0, 0, .3); r.draw('disc', '#d9a520', [-.22, .122, .2], [.09, 1, .09], 0, 0, .7);
    },
    spyglass(r) {
      r.limb(BRASS, [-.34, .08, .08], [-.06, .08, .02], .075); r.limb('#5a3a1c', [-.06, .08, .02], [.2, .08, -.04], .062); r.limb(BRASS, [.2, .08, -.04], [.36, .08, -.075], .048);
      for (const [x, z] of [[-.34, .08], [-.06, .02], [.2, -.04]]) r.draw('ball', '#f0d080', [x, .08, z], [.05, .088, .088], 0, 0, .9);
    },
  };

  // ---------- furniture along the walls ----------
  // Each piece stands on the floor at (0, 0, 0) with its back to the wall, facing +z into the room.
  const stocked = kind => (r, tex) => STOCK[kind](r, tex);
  const BLOCK = (r, color, x, y, z, w, h, d, ry = 0, shine = .1) => r.draw('box', color, [x, y, z], [w, h, d], 0, 0, shine, { ry });
  const ROD = (r, color, x, y, z, rad, tall, shine = .2) => r.draw('tube', color, [x, y, z], [rad, tall, rad], 0, 0, shine);
  const LID = (r, color, x, y, z, rad, shine = .2) => r.draw('disc', color, [x, y, z], [rad, 1, rad], 0, 0, shine);
  const BULB = (r, color, at, w, h = w, d = w) => r.draw('blob', color, at, [w, h, d], 0, 0, 0, { unlit: 1 });
  const helmetAt = (r, x, y, z, color = '#565c34') => r.draw(made(r, 'helmetsteel', () => r.lathe(HELMETS.steel, 64)), color, [x, y + .06, z], [.86, .8, .92], 0, 0, .3);
  const shade_hex = (hex, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
  const bottle = (r, x, y, z, color) => { ROD(r, color, x, y + .2, z, .09, .4, .9); ROD(r, color, x, y + .5, z, .035, .2, .9); LID(r, color, x, y + .4, z, .09); };

  const FURNITURE = {
    bunk(r, tex, t) {
      for (const x of [-1.9, 1.9]) for (const z of [.2, 1.6]) BLOCK(r, '#3f3a2c', x, 2.05, z, .14, 4.1, .14, 0, .5);
      for (const y of [.85, 2.85]) {
        for (const z of [.2, 1.6]) BLOCK(r, '#4a4434', 0, y - .18, z, 3.8, .14, .1, 0, .4);
        BLOCK(r, '#bdb294', 0, y, .9, 3.7, .24, 1.4);
        BLOCK(r, t.color, .55, y + .05, .9, 2.55, .27, 1.46);
        BLOCK(r, '#e6dfc8', -.62, y + .07, .9, .24, .27, 1.48);
        r.draw('blob', '#ece7d6', [-1.35, y + .2, .9], [.42, .16, .55], 0, 0, .05);
      }
      for (const x of [1.05, 1.65]) r.limb('#5a5440', [x, 0, 1.85], [x, 3.4, 1.68], .045);
      for (let y = .45; y < 3.2; y += .5) BLOCK(r, '#5a5440', 1.35, y, 1.84 - y * .05, .62, .08, .08);
      BLOCK(r, '#4f5434', -.7, .28, 1.05, 1.5, .52, .8); BLOCK(r, BRASS, -.7, .4, 1.46, .2, .14, .02);
    },
    shelves(r) {
      for (const x of [-1.6, 1.6]) BLOCK(r, '#5a3c1e', x, 2.2, .45, .14, 4.4, .86);
      BLOCK(r, '#241608', 0, 2.2, .05, 3.2, 4.4, .06);
      for (const y of [.35, 1.55, 2.75, 3.95]) BLOCK(r, '#6b4a26', 0, y, .45, 3.3, .1, .9);
      [-1.05, -.2].forEach(x => { BLOCK(r, '#4f5a30', x, .72, .45, .72, .62, .55); BLOCK(r, '#d9b63a', x, .72, .73, .5, .07, .01); });
      ROD(r, '#8a3a2a', .9, .75, .45, .3, .66); LID(r, '#5a2418', .9, 1.08, .45, .3);
      ['#7a2a22', '#24466b', '#35522c', '#7a5a20', '#3a3a40', '#8a3a2a', '#2f5a5a'].forEach((c, i) => BLOCK(r, c, -1.35 + i * .17, 1.98 + (i % 3) * .035, .45, .14, .76 + (i % 3) * .07, .5));
      BLOCK(r, '#d8c9a0', .35, 1.78, .5, .7, .34, .5, .2); helmetAt(r, 1.1, 1.62, .48);
      [['#2f5a34', .0], ['#6a3a18', .26], ['#24406a', .52]].forEach(([c, dx]) => bottle(r, -1.2 + dx, 2.8, .45, c));
      BLOCK(r, '#4f5434', .75, 3.1, .45, 1.1, .6, .5); for (const x of [.55, .95]) r.draw('disc', '#cfc8a8', [x, 3.12, .71], [.12, 1, .12], UP, 0, .6);
      for (const x of [-.9, 0, .9]) helmetAt(r, x, 4.02, .48, x ? '#565c34' : '#6a6440');
    },
    desk(r, tex) {
      BLOCK(r, '#6b4a26', 0, 2.16, .8, 3.1, .14, 1.4, 0, .3);
      for (const x of [-1.42, 1.42]) for (const z of [.22, 1.38]) BLOCK(r, '#3a2410', x, 1.05, z, .14, 2.1, .14);
      BLOCK(r, '#5a3c1e', .8, 1.6, .8, 1, .9, 1.2); for (const y of [1.4, 1.82]) BLOCK(r, BRASS, .8, y, 1.42, .3, .07, .03);
      BLOCK(r, '#4a5032', -.55, 2.62, .55, 1.25, .78, .6, .12, .3);
      BULB(r, '#8ee060', [-.82, 2.74, .86], .22, .12, .02);
      for (const x of [-.34, -.02]) r.draw('disc', '#1b1d14', [x, 2.58, .88], [.11, 1, .11], UP, 0, .6);
      r.limb('#2a2c20', [-1.05, 3.0, .55], [-1.3, 4.1, .4], .018);
      r.limb('#8a6a30', [.9, 2.22, .5], [1.05, 3.1, .5], .035); r.limb('#8a6a30', [1.05, 3.1, .5], [.7, 3.25, .8], .03);
      r.draw('cone', '#35502c', [.66, 3.18, .84], [.3, .28, .3], 0, 0, .5); BULB(r, '#ffe2a0', [.66, 3.04, .84], .09);
      for (const [x, z, a] of [[.1, 1.1, .3], [.55, 1.2, -.2], [-1, 1.15, .1]]) BLOCK(r, '#e8e0c4', x, 2.25, z, .62, .012, .44, a, 0);
      ROD(r, '#2f5c8a', 1.25, 2.4, 1.1, .11, .26, .5);
      BLOCK(r, '#4a2c14', -.45, 1.2, 1.55, .9, .14, .8); for (const x of [-.8, -.1]) for (const z of [1.25, 1.85]) BLOCK(r, '#3a2410', x, .58, z, .1, 1.15, .1); // the stool, pushed in
    },
    stove(r) {
      for (const [x, z] of [[-.4, .6], [.4, .6], [-.4, 1.25], [.4, 1.25]]) r.limb('#1d1c1a', [x, 0, z], [x * .8, .5, z], .07);
      ROD(r, '#2b2a28', 0, 1.35, .92, .68, 1.7, .55); for (const y of [.5, 2.2]) ROD(r, '#3d3b38', 0, y, .92, .74, .12, .6);
      LID(r, '#232220', 0, 2.27, .92, .74, .5);
      BLOCK(r, '#1a1918', 0, 1.2, 1.57, .66, .6, .08, 0, .5);
      for (const x of [-.18, 0, .18]) BULB(r, x ? '#ff7a1a' : '#ffd25a', [x, 1.2, 1.62], .06, .2, .02);
      ROD(r, '#35332f', 0, 6.1, .72, .2, 7.7, .5); for (const y of [3.4, 6.2]) ROD(r, '#4a4742', 0, y, .72, .23, .12, .5);
      ROD(r, '#8d8a80', -.25, 2.5, 1.1, .24, .36, .9); LID(r, '#6d6a62', -.25, 2.69, 1.1, .24); r.limb('#8d8a80', [-.42, 2.55, 1.1], [-.68, 2.76, 1.16], .04);
      ROD(r, '#3b3f44', 1.15, .34, 1.2, .34, .68, .6); for (let i = 0; i < 6; i++) r.draw('blob', '#141312', [1.15 + Math.cos(i) * .16, .7, 1.2 + Math.sin(i * 2) * .16], [.15, .12, .15], 0, 0, .3);
    },
    footlockers(r) {
      const one = (x, y, z, w, color, ry) => {
        BLOCK(r, color, x, y + .36, z, w, .72, .9, ry, .25);
        BLOCK(r, '#2c3018', x, y + .76, z, w + .06, .1, .96, ry, .3);
        const f = .46;
        for (const dx of [-w * .3, w * .3]) BLOCK(r, BRASS, x + Math.cos(ry) * dx + Math.sin(ry) * f, y + .5, z - Math.sin(ry) * dx + Math.cos(ry) * f, .14, .22, .03, ry, .8);
        BLOCK(r, '#e8e2cc', x + Math.sin(ry) * f, y + .3, z + Math.cos(ry) * f, w * .36, .18, .012, ry, 0);
      };
      one(-.85, 0, .75, 1.55, '#4f5a30', .08); one(.85, 0, .7, 1.45, '#5a5434', -.1); one(-.7, .82, .72, 1.3, '#4a5430', -.06);
      helmetAt(r, .9, .84, .72);
    },
    rack(r, tex, t) {
      BLOCK(r, '#5a3c1e', 0, 3.5, .14, 3.4, .2, .14); BLOCK(r, '#6b4a26', 0, 4.05, .36, 3.4, .08, .66);
      [-1.1, 0, 1.1].forEach((x, i) => {
        const coat = (t.view === 'sea' ? ['#25335a', '#6a5a38', '#2b3a63'] : ['#5a5f38', '#7a6a44', '#4a5432'])[i];
        r.draw(made(r, 'coat', () => r.lathe([[.05, .02], [.1, 0], [.24, -.06], [.36, -.15], [.41, -.3], [.4, -.6], [.37, -.95], [.41, -1.35], [.47, -1.85], [.46, -1.88], [.3, -1.86]], 40)), coat, [x, 3.28, .36], [1, 1, .46], 0, 0, .05, { pattern: 1 });
        for (const k of [-1, 1]) r.sweep(coat, [[x + k * .3, 3.1, .36, .13], [x + k * .43, 2.8, .38, .125], [x + k * .48, 2.3, .42, .115], [x + k * .46, 1.9, .47, .1]], .05, { pattern: 1, mouth: '#1c1a10' });
        r.sweep('#c9ced4', [[x, 3.24, .36, .014], [x, 3.36, .3, .014], [x, 3.44, .24, .014]], .8); // its hanger
        for (const k of [-1, 1]) r.sweep(shade_hex(coat, 1.18), [[x + k * .05, 3.27, .43, .03], [x + k * .13, 3.1, .52, .04], [x + k * .03, 2.86, .55, .016]], .05, { pattern: 1 });
        for (const y of [2.72, 2.5, 2.28, 2.06]) r.draw('blob', BRASS, [x + .04, y, .555 - (2.72 - y) * .01], [.022, .022, .014], 0, 0, .8);
        BLOCK(r, '#2c2f1a', x, 2.36, .36, .78, .08, .37, 0, .3); BLOCK(r, BRASS, x, 2.36, .55, .1, .1, .02, 0, .8);
        helmetAt(r, x, 4.12, .38, t.view === 'sea' ? '#7d868f' : undefined);
        for (const k of [-.22, .22]) { BLOCK(r, '#2a1c10', x + k, .36, .5, .28, .72, .34); BLOCK(r, '#2a1c10', x + k, .14, .78, .3, .28, .34); }
      });
    },
    piano(r, tex) {
      BLOCK(r, '#2a1408', 0, 1.55, .5, 3.4, 3.1, .8, 0, .7); BLOCK(r, '#3a1c0c', 0, 3.16, .52, 3.6, .14, .9, 0, .7);
      BLOCK(r, '#2a1408', 0, 1.62, 1.1, 3.4, .2, .55, 0, .7); BLOCK(r, '#f2eedc', 0, 1.74, 1.14, 3.1, .05, .42, 0, .5);
      for (let i = 0; i < 20; i++) if (i % 7 !== 2 && i % 7 !== 6) BLOCK(r, '#111014', -1.46 + i * .154, 1.79, 1.04, .07, .06, .24, 0, .7);
      for (const x of [-1.6, 1.6]) BLOCK(r, '#2a1408', x, .8, 1.25, .16, 1.6, .2, 0, .6);
      if (tex.music) r.draw('plane', '#fff', [0, 2.35, .93], [.9, 1, .66], UP - .15, 0, 0, { tex: tex.music, unlit: .4 });
      for (const x of [-1.2, 1.2]) { ROD(r, BRASS, x, 3.36, .55, .07, .3, .8); BULB(r, '#ffdc90', [x, 3.62, .55], .08, .13, .08); }
      ROD(r, '#4a2c14', .2, 1.25, 1.9, .42, .18); LID(r, '#7a1d1d', .2, 1.35, 1.9, .42); ROD(r, '#3a2410', .2, .6, 1.9, .1, 1.2); ROD(r, '#3a2410', .2, .05, 1.9, .3, .1);
    },
    bar(r, tex, t) {
      for (let i = 0; i < 14; i++) ROD(r, i % 2 ? '#b99453' : '#a8844a', -1.82 + i * .28, 1.05, 2, .14, 2.1, .3);
      BLOCK(r, '#2e2010', 0, 1.05, 1.85, 3.9, 2.1, .2); BLOCK(r, '#6b4a26', 0, 2.2, 1.85, 4.1, .16, .9, 0, .6);
      for (const y of [2.6, 3.6]) BLOCK(r, '#5a3c1e', 0, y, .3, 3.6, .1, .55);
      const glass = ['#2f5a34', '#6a3a18', '#24406a', '#7a2a22', '#8a7a30'];
      for (let i = 0; i < 9; i++) { bottle(r, -1.5 + i * .37, 2.65, .3, glass[i % 5]); if (i % 2) bottle(r, -1.5 + i * .37, 3.65, .3, glass[(i + 2) % 5]); }
      for (const x of [-.9, .2]) { ROD(r, '#d8d8d0', x, 2.43, 1.9, .11, .3, .8); }
      for (const x of [-1, 1]) { ROD(r, '#7a1d1d', x, 1.4, 2.85, .4, .2, .5); LID(r, '#8a2a22', x, 1.51, 2.85, .4, .5); ROD(r, '#3b3f44', x, .68, 2.85, .08, 1.35, .7); ROD(r, '#3b3f44', x, .05, 2.85, .34, .1, .7); }
    },
    workbench(r) {
      BLOCK(r, '#8a6a42', 0, 2.05, .85, 3.5, .22, 1.3, 0, .2);
      for (const x of [-1.6, 1.6]) for (const z of [.3, 1.4]) BLOCK(r, '#4a3418', x, .98, z, .18, 1.96, .18);
      BLOCK(r, '#6a4a24', 0, .6, .85, 3.3, .1, 1.1);
      BLOCK(r, '#a8242c', -.95, 2.42, .7, .95, .5, .5, .15, .5); r.limb('#c9ced4', [-1.3, 2.78, .7], [-.6, 2.78, .72], .03);
      BLOCK(r, '#4a525a', 1.25, 2.34, 1.35, .46, .36, .34, 0, .8); r.limb('#8d969f', [1.25, 2.42, 1.5], [1.25, 2.42, 1.9], .045);
      BLOCK(r, '#c9a066', .2, 2.22, 1.05, 1.1, .1, .3, .5);
      BLOCK(r, '#7d5a32', 0, 3.55, .08, 3.4, 1.7, .08);
      [[-1.35, '#a8adb2'], [-.75, '#8a5c2a'], [-.15, '#c9ced4'], [.45, '#8a5c2a'], [1.1, '#a8adb2']].forEach(([x, c], i) => { r.limb(c, [x, 4.15, .18], [x + (i % 2 ? .1 : -.05), 3.05, .18], .05); BLOCK(r, '#4a525a', x, i % 2 ? 4.2 : 3.02, .2, .42, .18, .1); });
      ROD(r, '#d9a520', .9, .95, .9, .34, .6, .5); ROD(r, '#3b3f44', -.7, .86, .9, .4, .42, .5);
    },
    skirack(r) {
      for (const y of [.35, 3.1]) BLOCK(r, '#5a3c1e', 0, y, .4, 3.2, .16, .3);
      for (let i = 0; i < 6; i++) { const x = -1.3 + i * .5 + (i % 2) * -.24, c = i < 2 ? '#e8e2cc' : i < 4 ? '#b8342c' : '#d9d3bc', back = y => .76 - y * .082; r.draw(ski(r), c, [x, 2.05, back(2.05)], [1.15, 1.8, 1], -.082, 0, .45); r.draw('box', '#3a2a18', [x, 1.9, back(1.9) + .03], [.19, .34, .06], -.082, 0, .3); r.draw('box', '#a8adb2', [x, 2.12, back(2.12) + .045], [.22, .04, .05], -.082, 0, .8); }
      for (const x of [-1.75, 1.75]) { r.limb('#8a6a3a', [x, 0, .9], [x * .93, 3.3, .35], .035); r.draw('ring', '#3a2410', [x, .3, .86], [.18, .18, .3], UP, 0, .3); }
      for (const k of [-1, 1]) { // snowshoes, laced
        const x = k * .5, y0 = 4.72; r.draw('ring', '#7a4a1e', [x, y0, .2], [.3, .58, .35], 0, 0, .4); r.limb('#7a4a1e', [x, y0 - .56, .2], [x, y0 - .84, .2], .03);
        for (let n = -3; n <= 3; n++) { const half = .29 * Math.sqrt(1 - (n * .145 / .58) ** 2); cord(r, '#dcc690', [[x - half, y0 + n * .145, .2], [x + half, y0 + n * .145 + .03, .2]], .011); }
        for (const dx of [-.14, 0, .14]) cord(r, '#dcc690', [[x + dx, y0 - .57 * Math.sqrt(1 - (dx / .3) ** 2), .2], [x + dx, y0 + .57 * Math.sqrt(1 - (dx / .3) ** 2), .2]], .011);
      }
    },
    mailwall(r) {
      BLOCK(r, '#5a3c1e', 0, 2.3, .18, 3.9, 4.1, .24);
      for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) {
        const x = -1.62 + i * .54, y = .82 + j * .72;
        BLOCK(r, '#241608', x, y, .31, .44, .56, .04);
        if ((i * 5 + j * 3) % 4) BLOCK(r, ['#f1e9d2', '#e6d8b0', '#d8caa0'][(i + j) % 3], x + ((i * j) % 3 - 1) * .03, y - .08 + ((i + j) % 2) * .05, .36, .34, .24 + ((i + 2 * j) % 3) * .08, .06, (i % 3 - 1) * .08, 0);
      }
      for (const y of [.46, 1.18, 1.9, 2.62, 3.34, 4.06]) BLOCK(r, '#8a6a42', 0, y, .45, 3.9, .07, .38);
      for (let i = 0; i < 8; i++) BLOCK(r, '#8a6a42', -1.89 + i * .54, 2.26, .45, .06, 3.65, .38);
    },
    engine(r) {
      for (const x of [-.9, .9]) { r.limb('#c98a20', [x, 0, .35], [x * .5, 1.6, .9], .09); r.limb('#c98a20', [x, 0, 1.55], [x * .5, 1.6, .9], .09); }
      BLOCK(r, '#a8721c', 0, 1.6, .9, 1.1, .16, .4);
      r.draw('tube', '#4a525a', [0, 2.35, .9], [.55, .9, .55], UP, 0, .7); r.draw('disc', '#2b323a', [0, 2.35, 1.36], [.55, 1, .55], UP, 0, .6);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU, at = k => [Math.sin(a) * k, 2.35 + Math.cos(a) * k, .95];
        r.limb('#8d969f', at(.45), at(1.05), .17, .15); r.limb('#2b323a', at(1.05), at(1.16), .2);
        for (const k of [.66, .84]) r.draw('ring', '#c9ced4', at(k), [.18, .18, .4], UP, -a, .8);
      }
      BULB(r, '#8d969f', [0, 2.35, 1.5], .2, .2, .26);
    },
    chairs(r) {
      for (const [x, z] of [[-.9, .8], [.9, .95]]) {
        BLOCK(r, '#3a2014', x, 1.25, z, 1.3, .3, 1.1, 0, .5); BLOCK(r, '#4a2818', x, 2.2, z - .5, 1.3, 1.7, .26, 0, .5);
        r.draw('blob', '#4a2818', [x, 3.05, z - .5], [.66, .2, .16], 0, 0, .5);
        for (const k of [-1, 1]) { BLOCK(r, '#4a525a', x + k * .73, 1.75, z, .16, .14, 1, 0, .8); BLOCK(r, '#4a525a', x + k * .73, 1.42, z + .3, .12, .6, .12, 0, .8); }
        ROD(r, '#3b3f44', x, .62, z, .14, 1.1, .8); ROD(r, '#3b3f44', x, .07, z, .55, .12, .8);
      }
    },
    palm(r) {
      ROD(r, '#8a5434', 0, .55, 1, .62, 1.1, .2); ROD(r, '#a86a42', 0, 1.12, 1, .7, .14, .2); LID(r, '#3a2814', 0, 1.16, 1, .62);
      r.limb('#6a4a24', [0, 1.1, 1], [.18, 3, 1], .16, .11);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, out = .8 + (i % 3) * .25, c = i % 2 ? '#3f6a2c' : '#2f5a26';
        const mid = [.18 + Math.cos(a) * out * .7, 3.6 - (i % 3) * .2, 1 + Math.sin(a) * out * .5], end = [.18 + Math.cos(a) * out * 1.6, 3 - (i % 3) * .35, 1 + Math.sin(a) * out * .9];
        r.limb(c, [.18, 3, 1], mid, .1, .13); r.limb(c, mid, end, .13, .02);
      }
    },
    duffels(r) {
      // two kit bags standing, soft and leaning, and one lying in front of them
      const cloth = { pattern: 1 }, strap = '#a39562';
      for (const [x, z, tall, lean, c] of [[-.42, .62, 1.5, .1, '#4f5a30'], [.42, .55, 1.32, -.12, '#5d5736']]) {
        r.sweep(c, [[x, .05, z, .3], [x, .14, z, .37], [x + lean * .2, tall * .36, z, .345], [x + lean * .5, tall * .62, z, .36], [x + lean * .9, tall * .86, z, .32], [x + lean * 1.1, tall * .97, z, .17], [x + lean * 1.2, tall * 1.04, z, .1], [x + lean * 1.3, tall * 1.13, z, .15], [x + lean * 1.3, tall * 1.17, z, .07]], .06, cloth);
        r.draw('rim', '#c9c19a', [x + lean * 1.18, tall * 1.03, z], [.11, .11, .9], UP, 0, .2);
        r.sweep(strap, [[x + lean * 1.1, tall * .98, z + .14, .024], [x + lean + .05, tall * .8, z + .36, .026], [x + lean * .4 + .07, tall * .46, z + .385, .026], [x + .05, .18, z + .375, .026]], .1, cloth);
      }
      r.sweep('#47522c', [[-.78, .26, 1.3, .2], [-.72, .29, 1.3, .27], [-.3, .28, 1.33, .3], [.2, .28, 1.36, .29], [.5, .27, 1.38, .25], [.62, .26, 1.39, .11], [.7, .27, 1.4, .09], [.78, .28, 1.41, .14]], .06, cloth);
      r.sweep(strap, [[-.7, .46, 1.46, .024], [-.35, .6, 1.5, .024], [.15, .6, 1.52, .024], [.5, .44, 1.5, .024]], .1, cloth);
    },
    cratelamp(r, tex) {
      r.draw('box', '#fff', [0, .6, .8], [1.2, 1.2, 1.2], 0, 0, .1, { tex: tex.crate, ry: .2 });
      ROD(r, '#3b4230', -.18, 1.25, .8, .17, .1, .6); BULB(r, '#ffd27a', [-.18, 1.45, .8], .11, .16, .11); r.draw('cap', '#3b4230', [-.18, 1.61, .8], [.16, .1, .16], 0, 0, .6);
      for (let i = 0; i < 4; i++) { const a = i * UP + .7; r.limb('#3b4230', [-.18 + Math.cos(a) * .15, 1.28, .8 + Math.sin(a) * .15], [-.18 + Math.cos(a) * .11, 1.62, .8 + Math.sin(a) * .11], .012); }
      ROD(r, '#8d969f', .3, 1.34, .98, .1, .26, .7); LID(r, '#2a1406', .3, 1.47, .98, .09);
      BLOCK(r, '#e8e0c4', .2, 1.212, .55, .5, .015, .36, -.3, 0);
    },
    stool(r) {
      ROD(r, '#6b4a26', 0, .9, .8, .52, .14, .3); LID(r, '#7d5a32', 0, .98, .8, .52, .3);
      for (let i = 0; i < 3; i++) { const a = i * 2.1; r.limb('#4a3418', [Math.cos(a) * .3, .85, .8 + Math.sin(a) * .3], [Math.cos(a) * .46, 0, .8 + Math.sin(a) * .46], .065); }
      helmetAt(r, 0, 1.04, .8);
      for (const x of [.72, 1.02]) { ROD(r, '#2a1c10', x, .34, 1.05, .12, .6, .4); BLOCK(r, '#2a1c10', x, .09, 1.2, .25, .18, .44, -.1, .4); }
    },
    jerrycans(r) {
      [[-.5, .65, .1], [.05, .7, -.08], [.6, .95, .3]].forEach(([x, z, a], i) => {
        const body = i === 2 ? '#8a3a2a' : '#4f5a30', edge = i === 2 ? '#9c4836' : '#5f6b3c', at = (dx, y, dz) => [x + Math.cos(a) * dx + Math.sin(a) * dz, y, z - Math.sin(a) * dx + Math.cos(a) * dz];
        BLOCK(r, body, x, .54, z, .44, 1.04, .78, a, .35); r.draw('box', body, at(0, 1.07, -.06), [.44, .1, .6], 0, 0, .35, { ry: a });
        for (const k of [-1, 1]) {
          for (const s of [-1, 1]) r.sweep(edge, [[...at(k * .222, .14, -s * .29), .024], [...at(k * .222, .94, s * .29), .024]], .4);
          for (const s of [-1, 1]) r.sweep(edge, [[...at(k * .215, .03, s * .385), .022], [...at(k * .215, 1.05, s * .385), .022]], .4);
        }
        for (const dx of [-.13, 0, .13]) r.sweep(edge, [[...at(dx, 1.1, -.28), .02], [...at(dx, 1.2, -.22), .02], [...at(dx, 1.2, .0), .02], [...at(dx, 1.11, .06), .02]], .4);
        r.sweep('#2c3018', [[...at(0, 1.06, .27), .075], [...at(0, 1.2, .33), .075]], .6);
        BLOCK(r, '#e8e2cc', x, .62, z + .4, .28, .12, .01, a, 0);
      });
    },
    firewood(r) {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 5 - j; i++) {
        const x = -.85 + i * .42 + j * .21, y = .2 + j * .35;
        r.limb(['#6a4424', '#5a3818', '#75502c'][(i + j) % 3], [x, y, .4], [x + ((i + j) % 2) * .03, y, 1.3], .2);
        r.draw('disc', '#c29a62', [x + ((i + j) % 2) * .03, y, 1.51], [.14, 1, .14], UP, 0, .1);
      }
      // the chopping block, with the axe left in it
      ROD(r, '#5f3f22', 1.55, .36, 1.05, .36, .72, .05); LID(r, '#c29a62', 1.55, .722, 1.05, .36, .1); for (const k of [.24, .12]) r.draw('rim', '#9a7442', [1.55, .724, 1.05], [k, k, .1], UP, 0, .1);
      r.draw('box', '#8d949b', [1.55, .8, 1.05], [.07, .24, .3], .5, 0, .8); r.sweep('#9a6a34', [[1.55, .84, .98, .036], [1.55, 1.08, 1.34, .034], [1.55, 1.3, 1.66, .038], [1.55, 1.4, 1.84, .046]], .4);
    },
    mailbags(r, tex) {
      [[-.45, .7, .1], [.5, .85, -.14]].forEach(([x, z, lean]) => {
        r.sweep('#a89466', [[x, .06, z, .4], [x, .2, z, .5], [x + lean * .3, .5, z, .49], [x + lean * .8, .86, z, .43], [x + lean * 1.4, 1.08, z, .27], [x + lean * 1.7, 1.2, z, .12], [x + lean * 2, 1.32, z, .18], [x + lean * 2.2, 1.44, z, .24]], .05, { pattern: 1, mouth: '#4a3d22' });
        r.draw('ring', '#4a3a1c', [x + lean * 1.72, 1.2, z], [.125, .125, .5], UP, 0, .1); cord(r, '#4a3a1c', [[x + lean * 1.7, 1.2, z + .13], [x + lean * 1.5 + .06, 1.02, z + .34], [x + lean + .04, .86, z + .46]], .0125);
        if (tex.label) r.draw('plane', '#fff', [x + lean * .3, .52, z + .505], [.62, 1, .3], UP, 0, 0, { tex: tex.label, unlit: .3 });
      });
      for (const [x, a] of [[.1, .4], [-.05, -.2]]) BLOCK(r, '#f1e9d2', x + .9, .03, 1.5 + a, .5, .02, .32, a, 0);
    },
    coil(r) {
      const hemp = { pattern: 1 };
      for (let i = 0; i < 9; i++) { const ring = i % 3, up = Math.floor(i / 3); r.draw('rim', ['#c4a76e', '#b3955c', '#cdb27c'][(i * 2 + up) % 3], [((i * 5) % 4 - 1.5) * .012, .05 + up * .092, .85 + ((i * 7) % 4 - 1.5) * .012], [.66 - ring * .105, .66 - ring * .105, 1.1 - ring * .05], UP, ((i * 3) % 3 - 1) * .02, .08, hemp); }
      r.sweep('#c4a76e', [[-.3, .3, .5, .05], [.1, .36, .6, .05], [.45, .3, .95, .05], [.72, .1, 1.3, .05], [1, .055, 1.5, .05], [1.35, .055, 1.42, .05]], .08, hemp);
      ROD(r, '#2b2f33', -1, .55, .75, .34, 1.1, .6); r.draw('cap', '#2b2f33', [-1, 1.1, .75], [.34, .2, .34], 0, 0, .6); r.draw('ring', '#c89b4a', [-1, .85, .75], [.34, .34, .2], UP, 0, .8);
    },
    bandstand(r, tex) {
      // a tuba on its rest, a snare drum and two music stands
      for (const k of [.78, .58]) r.draw('ring', BRASS, [-.7, 1.5, .8], [k, k, .9], 0, .2, .85);
      r.limb('#d8b04a', [-.55, 1.4, .95], [-.35, 2.7, .95], .15, .2); r.draw('cone', '#e8c460', [-.3, 3.05, .95], [.62, -.7, .62], 0, -.15, .9);
      r.draw('rim', '#f0d880', [-.25, 3.4, .95], [.6, .6, .5], UP, -.15, .9);
      for (const x of [-.95, -.75, -.55]) ROD(r, '#f0d880', x, 2.05, 1.32, .06, .5, .9);
      BLOCK(r, '#4a2c14', -.7, .4, .8, 1, .8, .7);
      ROD(r, '#a8242c', .75, 1.5, 1.2, .48, .46, .4); LID(r, '#efe6cc', .75, 1.74, 1.2, .48); for (const y of [1.3, 1.72]) r.draw('ring', BRASS, [.75, y, 1.2], [.48, .48, .3], UP, 0, .8);
      for (let i = 0; i < 3; i++) { const a = i * 2.1; r.limb('#8d969f', [.75, 1, 1.2], [.75 + Math.cos(a) * .48, 0, 1.2 + Math.sin(a) * .48], .035); } r.limb('#8d969f', [.75, 1, 1.2], [.75, 1.3, 1.2], .05);
      for (const [x, z] of [[.15, 2], [1.45, .7]]) {
        r.limb('#2b2f33', [x, 0, z], [x, 2.1, z], .04); for (const k of [-.3, .3]) r.limb('#2b2f33', [x, .35, z], [x + k, 0, z + .2], .03);
        BLOCK(r, '#2b2f33', x, 2.35, z, .85, .6, .05);
        if (tex.music) r.draw('plane', '#fff', [x, 2.37, z + .035], [.72, 1, .52], UP, 0, 0, { tex: tex.music, unlit: .4 });
      }
    },
    lockers: stocked('lockers'), sacks: stocked('sacks'), parcels: stocked('parcels'), bags: stocked('bags'), ammo: stocked('ammo'),
    drums: stocked('drums'), lumber: stocked('lumber'), barrels: stocked('barrels'),
  };

  // A lamp on a cord from the rafters.
  function hanging(r, tex, x, y, z) {
    r.limb('#1c1610', [x, 6.2, z], [x, y + .3, z], .02);
    r.draw('cone', '#3b4230', [x, y + .2, z], [.46, .36, .46], 0, 0, .6);
    BULB(r, '#ffe2a0', [x, y - .03, z], .15, .12, .15);
  }
  const glow = (r, tex, at, size) => r.draw('plane', '#fff', at, [size, 1, size], UP, 0, 0, { tex: tex.glow, unlit: 1, soft: true });
  const shade_ = (r, tex, x, z, w, d, FLOOR, ry = 0) => r.draw('plane', '#fff', [x, FLOOR + .05, z], [w, 1, d], 0, 0, 0, { tex: tex.shadow, unlit: 1, soft: true, ry });

  // The land outside hangs beyond the walls. Your eyes stay in one place (eye, from world.js), so it is enough that
  // each part is as far off, and as large, as makes the skyline level with them and everything one scale all round.
  const SPREAD = 1444;
  function beyond(r, tex, t, name, side, eye) {
    const [p0, p1, q0, q1] = scenery.openings[side][name], back = name === 'back', away = back ? (eye[2] + 7.6) * 1.082 : 13.4, unit = SPREAD / away;
    const size = [(p1 - p0) / unit, 1, (q1 - q0) / unit], y = eye[1] + (scenery.horizon - (q0 + q1) / 2) / unit, sheet = { tex: tex[back ? 'outBack' : name === 'door' ? 'outDoor' : 'outWindow'], unlit: 1 };
    r.mood(2);
    if (back) return r.draw('plane', '#fff', [(PANE.x0 + PANE.x1) / 2 * 1.082, y, eye[2] - away], size, UP, 0, 0, sheet);
    const k = name === 'door' ? side : -side;
    r.draw('plane', '#fff', [k * away, y, eye[2] + ((DOOR.z0 + DOOR.z1) / 2 - eye[2]) * away / 9.4], size, UP, 0, 0, { ...sheet, ry: -k * UP });
  }

  // The door or window in one side wall, and what is out there.
  function opening(r, tex, t, k, door, FLOOR, eye) {
    const o = door ? DOOR : WINDOW, mid = (o.z0 + o.z1) / 2, wide = o.z1 - o.z0, tall = o.y1 - o.y0, cy = (o.y0 + o.y1) / 2, x = k * 9.4;
    // out of doors
    beyond(r, tex, t, door ? 'door' : 'window', door ? k : -k, eye);
    if (!door) { /* the ground is out of sight below the sill */ }
    else if (t.view === 'sea') { for (const y of [1.1, 2.3]) r.limb('#8d969f', [k * 12.5, FLOOR + y, mid - 4], [k * 12.5, FLOOR + y, mid + 2], .07); for (let z = -4; z <= 2; z += 1.5) r.limb('#8d969f', [k * 12.5, FLOOR, mid + z], [k * 12.5, FLOOR + 2.3, mid + z], .07); }
    // the frame, deep enough to show how thick the wall is
    r.mood(1);
    const wood = t.wall[0] === 'steel' ? '#4a525a' : '#4a2c14';
    for (const z of [o.z0, o.z1]) BLOCK(r, wood, x + k * .12, cy, z, .55, tall + .1, .2);
    BLOCK(r, wood, x + k * .12, o.y1, mid, .6, .24, wide + .45);
    if (door) {
      BLOCK(r, '#2a1a0c', x + k * .12, FLOOR + .06, mid, .62, .1, wide);
      if (t.view !== 'sea') ['#8a6c48', '#7c603e', '#947550'].forEach((c, i) => BLOCK(r, c, x + k * (.58 + i * .34), FLOOR + .03, mid, .32, .1, wide + .7, 0, .05)); // a boarded step
      // the door itself, opened outward: its inner face, a little out from it (up) and so far along from the hinge
      const a = .43, dx = k * Math.cos(a), dz = -Math.sin(a), turn = Math.atan2(dx, dz), len = wide - .12, steel = t.wall[0] === 'steel';
      const at = (along, y, up) => [x + k * .36 + dx * along - k * dz * up, FLOOR + y, o.z0 + .1 + dz * along + Math.abs(dx) * up];
      const part = (color, along, y, up, long, high, deep, shine) => r.draw('box', color, at(along, y, up), [deep, high, long], 0, 0, shine, { ry: turn });
      part(steel ? '#66707a' : '#6b4a26', len / 2, tall / 2 + .05, 0, len, tall - .2, .12, steel ? .5 : .15);
      if (!steel) for (let i = 1; i < 6; i++) part('#33200e', (len * i) / 6, tall / 2 + .05, .062, .025, tall - .24, .006, 0);
      for (const y of steel ? [.35, tall - .25] : [.6, 2.6, 4.5]) part(steel ? '#4a525a' : '#4a3016', len / 2, y, .085, len - .1, steel ? .1 : .24, .05, .3);
      for (const y of [.6, 4.5]) part('#1c1a18', .32, y, .12, .64, .09, .02, .6);
      r.draw('blob', BRASS, at(len - .22, 2.45, .15), [.075, .075, .075], 0, 0, .9); part(BRASS, len - .22, 2.45, .075, .12, .34, .03, .8);
    } else {
      BLOCK(r, wood, x - k * .12, o.y0 - .08, mid, .8, .16, wide + .5);
      BLOCK(r, wood, x + k * .1, cy, mid, .1, tall, .09); BLOCK(r, wood, x + k * .1, cy, mid, .1, .09, wide);
      bottle(r, x - k * .16, o.y0, o.z0 + .4, '#2f5a34'); ROD(r, '#d8d8d0', x - k * .16, o.y0 + .16, o.z1 - .45, .13, .32, .7);
    }
  }

  // The room itself. FLOOR is the height of the floor, and eye is where you look at it from.
  function room(r, id, tex, FLOOR, eye = [0, .72, 2.98]) {
    const t = theme(id), plan = layout(id), day = DAY[t.view].map(v => v / 255);
    const doorAt = [plan.door * 8.4, -.6, -.9], windowAt = [-plan.door * 8.4, .6, -.9];
    r.lamps([
      [[0, 4.2, 0], [.85, .66, .42]], [[-3.05, 2.5, -6.7], [.34, .24, .13]], [[3.05, 2.5, -6.7], [.34, .24, .13]],
      [doorAt, day.map(v => v * .95)], [windowAt, day.map(v => v * .75)],
      [[-6.6, 3.1, -4.2], [.8, .57, .3]], [[6.6, 3.1, -4.2], [.8, .57, .3]], [[0, 3.6, -3.8], [.3, .23, .15]],
    ]);
    r.place();
    r.mood(1);
    r.draw('plane', '#fff', [0, FLOOR, 0], [20, 1, 20], 0, 0, 0, { tex: tex.floor, unlit: .55 });
    if (tex.rug) r.draw('plane', '#fff', [0, FLOOR + .02, 0], [10.6, 1, 10.6], 0, 0, 0, { tex: tex.rug, unlit: .55 });
    r.draw('plane', '#fff', [0, 1.45, -7.6], [20, 1, 10], UP, 0, 0, { tex: tex.back, unlit: 1 });
    for (const k of [-1, 1]) r.draw('plane', '#fff', [k * 9.4, 1.45, 0], [20, 1, 10], UP, 0, 0, { tex: k < 0 ? tex.left : tex.right, unlit: 1, ry: -k * UP });
    const walls = WALLS.get(THEMES[id] ? id : 'easy');
    hangings(r, tex, t, walls.back, (x, y, out) => r.place([x, y, -7.6 + out]));
    for (const k of [-1, 1]) hangings(r, tex, t, walls[k < 0 ? 'left' : 'right'], (z, y, out) => r.place([k * (9.4 - out), y, z], -k * UP));
    r.place();
    // the rod the unit's banner hangs from
    r.limb('#3a2410', [-2.85, 3.8, -7.48], [2.85, 3.8, -7.48], .05); for (const k of [-1, 1]) { r.draw('blob', GOLD, [k * 2.92, 3.8, -7.48], [.1, .1, .1], 0, 0, .9); BLOCK(r, '#2a1a0c', k * 2.3, 3.8, -7.54, .08, .16, .14); }
    for (const x of [-3.05, 3.05]) { // wall lamps
      r.draw('box', '#2a1a0c', [x, 2.6, -7.52], [.22, .5, .08], 0, 0, .3);
      r.limb('#8a6a30', [x, 2.45, -7.5], [x, 2.34, -7.2], .035);
      BULB(r, '#ffdc90', [x, 2.56, -7.18], .15, .2, .15);
      r.draw('cap', '#8a6a30', [x, 2.72, -7.18], [.22, .14, .22], 0, 0, .7); r.draw('tube', '#8a6a30', [x, 2.35, -7.18], [.13, .07, .13], 0, 0, .7);
      for (const dx of [-.14, .14]) r.limb('#6a5024', [x + dx, 2.37, -7.14], [x + dx, 2.72, -7.14], .014);
    }
    // For anyone who looks up or round: the wall behind and a beamed ceiling.
    r.draw('plane', '#c8c0b8', [0, 1.45, 9.6], [20, 1, 10], -UP, 0, 0, { tex: tex.side, unlit: 1 });
    r.draw('plane', '#fff', [0, 6.35, 0], [20, 1, 20], UP * 2, 0, 0, { tex: tex.side, unlit: .35 });
    for (const z of [-5.6, -2.55, .75, 4.1]) {
      BLOCK(r, '#4a2e14', 0, 6.15, z, 19, .36, .44);
      for (const k of [-1, 1]) r.limb('#3e2610', [k * 9.1, 4.7, z], [k * 7.7, 6.05, z], .13);
    }
    BLOCK(r, '#3e2610', 0, 6.3, -.6, .4, .24, 14);
    // Posts, a beam along each wall, the rail and the skirting, all standing proud of the wall.
    for (const k of [-1, 1]) {
      for (const z of [-7.38, -2.55, .75, 4.1]) { BLOCK(r, '#4a2c14', k * 9.18, 1.4, z, .4, 9.9, .4); BLOCK(r, '#35200e', k * 9.14, FLOOR + .2, z, .52, .4, .52); }
      BLOCK(r, '#4a2e14', k * 9.24, 4.55, 1, .3, .3, 17);
      const gap = k === plan.door;
      for (const [y, h, d] of [[-.4, .16, .14], [FLOOR + .18, .36, .1]]) {
        if (gap || y < -1) { BLOCK(r, '#6b4a26', k * 9.34, y, (-7.6 + DOOR.z0) / 2, d, h, DOOR.z0 + 7.6); BLOCK(r, '#6b4a26', k * 9.34, y, (DOOR.z1 + 9.6) / 2, d, h, 9.6 - DOOR.z1); }
        else BLOCK(r, '#6b4a26', k * 9.34, y, 1, d, h, 17.2);
      }
    }
    BLOCK(r, '#6b4a26', 0, -.4, -7.52, 18.6, .16, .14); BLOCK(r, '#4a2c14', 0, FLOOR + .18, -7.52, 18.6, .36, .1);
    for (const k of [-1, 1]) opening(r, tex, t, k, k === plan.door, FLOOR, eye);
    beyond(r, tex, t, 'back', plan.door, eye);
    r.mood(1);
    if (t.view !== 'sea') { // the frame of the window in the back wall
      const wood = t.wall[0] === 'steel' ? '#4a525a' : '#4a2c14', x = (PANE.x0 + PANE.x1) / 2, y = (PANE.y0 + PANE.y1) / 2, w = PANE.x1 - PANE.x0, h = PANE.y1 - PANE.y0;
      for (const at of [PANE.x0, PANE.x1]) BLOCK(r, wood, at, y, -7.6, .16, h + .1, .4);
      BLOCK(r, wood, x, PANE.y1, -7.6, w + .36, .18, .44); BLOCK(r, wood, x, PANE.y0 - .06, -7.5, w + .44, .14, .62);
      BLOCK(r, wood, x, y, -7.62, .07, h, .1); for (const at of [1 / 3, 2 / 3]) BLOCK(r, wood, x, PANE.y0 + h * at, -7.62, w, .06, .1);
    }
    r.mood(1);
    // Shade under everything that stands on the floor, and daylight lying across it.
    shade_(r, tex, 0, 0, 9, 9, FLOOR);
    for (const [x, z] of [[0, 3.45], [-3.45, 0], [0, -3.45], [3.45, 0]]) shade_(r, tex, x, z, 2.8, 2.8, FLOOR + .01);
    for (const k of [-1, 1]) for (const z of [-4.9, 2.25, 6.35]) shade_(r, tex, k * 8.3, z, 2.9, 4.6, FLOOR);
    for (const x of [-4.7, 4.7]) shade_(r, tex, x, -6.4, 4, 2.6, FLOOR);
    const kit = (KIT[id] || KIT.easy).map((name, i) => { const k = i < 2 ? -1 : 1; return { name, k, ...(i % 2 ? k === plan.door ? { x: 6.3, z: 1.4 } : { x: 8.4, z: -.9 } : { x: 6, z: -3.7 }) }; }).filter(item => item.name);
    for (const item of kit) shade_(r, tex, item.k * item.x, item.z, 2.6, 2.8, FLOOR + .012);
    r.mood(2);
    r.draw('plane', '#fff', [plan.door * 6.9, FLOOR + .07, (DOOR.z0 + DOOR.z1) / 2 + .2], [4.4, 1, 5], 0, 0, 0, { tex: tex.spill, unlit: 1, soft: true, ry: -plan.door * UP });
    r.draw('plane', '#fff', [-plan.door * 7.6, FLOOR + .07, (WINDOW.z0 + WINDOW.z1) / 2 + .4], [3.6, 1, 3.4], 0, 0, 0, { tex: tex.spill, unlit: 1, soft: true, ry: plan.door * UP });
    r.mood(1);
    t.stock.forEach((kind, i) => { r.place(kind === 'hearth' ? [4.65, FLOOR, -7.25] : [i ? 4.7 : -4.7, FLOOR, -6.5], kind === 'hearth' ? 0 : i ? -.3 : .3); STOCK[kind](r, tex); });
    for (const k of [-1, 1]) {
      const side = k < 0 ? 0 : 1;
      for (const [name, z] of [[plan.far[side], -4.9], [plan.near[side], 2.25], [plan.far[1 - side], 6.35]]) { // the last is beside your own chair
        r.place([k * 9.36, FLOOR, z], -k * UP);
        FURNITURE[name](r, tex, t);
      }
    }
    for (const item of kit) {
      r.place([item.k * (item.x + .8), FLOOR, item.z], -item.k * UP);
      FURNITURE[item.name](r, tex, t);
    }
    r.place();
    for (const k of [-1, 1]) {
      hanging(r, tex, k * 6.6, 3.2, -4.2);
      r.draw('plane', '#fff', [k * 5.7, 4.75, -5.35], [1.3, 1, 2.6], UP, 0, 0, { tex: tex.pennant, unlit: .7 });
      r.limb(BRASS, [k * 5.7 - .75, 6.04, -5.35], [k * 5.7 + .75, 6.04, -5.35], .05);
      if (plan.net) r.draw('plane', '#fff', [k * 7.9, 5.5, -1], [3.6, 1, 9], 0, -k * .5, 0, { tex: tex.net, unlit: .6 });
    }
    // The lamp over the table.
    r.limb('#1c1610', [0, 6.2, 0], [0, 4.7, 0], .025);
    r.draw('cap', '#35402a', [0, 4.5, 0], [.85, .45, .85], 0, 0, .5);
    BULB(r, '#ffe2a0', [0, 4.44, 0], .26, .18, .26);
    // Halos round the flames, last so that everything behind them is already there.
    r.mood(2);
    for (const k of [-1, 1]) { glow(r, tex, [k * 3.05, 2.56, -7.08], 1.7); glow(r, tex, [k * 6.6, 3.17, -4.05], 1.5); }
    r.mood(0);
  }

  // ---------- the chairs round the table ----------
  // What each lobby's chairs are made of: varnished wood unless the unit sat on something else.

  // An armchair, drawn in a player's own space: the seat at -1.95, the table toward +z.
  function chair(r, id, tex, FLOOR) {
    const t = theme(id), seat = -1.95, foot = FLOOR + .1, shine = .55;
    // the same timber as the table: along the length of turned parts, and round the seat frame and its beading
    const skin = { pattern: 0, tex: tex.post, unlit: .1 }, band = { pattern: 0, tex: tex.band, unlit: .1 }, plain = { pattern: 0 };
    const turned = points => r.sweep('#fff', points, shine, skin);
    const brass = (at, size, gleam = .85) => r.draw('blob', BRASS, at, size, 0, 0, gleam, plain);

    // the seat: a deep frame with a beaded edge, nailed leather and a piped, buttoned cushion
    r.draw('tube', '#fff', [0, seat - .03, -.05], [.83, .2, .77], 0, 0, shine, band);
    r.draw('rim', '#fff', [0, seat + .07, -.05], [.83, .77, .5], UP, 0, shine, band);
    r.draw('rim', '#fff', [0, seat - .13, -.05], [.83, .77, .4], UP, 0, shine, band);
    r.draw('disc', t.color, [0, seat + .072, -.05], [.82, 1, .76], 0, 0, .15, plain);
    r.draw('ball', t.color, [0, seat + .08, -.04], [.72, .11, .66], 0, 0, .3, plain);
    r.draw('rim', '#1c1008', [0, seat + .095, -.04], [.73, .67, .3], UP, 0, .3, plain);
    for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; brass([Math.cos(a) * .838, seat - .045, -.05 + Math.sin(a) * .778], [.027, .027, .027]); }

    for (const k of [-1, 1]) {
      // front legs, turned on a lathe, in brass shoes
      turned([[k * .6, seat - .08, .47, .11], [k * .61, seat - .22, .475, .125], [k * .615, seat - .34, .48, .07], [k * .63, seat - .72, .49, .115],
        [k * .65, seat - 1.2, .5, .065], [k * .66, seat - 1.34, .505, .09], [k * .665, foot + .06, .51, .055]]);
      r.draw('tube', BRASS, [k * .665, foot + .02, .51], [.072, .15, .072], 0, 0, .85, plain);
      // back legs run on up into the posts, leaning back and opening wider than the shoulders
      turned([[k * .66, foot, -.92, .068], [k * .6, -2.75, -.7, .085], [k * .6, seat, -.66, .11], [k * .7, -1.3, -.73, .085],
        [k * .84, -.6, -.8, .075], [k * .93, -.02, -.87, .085], [k * .95, .2, -.89, .06]]);
      r.draw('tube', BRASS, [k * .66, foot + .02, -.92], [.085, .15, .085], 0, 0, .85, plain);
      for (const [x, y, z] of [[k * .72, -1.2, -.74], [k * .9, -.22, -.85]]) r.draw('rim', BRASS, [x, y, z], [.092, .092, .2], UP, 0, .85, plain);
      r.draw('rim', BRASS, [k * .95, .22, -.89], [.07, .07, .2], UP, 0, .85, plain); brass([k * .955, .31, -.895], [.095, .105, .095]); brass([k * .957, .43, -.897], [.035, .045, .035]);
      // arms: from the post round to a scrolled hand rest, on two turned spindles
      turned([[k * .8, -1.2, -.75, .07], [k * 1.0, -1.36, -.52, .078], [k * 1.08, -1.43, -.1, .085], [k * 1.09, -1.43, .24, .09], [k * 1.06, -1.47, .4, .075]]);
      for (const [z, x] of [[.2, 1.07], [-.34, 1.04]]) turned([[k * .76, seat, z, .06], [k * .86, seat + .14, z, .08], [k * .94, seat + .3, z, .045], [k * x, -1.45, z, .06]]);
      r.draw('blob', '#fff', [k * 1.06, -1.47, .43], [.105, .105, .09], 0, 0, shine, skin);
      brass([k * 1.06, -1.47, .52], [.04, .04, .02]);
      // side stretcher
      turned([[k * .655, foot + .42, .5, .045], [k * .65, foot + .45, -.1, .07], [k * .64, foot + .42, -.8, .045]]);
    }
    turned([[-.65, foot + .45, -.1, .045], [0, foot + .45, -.1, .07], [.65, foot + .45, -.1, .045]]);

    // the back: a bowed crest rail, a lower rail, spindles and an upholstered panel with a nailed border
    turned([[-.94, -.06, -.875, .075], [-.5, .08, -.94, .1], [0, .17, -.965, .115], [.5, .08, -.94, .1], [.94, -.06, -.875, .075]]);
    turned([[-.9, -.22, -.86, .042], [-.45, -.11, -.905, .048], [0, -.06, -.925, .05], [.45, -.11, -.905, .048], [.9, -.22, -.86, .042]]);
    turned([[-.7, -1.32, -.73, .055], [0, -1.32, -.8, .07], [.7, -1.32, -.73, .055]]);
    for (const x of [-.66, .66]) turned([[x, -1.32, -.74, .04], [x * 1.06, -.95, -.78, .058], [x * 1.12, -.55, -.83, .036], [x * 1.18, -.14, -.875, .045]]);
    r.draw('ball', '#fff', [0, -.68, -.82], [.6, .56, .055], 0, 0, shine, skin);
    for (const [dz, k] of [[.05, 1], [-.05, -1]]) { // both faces, for those who see it from behind
      r.draw('ball', t.color, [0, -.68, -.82 + dz * .6], [.53, .49, .06], 0, 0, .3, plain);
      for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; brass([Math.cos(a) * .55, -.68 + Math.sin(a) * .51, -.82 + dz], [.022, .022, .016]); }
      for (const [x, y] of [[-.22, -.5], [.22, -.5], [0, -.68], [-.22, -.86], [.22, -.86]]) r.draw('blob', '#1c1008', [x, y, -.82 + dz * .6 + k * .057], [.028, .028, .012], 0, 0, .5, plain);
    }
    // the unit's brass plate on the crest
    for (const k of [-1, 1]) {
      r.draw('disc', BRASS, [0, .17, -.965 + k * .12], [.1, 1, .1], k * UP, 0, .85, plain);
      r.draw('disc', t.color, [0, .17, -.965 + k * .125], [.058, 1, .058], k * UP, 0, .3, plain);
      brass([0, .17, -.965 + k * .128], [.024, .024, .012]);
    }
  }

  // The card table. hop lifts what is standing on it when a card is slammed down.
  // The turned shapes are made once for each renderer.
  const REACH = { blueprint: 1.82, music: 1.95, dice: 2, compass: 2, map: 2.02, score: 2.02 }; // the larger things stand further in, off the rail
  const turnery = new WeakMap();
  function turnedParts(r) {
    if (!turnery.has(r)) turnery.set(r, { rail: r.lathe(RAIL, 160), pedestal: r.lathe(BALUSTER, 48) });
    return turnery.get(r);
  }
  function table(r, id, tex, TOP, FLOOR, hop = 0) {
    const t = theme(id), parts = turnedParts(r), grain = { tex: tex.turned, pattern: 0 }, shade = TIMBER[wood(id)][1];
    r.place();
    // a turned pedestal on four curved feet in brass shoes
    r.draw(parts.pedestal, '#fff', [0, TOP - .24, 0], [1, (TOP - .24 - FLOOR - .14) / 2, 1], 0, 0, .45, grain);
    for (const [y, w] of [[TOP - .37, .565], [FLOOR + .62, .43]]) r.draw('ring', BRASS, [0, y, 0], [w, w, .32], UP, 0, .85);
    r.draw('ball', shade, [0, FLOOR + .14, 0], [.66, .2, .66], 0, 0, .45);
    for (let i = 0; i < 4; i++) {
      const a = i * UP + .785, c = Math.cos(a), s = Math.sin(a), at = (d, y, w) => [c * d, FLOOR + y, s * d, w];
      r.sweep('#fff', [at(.34, .56, .17), at(.7, .52, .15), at(1.05, .29, .11), at(1.4, .12, .09), at(1.68, .12, .1)], .45, grain);
      r.draw('ball', BRASS, [c * 1.73, FLOOR + .11, s * 1.73], [.12, .1, .12], 0, 0, .8);
    }
    r.draw('tube', '#fff', [0, TOP - .165, 0], [2.79, .17, 2.79], 0, 0, .45, { tex: tex.apron });
    r.draw('disc', shade, [0, TOP - .25, 0], [2.79, 1, 2.79]);
    r.draw('plane', '#fff', [0, TOP, 0], [5.56, 1, 5.56], 0, 0, 0, { tex: tex.felt, unlit: .3 });
    r.draw(parts.rail, '#fff', [0, TOP, 0], [1, 1, 1], 0, 0, .75, { tex: tex.rail, unlit: .12 });
    // Set out at the four corners, clear of everyone's hands and the cards.
    t.props.forEach((name, i) => {
      const a = Math.PI / 4 + i * UP, out = REACH[name] || 2.12, x = Math.sin(a) * out, z = Math.cos(a) * out;
      r.place([x, TOP + .004 + hop, z], a + Math.PI);
      PROPS[name](r, tex, t);
    });
    r.place();
  }

  return { theme, paint, finer, room, table, chair };
})();
