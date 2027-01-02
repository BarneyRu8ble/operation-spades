'use strict';
// All artwork is drawn here in SVG, so there are no image files to host.
const SUIT_PATH = {
  S: 'M0-10C3-5 10-2 10 3.5C10 8 4.500 9 1.500 5.500Q2 9 4 10H-4Q-2 9-1.500 5.500C-4.500 9-10 8-10 3.500C-10-2-3-5 0-10Z',
  H: 'M0 10C-4 5-10 1-10-4C-10-10-2-11 0-5C2-11 10-10 10-4C10 1 4 5 0 10Z',
  D: 'M0-10Q3.500-4 8 0Q3.500 4 0 10Q-3.500 4-8 0Q-3.500-4 0-10Z',
  C: 'M0-10A4.600 4.600 0 0 1 3.200-2.100A4.600 4.600 0 1 1 1.200 4.500Q1.600 8.500 4 10H-4Q-1.600 8.500-1.200 4.500A4.600 4.600 0 1 1-3.200-2.100A4.600 4.600 0 0 1 0-10Z',
};
const ink = s => (s === 'H' || s === 'D' ? '#b5121b' : '#151515');
const pip = (s, x, y, size, flip) =>
  `<path d="${SUIT_PATH[s]}" fill="${ink(s)}" transform="translate(${x} ${y}) scale(${size / 20})${flip ? ' rotate(180)' : ''}"/>`;

const L = 33, M = 50, R = 67;
const PIPS = {
  2: [[M,28],[M,112]], 3: [[M,28],[M,70],[M,112]],
  4: [[L,28],[R,28],[L,112],[R,112]], 5: [[L,28],[R,28],[M,70],[L,112],[R,112]],
  6: [[L,28],[R,28],[L,70],[R,70],[L,112],[R,112]],
  7: [[L,28],[R,28],[M,49],[L,70],[R,70],[L,112],[R,112]],
  8: [[L,28],[R,28],[M,49],[L,70],[R,70],[M,91],[L,112],[R,112]],
  9: [[L,28],[R,28],[L,56],[R,56],[M,70],[L,84],[R,84],[L,112],[R,112]],
  10: [[L,28],[R,28],[M,42],[L,56],[R,56],[L,84],[R,84],[M,98],[L,112],[R,112]],
};

// The jacks, queens, kings and aces are a military set: a branch to each suit (spades Army, hearts Marines,
// diamonds Air Force, clubs Navy) and one person to each card, drawn as a single portrait. A jack is an
// enlisted trooper with the guidon, a queen a field officer with a laurel, a king a commander with a sabre,
// and an ace one of the branch's legends in front of a great suit mark. The art is original and uses no
// service's real emblem.
const COURT = (() => {
  const GOLD = '#dcae3c', LIGHT = '#f8e29a', DEEP = '#8a641a', CREAM = '#fbf5e4', STEEL = '#e6eaf0';
  const BRANCH = {
    S: { name: 'ARMY', frame: '#46512c', sky: ['#f8ecc9', '#dcc48a'] },
    H: { name: 'MARINES', frame: '#8f1d24', sky: ['#fdeeda', '#eeb087'] },
    D: { name: 'AIR FORCE', frame: '#2f4a80', sky: ['#93b7e8', '#eef6ff'] },
    C: { name: 'NAVY', frame: '#1b2547', sky: ['#bcd8e6', '#f7f6ec'] },
  };
  // Who is on each card. kind: lad, lass, or vet for the older hands.
  const WHO = {
    S11: { kind: 'lad', skin: '#c68a60', hair: '#35220f', eyes: '#5b3a1b' },
    S12: { kind: 'lass', skin: '#8d5a3a', hair: '#1a110b', eyes: '#3b2412' },
    S13: { kind: 'vet', skin: '#dfa683', hair: '#bdbbb4', eyes: '#4c6f91', moustache: '#d6d4ce' },
    S14: { kind: 'lad', skin: '#b57d55', hair: '#2a1b0f', eyes: '#5d7a3e', stubble: true, paint: true },
    H11: { kind: 'lad', skin: '#87573a', hair: '#15100c', eyes: '#3b2412' },
    H12: { kind: 'lass', skin: '#efc6a4', hair: '#9c5526', eyes: '#4f7048' },
    H13: { kind: 'vet', skin: '#b67c56', hair: '#8a8883', eyes: '#4a2f1a', moustache: '#a9a7a0' },
    H14: { kind: 'vet', skin: '#9a6444', hair: '#33302c', eyes: '#2f1d0f', stubble: true },
    D11: { kind: 'lad', skin: '#e9b892', hair: '#74461f', eyes: '#3f6f9a' },
    D12: { kind: 'lass', skin: '#a76d47', hair: '#231610', eyes: '#3b2412' },
    D13: { kind: 'vet', skin: '#74492f', hair: '#a7a59f', eyes: '#27170b', moustache: '#b9b7b1' },
    D14: { kind: 'lad', skin: '#e4ab85', hair: '#57331a', eyes: '#4b7aa0', moustache: '#5f381c' },
    C11: { kind: 'lad', skin: '#d7a273', hair: '#2a1a0f', eyes: '#4a2f1a' },
    C12: { kind: 'lass', skin: '#f0c4a1', hair: '#c09244', eyes: '#44719a' },
    C13: { kind: 'vet', skin: '#c2875f', hair: '#d2d1cc', eyes: '#5a7078', moustache: '#e4e3de' },
    C14: { kind: 'vet', skin: '#d29a73', hair: '#a9a49a', eyes: '#3f6f9a', beard: '#c9c5bc' },
  };

  // ---- drawing helpers
  const mix = (a, b, t) => {
    const part = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), to = part(b);
    return '#' + part(a).map((v, i) => Math.round(v + (to[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  const dim = (c, t = .35) => mix(c, '#000000', t), pale = (c, t = .3) => mix(c, '#ffffff', t);
  const shape = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
  const line = (d, color, width, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${extra}/>`;
  const oval = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"${extra}/>`;
  const box = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${extra}/>`;
  const op = v => ` opacity="${v}"`, edge = (color, width) => ` stroke="${color}" stroke-width="${width}"`;
  const dash = pattern => ` stroke-dasharray="${pattern}"`;
  const at = (x, y, art, turn = 0, size = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${art}</g>`;
  const flip = art => `<g transform="matrix(-1 0 0 1 100 0)">${art}</g>`; // the same thing on the other side
  const both = art => art + flip(art);
  const text = (x, y, size, fill, words, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${size}" fill="${fill}"${extra}>${words}</text>`;
  function star(x, y, r, fill, extra = '') {
    const p = i => { const a = i * Math.PI / 5, k = i % 2 ? r * .42 : r; return `${(x + Math.sin(a) * k).toFixed(2)} ${(y - Math.cos(a) * k).toFixed(2)}`; };
    return shape(`M${Array.from({ length: 10 }, (_, i) => p(i)).join('L')}Z`, fill, extra);
  }
  // A sergeant's stripes, point up (Army, Marines) or point down (Navy, Air Force).
  const chevrons = (x, y, half, n, color, width, gap = width * 1.9, down = false) =>
    Array.from({ length: n }, (_, i) => line(`M${x - half} ${y + (down ? -half * .7 : 0) + i * gap}L${x} ${y + (down ? 0 : -half * .7) + i * gap}L${x + half} ${y + (down ? -half * .7 : 0) + i * gap}`, color, width)).join('');
  const wings = (x, y, size, color) => at(x, y, shape('M0-1.200C3-2.600 7-2.800 10-2.200C8.600-1.200 8.800-.600 7.400 0C6.400.900 5.600.400 4.400 1.300C3 2 1.600 1.600 0 2C-1.600 1.600-3 2-4.400 1.300C-5.600.400-6.400.900-7.400 0C-8.800-.600-8.600-1.200-10-2.200C-7-2.800-3-2.600 0-1.200Z', color)
    + line('M3-1L8-1.800M3 0L6.500-.400M-3-1L-8-1.800M-3 0L-6.500-.400', dim(color), .25) + dot(0, 0, 2, color, edge(dim(color), .3)) + star(0, 0, 1.4, dim(color, .5)), 0, size);
  const anchor = (x, y, size, color) => at(x, y, line('M0-4V5M-3-2.500H3M-5 1Q-4 5.500 0 5.500T5 1', color, 1.3) + dot(0, -5.500, 1.5, 'none', edge(color, .9))
    + line('M-5 1L-5.800 3M-5 1L-3 2M5 1L5.800 3M5 1L3 2', color, 1.1), 0, size);
  // A field officer's oak leaf, centred on 0,0.
  const OAK = 'M0-6C1.400-6 1.800-4.800 1.500-3.900C3-4.600 4.200-3.400 3.200-2.100C5.200-2.200 5.700-.2 3.900.5C5.400 1.600 4.500 3.400 2.600 2.700C2.500 4.100 1.200 4.500.6 3.600L.7 6.500H-.7L-.6 3.600C-1.200 4.500-2.500 4.100-2.600 2.700C-4.500 3.400-5.400 1.600-3.900.5C-5.700-.2-5.200-2.200-3.200-2.100C-4.200-3.400-3-4.600-1.500-3.900C-1.800-4.800-1.400-6 0-6Z';
  const oak = (x, y, size, turn = 0) => at(x, y, shape(OAK, GOLD, edge(DEEP, .6)) + line('M0-4V3.500M0-1L-2.500-2M0-1L2.500-2M0 1.200L-2 .600M0 1.200L2 .600', DEEP, .45), turn, size);
  const button = (x, y, color = GOLD, r = 1.6) => dot(x, y, r, color, edge(dim(color, .45), .4)) + dot(x - r * .3, y - r * .3, r * .34, pale(color, .65));
  const cord = d => line(d, DEEP, 1.8) + line(d, GOLD, 1.2) + line(d, LIGHT, 1.1, dash('.8 1.200'));

  // ---- faces: lit from the upper left, looking straight at you
  const FACE = {
    lad: 'M38 42C38 32 43 28 50 28S62 32 62 42C62 48 61.500 52 60 56C58 60.500 54 64.500 50 64.500S42 60.500 40 56C38.500 52 38 48 38 42Z',
    lass: 'M38.500 42C38.500 32 43 28 50 28S61.500 32 61.500 42C61.500 48.500 60.500 53 58 57C55.500 61 53 64 50 64S44.500 61 42 57C39.500 53 38.500 48.500 38.500 42Z',
    vet: 'M37.500 42C37.500 31.500 43 28 50 28S62.500 31.500 62.500 42L62 51C61.500 56.500 59.500 60 56.500 62.500Q53.500 65 50 65T43.500 62.500C40.500 60 38.500 56.500 38 51Z',
  };
  const behind = who => (who.kind !== 'lass' ? '' // a woman's bun, gathered at the nape
    : shape('M38 44C36 55 39 62 44 63.500H56C61 62 64 55 62 44Z', who.hair) + dot(61, 60.500, 5.200, who.hair) + line('M58 58.500Q62 56.500 64.500 60Q64.500 63.500 61 64Q58.500 63 59.500 60.800', pale(who.hair, .22), .6));
  const neck = ({ skin }) => shape('M44.200 55V71Q50 75 55.800 71V55Z', skin) + shape('M55.800 56V71Q54 72.500 52.500 73V62Z', dim(skin, .25), op(.5))
    + shape('M44.200 57Q50 68 55.800 57V63.500Q50 72 44.200 63.500Z', mix(skin, '#3b1a0c', .45), op(.6));
  function face(who) {
    const { skin, hair, eyes, kind } = who, lass = kind === 'lass', vet = kind === 'vet';
    const shade = mix(skin, '#3b1a0c', .4), deep = mix(skin, '#230b02', .65), light = mix(skin, '#fff4e4', .45);
    let art = both(oval(37.800, 47.500, 2.600, 4, skin, edge(shade, .35)) + line('M38.200 44.800Q36.200 46.500 37.600 49.800M37.800 47.600l1 .700', shade, .55))
      + shape(FACE[kind], skin)
      + shape('M61.800 40C62.500 50 60 58.500 50 64.500C56.500 59 58.600 52.500 58.800 46C59 40 57.500 34.500 55 31C59 33 61.300 36 61.800 40Z', shade, op(.42))
      + shape('M38.200 40C38 47 39 52 41 56C39.800 50 39.800 45 41.500 38Z', light, op(.35))
      + oval(46.500, 36.500, 6.500, 3.200, light, op(.45)) + oval(43.800, 52, 3.400, 2.200, light, op(.4))
      + both(oval(43.600, 54, 3, 2, '#c4493f', op(lass ? .22 : .1)));
    if (who.paint) art += shape('M39 49.500Q43 48.500 47 52L45.500 54Q42 51.500 39.500 52.500Z', '#3c5529', op(.8)) + shape('M53.500 50L61.800 45.500L61.500 49.500L55 53Z', '#1f2c17', op(.75))
      + shape('M40.500 57.500Q45 58 48.500 62.500L45 63Q42.500 60 41 59.500Z', '#5c6a30', op(.8)) + shape('M55 57L60.500 53.500L59 58.500L56 61Z', '#2b3a1c', op(.75)) + shape('M41 38.500L49 33L52 36L43.500 41Z', '#3c5529', op(.65)) + shape('M47.800 48L53.400 53L51.600 54.200L47 49.800Z', '#2b3a1c', op(.6));
    if (who.stubble) art += shape('M39.800 51C41 60 45.500 64.300 50 64.500C54.500 64.300 59 60 60.200 51C57.500 55.800 55 55.200 50 55.200S42.500 55.800 39.800 51Z', hair, op(.2));
    for (const [x, k] of [[44.600, -1], [55.400, 1]]) { // eyes
      art += oval(x, 45.400, 4, 2.700, shade, op(.25))
        + shape(`M${x - 2.800} 46.100Q${x} 43.400 ${x + 2.800} 46Q${x} 48.200 ${x - 2.800} 46.100Z`, '#f7f2ea')
        + dot(x, 45.850, 1.450, eyes, edge('#1c120a', .3)) + dot(x, 45.850, .660, '#0d0806') + dot(x + .550, 45.300, .380, '#ffffff')
        + line(`M${x - 3} 46.100Q${x} 43 ${x + 3} 45.800`, lass ? '#1a100a' : dim(hair === '#15100c' ? '#3a2416' : shade, .45), lass ? .95 : .8)
        + line(`M${x - 2.500} 43.900Q${x} 42.300 ${x + 2.500} 43.800`, shade, .4) + line(`M${x - 2.200} 47.200Q${x} 48.500 ${x + 2.300} 47`, shade, .38);
      if (lass) art += line(`M${x + k * 2.700} 45.400l${k * 1.400}-1M${x + k * 1.800} 44.500l${k * .800}-1.300`, '#1a100a', .45);
      if (vet) art += line(`M${x + k * 3.600} 46.400l${k * 1.600}.900M${x + k * 3.700} 45l${k * 1.700}-.300`, shade, .38) + line(`M${x - 2.400} 49Q${x} 50.400 ${x + 2.400} 48.800`, shade, .45);
    }
    const brow = vet ? mix(hair, '#55504a', .3) : mix(hair, skin, .1);
    art += both(shape(lass ? 'M40.800 43Q44 40.200 48.400 41.900L48.100 42.700Q44.400 41.300 41 43.700Z' : 'M40.300 43.500Q43.800 40.300 48.500 41.800L48.300 43.200Q44.200 42.200 40.800 44.400Z', brow))
      + line('M51.200 44.800C51.400 48 52 50.200 53.200 52.200Q54 53.800 52.400 54.200', shade, .75, op(.85)) + line('M49.200 45.500L49 51', light, 1, op(.65))
      + oval(49.500, 52.400, 1.400, 1.100, light, op(.7))
      + line('M46.700 53.200Q46 55.300 48.300 55Q50 56.300 51.700 55Q54 55.300 53.300 53.200', shade, .6) + both(oval(48.200, 54.900, .850, .450, deep, op(.75)));
    if (vet) art += both(line('M46.200 54.500Q43.800 56.500 44 60', shade, .45, op(.8))) + line('M48.800 43.500v-1.800M51.200 43.500v-1.800', shade, .35);
    if (who.beard) art += shape('M38.200 47C38.200 58 41.500 68 50 70C58.500 68 61.800 58 61.800 47C60.500 53 58.500 55.300 55.800 55.600Q53 54.200 50 55Q47 54.200 44.200 55.600C41.500 55.300 39.500 53 38.200 47Z', who.beard, edge(dim(who.beard, .25), .4))
      + line('M40.500 55Q41 60 43.500 63M44 58Q45 64 47.500 67M48 62.500V68M52 62.500V68M56 58Q55 64 52.500 67M59.500 55Q59 60 56.500 63', dim(who.beard, .22), .45)
      + line('M42 54Q43 59 45 61M58 54Q57 59 55 61M50 63.500V66', pale(who.beard, .6), .45);
    const top = lass ? '#a33743' : mix(skin, '#86271f', .45), low = lass ? '#c9555f' : mix(skin, '#b3463c', .36);
    art += shape('M45.300 58.600Q47.400 56.800 49.100 57.500Q50 57.900 50.900 57.500Q52.600 56.800 54.700 58.600Q50 59.400 45.300 58.600Z', top)
      + shape('M45.900 58.800Q50 59.500 54.100 58.800Q52.500 61.300 50 61.300T45.900 58.800Z', low)
      + line('M45.100 58.600Q50 59.500 54.900 58.600', mix(top, '#1c0a06', .5), .55) + oval(49.300, 59.900, 1.600, .450, '#ffffff', op(.32))
      + line('M47.600 62.600Q50 63.500 52.400 62.600', shade, .6, op(.55));
    const grown = who.moustache || (who.beard && who.beard);
    if (grown) art += shape('M43 58.400Q45.500 54.800 50 56.200Q54.500 54.800 57 58.400Q53.500 57 50 57.800Q46.500 57 43 58.400Z', grown)
      + line('M45.600 56.600l-1.600 1M47.800 56l-1 1.300M52.200 56l1 1.300M54.400 56.600l1.600 1', dim(grown, .3), .3);
    art += lass // hair: swept back for a woman, cut close for a man
      ? shape('M38 47C36 33 42.500 26.500 50 26.500S64 33 62 47C61.500 39 58 34.500 53 34C50 36.500 43 37 40 40.500Q38.500 43 38 47Z', hair)
        + line('M40 40Q42.500 33.500 50 31.500M59.500 38Q57 31.500 50 31M41.500 37Q47 35.500 51.500 31.500', pale(hair, .28), .5)
      : both(shape('M37.700 48.500C36.700 41 38 32 44 29.500L44.800 34.500C42 36.500 40.700 39.500 39.800 43.500Q39.200 47 37.700 48.500Z', hair) + line('M38.700 43.500L39.300 38.500M40.600 38L43 34', pale(hair, .25), .35))
        + shape('M40.500 35Q44 27.500 50 27.500T59.500 35Q55 32 50 32T40.500 35Z', hair);
    return art;
  }

  // ---- headgear
  const eggs = () => [-3, -2, -1, 1, 2, 3].map(i => at(50 + i * 3.500, 40.700 - i * i * .250, oval(-.700, 0, 1.250, .550, LIGHT, ' transform="rotate(35 -.700 0)"') + oval(.700, .200, 1.250, .550, GOLD, ' transform="rotate(-35 .700 .200)"'))).join('');
  // A peaked service cap.
  const peaked = (crown, band, badge, braid) => at(50, 34.400, `<g transform="scale(1.030 .930) translate(-50 -38)">${
    shape('M33.500 28.500C35.500 20.800 43 18.200 50 18.200S64.500 20.800 66.500 28.500L62.500 33.500H37.500Z', crown, edge(dim(crown, .45), .55))
    + shape('M58 19.800C63.500 22 65.800 25 66.500 28.500L62.500 33.500H57C61.500 28.500 61.500 23.500 58 19.800Z', dim(crown, .25), op(.6))
    + line('M38.500 23.500Q43.500 20 50 20', pale(crown, .4), 1.200, op(.8)) + line('M37.500 27.500Q50 23.500 62.500 27.500', dim(crown, .3), .5)
    + box(37.500, 32.500, 25, 5.800, band) + line('M38 34H62', pale(band, .18), .5, op(.7))
    + shape('M37.300 36.800Q50 34.600 62.700 36.800L62.300 39Q50 37 37.700 39Z', GOLD) + line('M38 37.800Q50 35.800 62 37.800', DEEP, .35, dash('.7 .7'))
    + button(38.400, 37.600, GOLD, 1.200) + button(61.600, 37.600, GOLD, 1.200)
    + shape('M37.600 38.700Q50 36.200 62.400 38.700C61.200 42.800 56.500 44 50 44S38.800 42.800 37.600 38.700Z', '#101015')
    + line('M41 41.200Q45 43 50 43', '#ffffff', .8, op(.35)) + (braid ? eggs() : '') + badge}</g>`);
  const beret = (color, flash, crest) => shape('M36.900 38.800C32 29.500 39.500 19 52 19.500C64 20 72 27 68.600 36.500C67.600 40.600 65 42.800 62.900 42.300C63.100 39.800 63 38 62.600 37C58.500 34.200 54 33.300 50 33.300C44.500 33.300 40.300 35.200 36.900 38.800Z', color, edge(dim(color, .5), .6))
    + shape('M60 22C69.500 25.500 71.500 31 68.600 36.500C67.600 40.600 65 42.800 62.900 42.300C63.100 39.800 63 38 62.600 37C61 35.800 59.300 35 57.500 34.400C65 32 66 26.500 60 22Z', dim(color, .3), op(.75))
    + line('M39 28.500Q44 21.500 54 22.500', pale(color, .35), 1.100, op(.7)) + line('M46 32.500Q55 25.500 66 29.500M52 32.800Q58 30 64.500 33', dim(color, .35), .6, op(.8))
    + line('M37.900 38.700Q42 34.400 50 34.300Q58 34.300 62.100 37.800', '#181210', 2.500) + line('M38.800 37.800Q43 34.800 50 34.600Q57.500 34.600 61.300 37.200', '#4a4038', .4, dash('1 1'))
    + shape('M39.500 25.500H48.500V31.500Q44 36.500 39.500 31.500Z', flash, edge(GOLD, .6)) + crest;
  // The Army's combat helmet in its camouflage cover, strap fastened.
  const helmet = () => {
    const cover = '#8c8a5e';
    return line('M39.500 45C40.500 56 44.500 64 50 66C55.500 64 59.500 56 60.500 45', '#4d482f', 1.700) + line('M39 45L40.500 54M61 45L59.500 54', '#6a6444', .6)
      + box(46.800, 64.600, 6.400, 2.800, '#3a3622', ' rx=".800"') + box(48.500, 65.200, 3, 1.600, '#6f6a48')
      + shape('M33.800 46C31.800 27 39.500 17 50 17S68.200 27 66.200 46L61.500 47.500L60.800 40.500C56.500 36.500 43.500 36.500 39.200 40.500L38.500 47.500Z', cover, edge('#3c3a24', .7))
      + shape('M39 24q5-5 9-3.500t-1 4t-7 1.500ZM52 19.500q7 0 10 5t-4 3t-5-4ZM36 35q4-4 7-2t-2 3.500t-5-1.500ZM57 31q4-2 7 2t-2 3t-5-1.500ZM45 29q4-2 7 0t-1 3t-6-1Z', '#5d6a3a')
      + shape('M46 20q3-1.500 4 .5t-3 1.5ZM61 26q3 1 3.500 4t-2.500 0ZM34.500 40q2-2 3.800 0l-.300 4q-2.500 1-3.500-4ZM40 31q3-1 4 1t-3 1Z', '#5a4a30')
      + shape('M55 22q3 0 5 2t-3 1.500ZM49 33q3-1 5 .500t-3 1.500ZM38.500 28q2-2 3 0t-2 1.500Z', '#b0ac80')
      + shape('M60 22C66 28 67.500 36 66.200 46L61.500 47.500L61 40.500C63.500 34 63 27 60 22Z', '#000000', op(.22))
      + line('M34.800 33.500Q50 26.500 65.200 33.500', '#55522f', 2.800) + line('M34.800 33.500Q50 26.500 65.200 33.500', '#7b774e', 1.400, dash('4 1.200'))
      + box(45.800, 21.500, 8.400, 7.200, '#33342a', ' rx="1.200"') + box(47.600, 23.300, 4.800, 3.600, '#1b1c16') + dot(47, 22.700, .600, '#8a8c7c') + dot(53, 22.700, .600, '#8a8c7c')
      + line('M39.600 40.200Q50 35.600 60.400 40.200', '#c9c69a', .6, op(.75)) + line('M38.500 27Q42.500 20 49 19', '#c3c092', 1, op(.6));
  };
  // A pilot's hard helmet, visor up, mask unclipped and hanging.
  const jetHelmet = () => shape('M35 49C32.500 28 40 16.500 50 16.500S67.500 28 65 49L60.800 50.500V43C57.500 37.500 42.500 37.500 39.200 43V50.500Z', '#e2e5ea', edge('#6b727d', .65))
    + shape('M59 20C66 26 67 36 65 49L61.300 50.300L61 42C63.500 33 63 26 59 20Z', '#a9b0bb', op(.75)) + line('M38.500 31Q40.500 21.500 49 19.500', '#ffffff', 1.500, op(.95))
    + shape('M37.200 35Q50 22.500 62.800 35L61.800 40.500Q50 31.500 38.200 40.500Z', '#1e3657', edge('#5d6570', .7)) + line('M40.500 34.500Q45.500 29 54 29', '#a8d2f6', 1) + line('M43 35.500Q46 33 49 32.500', '#6f9fd0', .6)
    + both(oval(37, 48.500, 3.200, 5.400, '#444a54', edge('#262a31', .5)) + oval(37, 48.500, 1.600, 3.200, '#6a717d') + dot(38.200, 37, 1.700, '#6b727d') + dot(38.200, 37, .600, '#c8ced6'))
    + star(50, 21.500, 2.400, '#b5121b') + line('M37.500 53Q33 59 33.500 64.500', '#383d45', 1.500);
  const mask = () => line('M35.500 72Q37 83 49 85', '#2d3138', 3.600) + line('M35.500 72Q37 83 49 85', '#59606b', 3.600, dash('.700 1.700'))
    + shape('M29.500 63.500Q35.500 58.500 41.500 63L40.800 71.500Q35.500 75 30.200 71.500Z', '#444952', edge('#23262c', .6)) + oval(35.500, 68, 2.800, 2.400, '#6b727d') + line('M34 67h3M34 69h3', '#30343b', .5) + line('M31.500 63.800Q35.500 61 39.500 63.600', '#7b828d', .7);
  // An old fighter pilot's leather helmet, goggles pushed up.
  const leather = () => shape('M36 55C33.500 33 40 21.500 50 21.500S66.500 33 64 55L60 56C60.500 46 60.500 40.500 57.500 37.500C53.500 34.500 46.500 34.500 42.500 37.500C39.500 40.500 39.500 46 40 56Z', '#6d4426', edge('#382211', .65))
    + line('M50 22V35', '#3a2312', .7) + line('M48.500 23V34.500M51.500 23V34.500', '#b08660', .35, dash('.800 .900')) + line('M39.500 36Q41.500 26 48 23.500', '#a8774d', 1.100, op(.85))
    + both(oval(37.600, 49, 3, 5.600, '#5a3820', edge('#382211', .5)) + dot(37.600, 46, .700, GOLD) + dot(37.600, 52, .700, GOLD))
    + line('M36.300 34.500Q50 28.500 63.700 34.500', '#24170c', 2.600)
    + both(oval(44, 31.500, 5.400, 4.300, '#b7bfc8', edge('#545c66', .6)) + oval(44, 31.500, 4, 3.100, '#28425a') + line('M41.400 30.800Q42.800 28.800 45.600 29', '#d8eeff', .9) + line('M44.500 33.600Q46.500 33 47 31.500', '#86aecd', .5))
    + line('M49 31.200h2', '#b7bfc8', 1.400) + line('M62.800 54Q65.500 61 61.500 67', '#4d2f1a', 1.500) + box(59.800, 66, 3.400, 2.600, GOLD, ' rx=".600"');
  // A drill instructor's campaign hat.
  const campaign = () => at(0, -1.600, `<g transform="translate(50 0) scale(1.140 1) translate(-50 0)">${shape('M39 33.500C38.500 22.500 41.500 17 45.800 17.800Q47.800 14.500 50 17Q52.200 14.500 54.200 17.800C58.500 17 61.500 22.500 61 33.500Z', '#97764b', edge('#4b361b', .6))
    + shape('M55.500 18C60 19.500 61.500 25 61 33.500H56C58.500 28 58.500 22 55.500 18Z', '#5f4726', op(.55)) + line('M45.800 18.200Q47.400 23.500 46.200 28M54.200 18.200Q52.600 23.500 53.800 28M50 17.500V23', '#6b4f2d', .8) + line('M41.500 24Q42.500 20 45.300 19', '#c3a372', .9)
    + shape('M38.900 27.800Q50 31.200 61.100 27.800V33Q50 36.600 38.900 33Z', '#3d2a16') + line('M39.300 30.200Q50 33.600 60.700 30.200', '#6e5233', .6)}</g>`
    + shape('M24 38C30 31.800 40 31.200 50 31.200S70 31.800 76 38C71 42 62 43 50 43S29 42 24 38Z', '#8d6d42', edge('#4b361b', .65))
    + line('M27 37.500Q36 33 50 33T73 37.500', '#b4925f', .8, op(.8)) + shape('M29 39.800C38 43.600 62 43.600 71 39.800C64 41.600 57 42 50 42S36 41.600 29 39.800Z', '#000000', op(.3))
    + button(50, 30.800, GOLD, 2.600) + star(50, 30.800, 1.700, DEEP) + box(57, 29.800, 2.600, 3.800, '#b9a06a', ' rx=".500"'));
  // A sailor's white hat.
  const dixie = () => shape('M37.600 38.300L35 26C44 17.500 56 17.500 65 26L62.400 38.300C55.500 34 44.500 34 37.600 38.300Z', '#fbfaf4', edge('#969ca7', .65))
    + shape('M56.500 20.200C60.500 21.500 63 23.500 65 26L62.400 38.300Q58.700 36.100 54.500 35.300Q61 28 56.500 20.200Z', '#ced3dc', op(.85))
    + shape('M35.800 32.800C44.500 27.800 55.500 27.800 64.200 32.800L62.400 38.300C55.500 34 44.500 34 37.600 38.300Z', '#eef0f4', edge('#969ca7', .45))
    + line('M37.300 35Q50 28.800 62.700 35', '#aab0bc', .4, dash('.900 .900')) + line('M41.500 26Q46 21.500 52 21.500', '#ffffff', 1.100);
  // A woman officer's cap (Navy) and garrison cap (Air Force).
  const bucket = () => shape('M36.500 33.500C34 21.500 42 18.500 50 18.500S66 21.500 63.500 33.500Q50 28.500 36.500 33.500Z', '#fbfaf5', edge('#8f95a1', .65))
    + shape('M58 21C63 23.500 64.500 28 63.500 33.500Q60 32 56 31.500Q61.500 27 58 21Z', '#cfd3dd', op(.8)) + shape('M37.500 31.500Q50 27 62.500 31.500V35.500Q50 31.500 37.500 35.500Z', '#141829')
    + line('M38 34.200Q50 30.200 62 34.200', GOLD, 1.200) + shape('M36.200 37Q39.500 32.500 50 32.500T63.800 37Q59 41.800 50 40.600Q41 41.800 36.200 37Z', '#101015') + line('M40 37.800Q44 39.800 50 39.300', '#ffffff', .6, op(.35))
    + wings(50, 24.200, .6, GOLD) + anchor(50, 25.500, .58, GOLD) + button(38.400, 34.800, GOLD, 1) + button(61.600, 34.800, GOLD, 1);
  const garrison = () => shape('M38.200 39L42.500 22.500Q49 17.500 58.500 21.500L63.500 26.500L61.800 39Q50 34 38.200 39Z', '#33497a', edge('#19254a', .65))
    + shape('M58.500 21.500L63.500 26.500L61.800 39Q58 37.300 54 36.800Q61 30 58.500 21.500Z', '#1f2e55', op(.6)) + line('M43 23.500Q52 29 63 28.500', '#1d2a4e', .8) + line('M44 23Q49 20.500 54 21', '#6f86ba', .8)
    + line('M38.600 38Q50 33.200 61.500 38', STEEL, 1.300) + line('M38.600 38Q50 33.200 61.500 38', '#8a93a8', 1.300, dash('.600 .800')) + oak(44.500, 30.500, .520);

  // ---- uniforms: the shoulders start under the chin and run off the foot of the picture
  const TORSO = 'M21 130V89C21.500 80 29 74.500 39 71.500L45 68H55L61 71.500C71 74.500 80.500 80 81.500 89V130Z';
  const torso = color => shape(TORSO, color)
    + shape('M61 71.500C71 74.500 80.500 80 81.500 89V130H66.500C68.500 106 68 86 61 71.500Z', dim(color), op(.6))
    + shape('M39 71.500C29 74.500 21.500 80 21 89V130H25.500C25 104 27.500 83 39 71.500Z', pale(color, .22), op(.5))
    + line('M31 86Q36.500 93 37 103M69 86Q63.500 93 63 103M34 108Q37 118 34 128M66 108Q63 118 66 128M28 92q3 2 4 6M72 92q-3 2-4 6', dim(color), .9, op(.6))
    + line('M40.500 72.500Q32 75 26.500 81', pale(color, .35), .7, op(.6));
  function camo(tones, seed) {
    let n = seed, art = '';
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, f = v => v.toFixed(1);
    for (let i = 0; i < 70; i++) {
      const x = 20 + rnd() * 56, y = 70 + rnd() * 56, w = 2.5 + rnd() * 5, h = 1.4 + rnd() * 2.800;
      art += shape(`M${f(x)} ${f(y)}q${f(w * .3)} ${f(-h)} ${f(w * .7)} ${f(-h * .4)}t${f(w * .4)} ${f(h * .6)}q${f(-w * .2)} ${f(h * .8)} ${f(-w * .6)} ${f(h * .5)}t${f(-w * .5)} ${f(-h * .7)}Z`, tones[i % tones.length]);
    }
    return art;
  }
  const RIBBONS = [['#b5121b', '#f4f3ec', '#1f548f'], ['#e9b62f', '#b5121b', '#e9b62f'], ['#2f7a48', '#e4e4de', '#b5121b'], ['#1f548f', '#e9b62f', '#1f548f'], ['#7a2a8a', '#f4f3ec', '#7a2a8a'], ['#b5121b', '#16213c', '#e9b62f'], ['#e4e4de', '#b5121b', '#16213c'], ['#6aa6d8', '#f4f3ec', '#2f7a48'], ['#8a5a1e', '#e9b62f', '#b5121b']];
  const rack = (x, y, rows, cols = 3) => Array.from({ length: rows * cols }, (_, i) => {
    const [a, b, c] = RIBBONS[i % RIBBONS.length], px = x + (i % cols) * 3.700, py = y + Math.floor(i / cols) * 2.150;
    return box(px, py, 3.500, 1.950, a) + box(px + .900, py, 1.700, 1.950, b) + box(px + 1.550, py, .400, 1.950, c);
  }).join('') + box(x, y, cols * 3.700 - .200, rows * 2.150 - .200, 'none', edge('#00000055', .35));
  const medal = (x, y, ribbon) => shape(`M${x - 2.600} ${y}h5.200v5.600l-2.600 2l-2.600-2Z`, ribbon) + box(x - .900, y, 1.800, 7, '#f4f3ec') + line(`M${x} ${y + 7.600}v1.200`, GOLD, .8)
    + dot(x, y + 11.600, 3.100, GOLD, edge(DEEP, .6)) + star(x, y + 11.600, 2.400, LIGHT, edge(DEEP, .25));
  const tape = (x, y, w, cloth, words, ink) => box(x, y, w, 4.200, cloth, edge(dim(cloth, .25), .35)) + text(x + w / 2, y + 3.100, 2.700, ink, words);
  const pocket = (x, y, color) => shape(`M${x - 7} ${y}h14v3l-7 2.400l-7-2.400Z`, color, edge(dim(color, .4), .6)) + line(`M${x - 7} ${y + 5.500}v11h14v-11`, dim(color, .3), .45) + button(x, y + 3.200, GOLD, 1.300);
  // The reversed flag worn on a right shoulder.
  const flag = (x, y) => box(x, y, 10, 6.500, '#f4f3ec') + [0, 2, 4].map(i => box(x, y + i * 1.300, 10, .700, '#b5121b')).join('') + box(x, y + 5.800, 10, .700, '#b5121b')
    + box(x + 5.400, y, 4.600, 3.400, '#1f3564') + [[6.400, 1], [8, 1], [9, 2.200], [7.200, 2.300]].map(([a, b]) => dot(x + a, y + b, .35, '#ffffff')).join('') + box(x, y, 10, 6.500, 'none', edge('#33331f', .45));
  const board = (k, stars) => at(50 + k * 19.500, 80, box(-7.300, -3, 14.600, 6, GOLD, ' rx="1.400"' + edge(DEEP, .6)) + line('M-6.300-1.800H6.300M-6.300 1.800H6.300', LIGHT, .45, dash('.900 .600'))
    + Array.from({ length: stars }, (_, i) => star(-4.700 + i * 3.130, 0, 1.600, '#fffdf4', edge(DEEP, .2))).join(''), k * 19);
  const collar = (coat, fill) => both(shape('M45 66L50 72.500L46 77.500L43 69Z', fill, edge(dim(fill, .3), .45)));
  // A service coat with lapels, shirt and tie.
  function service(coat, shirt, tie, buttons = GOLD) {
    return torso(coat) + shape('M43.500 68.500L50 93L56.500 68.500L55 65.500H45Z', shirt) + collar(coat, pale(shirt, .15))
      + shape('M48.100 72.300H51.900L51.100 76.800H48.900Z', tie) + shape('M48.900 76.800H51.100L53 89.500L50 93L47 89.500Z', tie) + line('M49.600 77.500L48.800 88.500', pale(tie, .3), .6, op(.7))
      + both(shape('M43.500 68.500L35.500 75.500L40.500 80L37 84L50 100L50 93Z', coat, edge(dim(coat, .45), .7)) + line('M43 70.500L37.500 75.500', pale(coat, .25), .5))
      + line('M50 100V130', dim(coat, .45), .9) + [104.500, 113].map(y => button(47.600, y, buttons)).join('');
  }
  // Marine dress blues: standing collar, red piping and gold buttons.
  function blues(belt) {
    const coat = '#1d2a4e', red = '#c4262f';
    return torso(coat) + shape('M43 63.500Q50 66.500 57 63.500L58.200 71.500Q50 74.500 41.800 71.500Z', coat, edge(red, .9)) + line('M50 66V73.500', red, .8)
      + both(dot(45.500, 68.600, 1.400, GOLD) + star(45.500, 68.600, 1, DEEP) + shape('M29 76.500L41.500 72.500L42.800 75.500L30.800 80.500Z', coat, edge(red, .8)) + button(40, 74.500, GOLD, 1))
      + line('M50 73.500V130', red, 1.100) + [78.500, 86, 93.500, 101, 117].map(y => button(47.300, y)).join('')
      + (belt ? box(20, 105.500, 60, 7, '#f4f2e9', edge('#b9b5a4', .5)) + box(45.500, 104.500, 10, 9, GOLD, ' rx="1.200"' + edge(DEEP, .6)) + box(47.800, 106.800, 5.400, 4.400, DEEP, ' rx=".600"') + star(50.500, 109, 1.800, LIGHT) : button(47.300, 109));
  }
  // The Navy's double-breasted coat.
  function navyCoat() {
    const coat = '#171f3a';
    return torso(coat) + shape('M43.500 68.500L50 90L56.500 68.500L55 65.500H45Z', '#f6f5ef') + collar(coat, '#ffffff')
      + shape('M48.100 72.300H51.900L51.100 76.800H48.900Z', '#0b0c11') + shape('M48.900 76.800H51.100L52.800 88L50 91L47.200 88Z', '#0b0c11')
      + both(shape('M43.500 68.500L33 73.500L39 78.500L33.500 82L49.500 103L50 90Z', coat, edge(pale(coat, .22), .6)))
      + [106, 115].map(y => both(button(41.500, y, GOLD, 1.900))).join('');
  }
  function camoUniform(seed, base, tones, clip) {
    const dark = dim(base, .35);
    return torso(base) + `<g clip-path="url(#${clip})">${camo(tones, seed)}</g>`
      + shape('M61 71.500C71 74.500 80.500 80 81.500 89V130H66.500C68.500 106 68 86 61 71.500Z', '#000000', op(.22))
      + both(shape('M43.500 66L50 75.500L45.500 79.500L38.500 72Z', base, edge(dark, .8)))
      + line('M50 76V130', dark, 1.600) + line('M50 76V130', pale(base, .25), .5, dash('.700 .700'))
      + line('M31 87Q36.500 93 37 103M69 86Q63.500 93 63 103', dim(base, .45), .9, op(.7));
  }
  // The flight suit, with its patches.
  function flightSuit() {
    const suit = '#79825f';
    return torso(suit) + shape('M46 66L50 74L54 66Z', '#3a4430') + both(shape('M43.500 66L50 77L46.500 81.500L38 71.500Z', mix(suit, '#000000', .1), edge(dim(suit, .45), .7)))
      + line('M50 77V130', dim(suit, .45), 2) + line('M50 77V130', '#c9cdbd', .8, dash('.700 .700')) + box(49.200, 77.500, 1.600, 3.600, '#d5d9c9', ' rx=".500"')
      + box(36.500, 90, 12.500, 7, '#1c2436', edge(GOLD, .5)) + wings(42.750, 92.700, .46, STEEL) + text(42.750, 96.200, 2.300, STEEL, 'SPADES')
      + line('M57 92L68 95M57.500 112L70 113', dim(suit, .45), 1) + line('M57 92L68 95M57.500 112L70 113', '#c9cdbd', .35, dash('.600 .600'))
      + pocket(39, 106, suit) + flag(25, 81);
  }
  // A fleece-collared leather flying jacket and white silk scarf.
  function bomber() {
    const hide = '#5f3c22', wool = '#eadfc4';
    const fleece = Array.from({ length: 9 }, (_, i) => dot(40 - i * 1.550 + (i > 5 ? (i - 5) * 2.900 : 0), 69 + i * 2.500, 2.300, wool)).join('');
    return torso(hide) + line('M28 88Q34 90 36 97M72 88Q66 90 64 97M30 110l8 2M62 112l9-2', '#8a5c38', .8, op(.8))
      + shape('M41.500 63.500Q50 70 58.500 63.500L61 73Q50 82 39 73Z', '#f7f5ee', edge('#c9c6b8', .5)) + shape('M47.500 74L42 97L48.500 93L51 99L55 76Z', '#f0eee4', edge('#c9c6b8', .5))
      + line('M43 68Q50 73 57 68M47 78L44.500 92M51.500 79L50.500 94', '#cfccbd', .6)
      + both(shape('M41 66.500L28.500 75.500L33.500 88.500L47 97L46 80Z', wool, edge('#bba97f', .6)) + fleece + line('M33 78q3 1 2 4M37 74q3 1 2 4M38 84q3 1 2 4M42 89q2 1 1.500 3', '#c8b68c', .55))
      + line('M50 98V130', '#2e1c0f', 2.200) + line('M50 98V130', '#d3bd85', 1, dash('.800 .800')) + shape('M66 92h10v7q-5 6-10 0Z', '#27406a', edge(GOLD, .7)) + star(71, 96, 2.600, LIGHT);
  }
  // A sailor's jumper, wide collar and neckerchief.
  function jumper() {
    const coat = '#1b2343', flap = '#26325d';
    return torso(coat) + shape('M43 66L50 84L57 66Z', '#f4f3ec') + line('M45 68.500Q50 72 55 68.500', '#cfd0ca', .8)
      + both(shape('M45.500 65.500L32.500 73L27.500 84L40 89L50 100V84Z', flap, edge('#0e1328', .6))
        + line('M45 68.500L34 74.800L30.200 83L40.500 87L49 95.500M45.800 71.200L36.200 76.800L33.200 81.800L41 85L49 92', '#f2f1ea', .75))
      + shape('M46 81.500Q50 79 54 81.500L53 87.500Q50 89.500 47 87.500Z', '#0a0b10', edge('#33363f', .5)) + shape('M47.500 87.500L43.500 106L48.800 103.500L50 89ZM52.500 87.500L56.500 106L51.200 103.500L50 89Z', '#0a0b10') + line('M46 101L49 89.500M54 101L51 89.500', '#3c3f4a', .55);
  }
  // Khaki shirt, as chiefs and drill instructors wear it.
  function khakis(seed) {
    const k = '#b9a477';
    return torso(k) + shape('M45.800 66L50 74L54.200 66Z', '#f3f1e8') + both(shape('M44 65.500L50 74.500L43.500 81.500L37 72.500Z', pale(k, .16), edge(dim(k, .38), .7)))
      + line('M50 76V130', dim(k, .35), .8) + [84, 95, 106].map(y => button(50, y, '#7a6438', 1.400)).join('') + both(pocket(35.500, 101, k));
  }

  // ---- what each one holds
  function hand(x, y, glove, sleeve, cuff = '') {
    const seam = dim(glove, .32);
    return shape(`M${x - 4} ${y + 5}L${x + 4.500} ${y + 4}L${x + 11} 132H${x - 4}Z`, sleeve, edge(dim(sleeve, .4), .7)) + cuff
      + shape(`M${x - 4.200} ${y - 4.500}Q${x - 4} ${y - 7} ${x - 1.500} ${y - 7}H${x + 2.800}Q${x + 5.200} ${y - 6.500} ${x + 5} ${y - 3.500}L${x + 4.500} ${y + 4}Q${x + 4} ${y + 7} ${x + 1} ${y + 7}H${x - 1.500}Q${x - 3.800} ${y + 6.500} ${x - 4} ${y + 4}Z`, glove, edge(seam, .65))
      + line(`M${x - 4} ${y - 3}H${x + 2.500}M${x - 4.100} ${y}H${x + 2.500}M${x - 4} ${y + 3}H${x + 2.200}`, seam, .6)
      + shape(`M${x + .800} ${y - 6.500}Q${x - 6} ${y - 6} ${x - 5.800} ${y - 1}Q${x - 5.200} ${y + 1.500} ${x - 3.300} ${y}Q${x - 2.800} ${y - 3.500} ${x + 1} ${y - 4}Z`, glove, edge(seam, .65));
  }
  // The guidon leans a little, so its flag flies clear of the hat.
  const pole = suit => {
    const cloth = { S: '#1b1b1b', H: '#a3202a', D: '#a3202a', C: '#1b2547' }[suit];
    return line('M73 132L64.900 16', '#5b3d18', 2.400) + line('M72.500 130L64.600 18', '#b98a45', .7)
      + shape('M64.600 11.500L66.900 16.200L63 16.500Z', GOLD, edge(DEEP, .35)) + dot(64.950, 16.800, 1.300, GOLD)
      + shape('M65.100 18.500H77L73.500 26.500L77 34.500H66.200Z', cloth, edge(GOLD, 1)) + line('M66 20.600H75', '#ffffff', .4, op(.35))
      + `<path d="${SUIT_PATH[suit]}" fill="${GOLD}" transform="translate(70.200 26.500) scale(.42)"/>`;
  };
  const sabre = () => shape('M74.400 14C76.200 16.500 76.800 19 76.200 24L73.400 87H70.200L72.600 22C72.800 18 73.400 15.800 74.400 14Z', STEEL, edge('#666e7b', .6))
    + line('M74 20L71.900 85', '#939ba7', .6) + line('M75.200 22L72.700 85', '#ffffff', .45, op(.9));
  const hilt = () => line('M65.800 88H77', DEEP, 3.200) + line('M65.800 88H77', GOLD, 2.200) + dot(77.200, 88, 1.600, GOLD) + line('M71.800 89L71.100 103', '#2c1a0c', 3.600) + line('M71.800 89L71.100 103', GOLD, 3.600, dash('.450 1.900'))
    + dot(71, 104.800, 2.400, GOLD, edge(DEEP, .6)) + line('M68 103Q62.500 107 64.500 112', GOLD, 1) + shape('M62.800 111.500h3.600l1 7.500h-5.600Z', GOLD, edge(DEEP, .35)) + line('M63.300 113v5.500M64.600 113v5.800M65.900 113v5.500', DEEP, .35);
  const guard = () => line('M66.400 89Q62.500 98 70 104', DEEP, 2) + line('M66.400 89Q62.500 98 70 104', GOLD, 1.200);
  function laurel() {
    const leaf = shape('M0-5.400C2.800-3 2.800 2 0 5.400C-2.800 2-2.800-3 0-5.400Z', '#648836', edge('#3c5620', .35)) + line('M0-4.200V4.200', '#b2d27a', .4) + line('M0-1.500L1.500-3M0 1L1.600-.500M0-1.500L-1.500-3M0 1L-1.600-.500', '#9cbf66', .25);
    return line('M74 130C79 104 78.500 62 68 22', '#55702a', 1.500)
      + [[73, 118, -38], [77.500, 110, 34], [74.800, 101, -36], [78, 93, 34], [75.200, 84, -36], [77.600, 76, 36], [74.400, 68, -34], [76, 60, 38], [72.800, 52, -34], [74, 44, 40], [71, 37, -30], [72, 30, 36], [68.500, 22, -8]].map(([x, y, a]) => at(x, y, leaf, a)).join('')
      + [[75, 113], [76.500, 80], [73.500, 56], [70.500, 33]].map(([x, y]) => dot(x, y, 1.500, '#c9a23c') + dot(x - .4, y - .4, .5, LIGHT)).join('');
  }

  // ---- behind them
  function scene(suit, sky) {
    const ray = i => { const a = i / 16 * Math.PI * 2, p = t => `${(50 + 95 * Math.cos(t)).toFixed(1)} ${(46 + 95 * Math.sin(t)).toFixed(1)}`; return `M50 46L${p(a)}L${p(a + Math.PI / 17)}Z`; };
    let art = box(22, 13, 56, 114, `url(#${sky})`) + shape(Array.from({ length: 16 }, (_, i) => ray(i)).join(''), '#ffffff', op(.28));
    const pine = (x, y, h) => shape(`M${x} ${y - h}L${x + h * .28} ${y - h * .55}H${x + h * .12}L${x + h * .4} ${y - h * .08}H${x - h * .4}L${x - h * .12} ${y - h * .55}H${x - h * .28}Z`, '#555c31') + line(`M${x} ${y - h * .08}v${h * .12}`, '#3a2d18', .8);
    if (suit === 'S') art += shape('M22 82L30 66L36 73L44 61L53 74L63 63L70 72L78 65V127H22Z', '#bdb17b') + shape('M30 66l3.500 4-2.500-.500-1.500 2-2-2ZM63 63l4 5-3-1-2 2-2.500-1.500Z', '#f1ead0')
      + shape('M22 92L33 82L43 89L55 78L66 88L78 80V127H22Z', '#908d57') + pine(27, 86, 12) + pine(32.500, 90, 9) + pine(70, 84, 11) + pine(75.500, 82, 14);
    if (suit === 'H') art += dot(50, 44, 22, '#fff1cd', op(.75)) + shape('M22 78Q30 74 36 77T50 77T64 76T78 77V127H22Z', '#7fa3b8') + shape('M22 86Q29 82 36 86T50 86T64 86T78 86V127H22Z', '#527e99')
      + line('M25 82q3-2 6 0M66 81q3-2 6 0M70 92q3-2 5 0M24 94q3-2 5 0', '#e9f3f6', .8) + shape('M22 72q6-5 12 0v5q-6-2-12 0Z', '#6d6a4a');
    if (suit === 'D') {
      const cloud = (x, y, k) => at(x, y, dot(-5, 1, 3.500, '#ffffff') + dot(0, -1, 5, '#ffffff') + dot(5.500, 1, 3.800, '#ffffff') + box(-8, 1, 17, 3.500, '#ffffff', ' rx="1.700"'), 0, k);
      const jet = (x, y, k, a) => at(x, y, line('M-.900 6L-1.500 24M.900 6L1.500 24', '#ffffff', .9, op(.85)) + shape('M0-7L1.200-2L6.500 2V3.800L1.200 2.200L1 4.500L3 6.200V7.200L0 6.400L-3 7.200V6.200L-1 4.500L-1.200 2.200L-6.500 3.800V2L-1.200-2Z', '#3d4a66'), a, k);
      art += cloud(29, 62, 1) + cloud(73, 72, 1.100) + cloud(31, 98, 1.400) + jet(30, 36, .8, 38) + jet(72, 47, .6, 38);
    }
    if (suit === 'C') art += box(22, 76, 56, 51, '#4d7b95') + line('M22 76H78', '#e6f1f4', .5)
      + shape('M23 76H43L40 80H26ZM27 76V72.500H32V69H36.500V72.500H39V76Z', '#55636f') + line('M34 69V62.500M31.500 64.500H36.500M25 73.500h2', '#55636f', .6)
      + line('M26 84q3-2 6 0t6 0M60 82q3-2 6 0t6 0M64 93q3-2 6 0t6 0M23 96q3-2 6 0t6 0', '#dcebf0', .8) + line('M64 30q2.500-2.500 4.500 0q2-2.500 4.500 0M68 40q1.800-1.800 3.200 0q1.400-1.800 3.200 0', '#4a5a6a', .8);
    return art;
  }

  // The name of the branch, on a ribbon across the foot.
  const banner = (y, words, fill, size = 6.200, spread = .600) => shape(`M23.500 ${y}H76.500L73 ${y + 4.700}L76.500 ${y + 9.400}H23.500L27 ${y + 4.700}Z`, fill, edge(GOLD, .9))
    + line(`M27.500 ${y + 1.300}H72.500M27.500 ${y + 8.100}H72.500`, GOLD, .35) + text(50, y + 4.700 + size * .350, size, CREAM, words, ` letter-spacing="${spread}"`);

  // ---- who wears what
  const HATS = {
    S11: helmet,
    S12: () => beret('#7c1e2d', '#d9b13c', star(44, 30, 2.200, '#1d2b4f')),
    S13: () => peaked('#55613a', '#2c2b1c', wings(50, 27.500, .75, GOLD) + star(50, 25, 2.200, LIGHT, edge(DEEP, .25)), true),
    S14: () => beret('#2f5a36', '#15191c', line('M41 32.500L47 27M47 32.500L41 27', GOLD, .9) + star(44, 30, 1.700, LIGHT)),
    H11: () => peaked('#f6f5ef', '#f6f5ef', button(50, 28, GOLD, 3.100) + star(50, 28, 2.100, DEEP), false),
    H12: () => peaked('#f6f5ef', '#a3202a', button(50, 28, GOLD, 3.100) + star(50, 28, 2.100, '#a3202a'), false),
    H13: () => peaked('#f6f5ef', '#17171c', wings(50, 27.500, .72, GOLD) + button(50, 27.500, GOLD, 2.200) + star(50, 27.500, 1.500, DEEP), true),
    H14: campaign,
    D11: () => jetHelmet() + at(-2.500, 2, mask()),
    D12: garrison,
    D13: () => peaked('#33497a', '#101524', wings(50, 27.500, .8, STEEL) + star(50, 24.500, 2, LIGHT, edge(DEEP, .25)), true),
    D14: leather,
    C11: dixie,
    C12: bucket,
    C13: () => peaked('#f6f5ef', '#151724', wings(50, 26.500, .7, GOLD) + anchor(50, 28, .68, GOLD), true),
    C14: () => peaked('#f6f5ef', '#151724', anchor(50, 27, 1, GOLD) + line('M46 29Q50 26 47.500 23.500Q52 24 52.500 27', LIGHT, .6), false),
  };
  const BODY = {
    // jacks
    S11: clip => camoUniform(9177, '#8d8b67', ['#6a7148', '#57472f', '#b3ae88', '#767a54'], clip)
      + box(43.500, 84, 13, 14, '#787653', ' rx="1.200"' + edge('#4a4930', .6)) + chevrons(50, 90, 4.200, 3, '#23261a', 1.400, 2.500)
      + tape(57, 89.500, 15.500, '#b3ae88', 'U.S.ARMY', '#23261a') + tape(28, 89.500, 13.500, '#b3ae88', 'SPADES', '#23261a') + flag(25, 80.500),
    H11: () => blues(true) + rack(55, 86, 2)
      + shape('M65.500 81h12.500v12.500q-6 6-12.500 0Z', '#a3202a', edge('#6d141a', .6)) + chevrons(71.700, 88, 4.600, 3, GOLD, 1.200, 2.700),
    D11: () => flightSuit() + shape('M64.500 82h12.500v9q-6.200 6.500-12.500 0Z', '#27406a', edge(GOLD, .7)) + star(70.700, 86.500, 3, LIGHT)
      + box(25, 91.500, 10, 13, '#2c3a58', edge(STEEL, .4) + ' rx="1"') + star(30, 94.500, 1.900, STEEL) + chevrons(30, 98.800, 3.800, 3, STEEL, .9, 1.800, true),
    C11: () => jumper() + shape('M63 80h15v18.500h-15Z', '#1b2343') + wings(70.500, 84.500, .55, '#f2f1ea') + dot(70.500, 82.300, 1.200, '#f2f1ea')
      + chevrons(70.500, 91.800, 5, 3, '#c4262f', 1.300, 2.500, true) + rack(29, 94, 2),
    // queens
    S12: () => service('#4d5236', '#cdbb8f', '#3b4127') + both(oak(30.500, 79.500, .82, -22)) + rack(30, 88.500, 3) + wings(35.500, 86, .55, STEEL)
      + box(57, 90, 11, 3.600, '#151515', ' rx=".500"') + text(62.500, 92.700, 2.400, '#f4f3ec', 'REYES') + both(pocket(35.500, 101, '#4d5236')),
    H12: () => blues(false) + both(oak(31, 79.500, .82, -22)) + rack(29.500, 89, 3) + medal(62, 88, '#b5121b') + wings(35, 86.500, .55, GOLD),
    D12: () => service('#33497a', '#cfdcf4', '#1d2647', STEEL) + both(oak(30.500, 79.500, .82, -22)) + rack(30, 90, 3) + wings(35.500, 86.500, .75, STEEL)
      + box(57, 90, 11, 3.600, '#dfe3ea', ' rx=".500"') + text(62.500, 92.700, 2.400, '#1d2647', 'KIM') + both(pocket(35.500, 102, '#33497a')),
    C12: () => navyCoat() + both(oak(42, 72.500, .42, -20)) + both(oak(30, 79.500, .82, -22)) + rack(30, 88, 3) + wings(35.500, 85.500, .58, GOLD),
    // kings
    S13: () => service('#4d5236', '#cdbb8f', '#3b4127') + board(-1, 4) + board(1, 4) + rack(29.500, 88, 4) + wings(35, 85.500, .55, STEEL)
      + cord('M63.500 78.500Q62 90 53 91') + cord('M65 80.500Q64 96 53.500 95') + line('M53 91v8M54 95v8', GOLD, 1.300) + medal(40.500, 100, '#1f548f') + pocket(35.500, 112, '#4d5236'),
    H13: () => blues(false) + board(-1, 4) + board(1, 4) + rack(29.500, 88, 4) + medal(40.500, 100, '#1f548f')
      + cord('M63.500 78.500Q62 90 53 91') + cord('M65 80.500Q64 96 53.500 95') + line('M53 91v8M54 95v8', GOLD, 1.300),
    D13: () => service('#33497a', '#cfdcf4', '#1d2647', STEEL) + board(-1, 4) + board(1, 4) + rack(29.500, 88, 4) + wings(35.500, 85.500, .8, STEEL) + medal(40.500, 100, '#6aa6d8')
      + cord('M63.500 78.500Q62 90 53 91') + line('M53 91v8', GOLD, 1.300) + pocket(35.500, 112, '#33497a'),
    C13: () => navyCoat() + board(-1, 4) + board(1, 4) + rack(29.500, 87.500, 4) + wings(35, 85, .55, GOLD) + medal(60.500, 88, '#1f548f'),
    // aces
    S14: clip => camoUniform(4421, '#6e7350', ['#4c5534', '#46391f', '#8f8c63', '#2f3622'], clip)
      + shape('M39 66Q50 76 61 66L65 75Q57 84 50 90Q43 84 35 75Z', '#a2936a', edge('#6a5d3c', .7)) + line('M41 69L59 69M39 73L61 73M42 77L58 77M45 81L55 81', '#6a5d3c', .5, dash('1.200 1.200'))
      + line('M44 70Q50 78 56 70M42 76Q50 86 58 76', '#7c6f4a', .8)
      + line('M27 78L62 128', '#2f2a1c', 4.600) + line('M27 78L62 128', '#5a5136', 4.600, dash('.600 2.400')) + box(41, 98, 6, 5.500, '#1c1a12', ' rx=".800"')
      + tape(57, 92, 16, '#8f8c63', 'U.S. ARMY', '#20230f') + flag(22.500, 82) + shape('M66 82h10v7q-5 5-10 0Z', '#3a4126', edge('#c9c28e', .6)) + star(71, 86, 2.400, '#c9c28e'),
    H14: () => khakis() + shape('M48 74H52L51.300 78H48.700Z', '#4a4a2a') + shape('M48.700 78H51.300L53 98L50 101.500L47 98Z', '#4a4a2a') + box(45.800, 90, 8.400, 1.500, GOLD)
      + rack(28.500, 88, 3) + both(chevrons(42.300, 75, 2.300, 3, '#222214', .75, 1.500)) + wings(35, 85.500, .55, GOLD),
    D14: () => bomber(),
    C14: () => khakis() + both(anchor(41.500, 74.500, .58, GOLD)) + rack(28.500, 89, 4) + wings(35, 86, .6, GOLD),
  };

  let made = 0;
  // The person: what is behind, then neck, clothes, face and headgear.
  function person(key, id) {
    const who = WHO[key];
    return behind(who) + neck(who) + BODY[key](id + 'b') + face(who) + HATS[key]();
  }
  const defs = (id, sky) => `<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient>`
    + `<clipPath id="${id}f"><rect x="22" y="13" width="56" height="114"/></clipPath><clipPath id="${id}b"><path d="${TORSO}"/></clipPath></defs>`;

  // Jack, queen or king: one portrait filling the frame.
  function courtCard(r, s) {
    const key = s + r, b = BRANCH[s], id = `m${key}-${++made}`;
    const held = r === 11 ? hand(71.200, 106, { S: '#6b6244', H: '#f4f3ec', D: '#6f7756', C: WHO.C11.skin }[s], { S: '#86845f', H: '#1d2a4e', D: '#79825f', C: '#1b2343' }[s])
      : r === 12 ? laurel()
      : hilt() + hand(71.500, 96.500, '#f4f3ec', { S: '#4d5236', H: '#1d2a4e', D: '#33497a', C: '#171f3a' }[s],
        line('M67.300 108.500L77 107.500M68 112L78.200 111', GOLD, 1.300)) + guard();
    return defs(id, b.sky) + `<g clip-path="url(#${id}f)">${scene(s, id + 's')}${r === 11 ? pole(s) : r === 13 ? sabre() : ''}${r === 11 ? at(-2.500, 0, person(key, id)) : person(key, id)}${held}${banner(115.800, b.name, b.frame)}</g>`
      + `<rect x="22" y="13" width="56" height="114" fill="none" stroke="${b.frame}" stroke-width="2.400"/><rect x="23.700" y="14.700" width="52.600" height="110.600" fill="none" stroke="${GOLD}" stroke-width=".800"/>`
      + pip(s, 29.800, 21, 8.400);
  }

  // An ace: a great outlined suit mark with one of the branch's legends in front of it.
  function ace(s) {
    const key = s + 14, b = BRANCH[s], id = `m${key}-${++made}`, size = { S: 2.420, H: 2.420, D: 2.900, C: 2.480 }[s]; // wide as the frame allows
    const inside = { S: '#f1ecdc', H: '#fdeeea', D: '#fdeeea', C: '#e9edf0' }[s];
    const great = (k, extra) => `<path d="${SUIT_PATH[s]}" transform="translate(50 ${s === 'H' ? 50 : 49}) scale(${k})" stroke-linejoin="round"${extra}/>`;
    const rays = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * Math.PI * 2, p = t => `${(50 + 95 * Math.cos(t)).toFixed(1)} ${(52 + 95 * Math.sin(t)).toFixed(1)}`; return `M50 52L${p(a)}L${p(a + Math.PI / 40)}Z`; }).join('');
    return defs(id, ['#fffdf6', '#efe3c2']) + `<g clip-path="url(#${id}f)">${box(22, 13, 56, 114, `url(#${id}s)`)}${shape(rays, GOLD, op(.16))}`
      + great(size, ` fill="${inside}" stroke="${ink(s)}" stroke-width="1.900"`) + great(size * .84, ` fill="none" stroke="${GOLD}" stroke-width=".450"`) + great(size * 1.100, ` fill="none" stroke="${GOLD}" stroke-width=".300"`)
      + `<g transform="translate(5 18.500) scale(.900)">${person(key, id)}</g>`
      + (s === 'S' ? banner(106, 'OPERATION SPADES', '#17170f', 3.500, .350) : '') + banner(115.800, b.name, b.frame) + '</g>'
      + `<rect x="22" y="13" width="56" height="114" rx="2" fill="none" stroke="${b.frame}" stroke-width="1.600"/><rect x="23.400" y="14.400" width="53.200" height="111.200" rx="1.200" fill="none" stroke="${GOLD}" stroke-width=".700"/>`
      + star(28, 19.500, 2.600, GOLD, edge(DEEP, .3)) + star(72, 19.500, 2.600, GOLD, edge(DEEP, .3));
  }

  // ---- the jokers: every outfit has one. The big joker is the old sergeant who never grew up, in half-and-half
  // dress blues and greens and a cap with a point for each branch. The little joker is the private he taught, with
  // a cap run up from old field jackets, a smaller sceptre, and three spades in his pocket.
  const JOKER = {
    big: { kind: 'vet', skin: '#cf9770', hair: '#8d5a33', eyes: '#3f7a55', moustache: '#a5662f', frame: '#7a1a22', sky: ['#fdf0c4', '#eab04e'], name: 'BIG JOKER', ink: '#b5121b' },
    little: { kind: 'lad', skin: '#a06c49', hair: '#1d130c', eyes: '#4a2f1a', frame: '#3b4127', sky: ['#f4f3ea', '#bfc4ae'], name: 'LITTLE JOKER', ink: '#151515' },
  };
  const bell = (x, y, r = 2.400) => dot(x, y, r, GOLD, edge(DEEP, .55)) + line(`M${x - r * .7} ${y + r * .15}H${x + r * .7}M${x} ${y + r * .3}V${y + r * .85}`, DEEP, .5) + dot(x - r * .35, y - r * .45, r * .3, LIGHT);
  const horn = (d, fold, color) => shape(d, color, edge(dim(color, .5), .6)) + line(fold, pale(color, .32), .7, op(.8));
  const spade = (x, y, size, fill, extra = '') => `<path d="${SUIT_PATH.S}" fill="${fill}"${extra} transform="translate(${x} ${y}) scale(${size})"/>`;
  // A smile in place of the usual mouth: no wider than the eyes are apart, and clear of the chin.
  const smile = ({ skin }, y) => {
    const lip = mix(skin, '#86271f', .5), shade = mix(skin, '#3b1a0c', .4);
    return shape(`M45 ${y}Q50 ${y + 1.700} 55 ${y}Q53.600 ${y + 3.900} 50 ${y + 3.900}T45 ${y}Z`, '#5a1c17', edge(lip, .6))
      + shape(`M46 ${y + .600}Q50 ${y + 1.900} 54 ${y + .600}Q53 ${y + 2.300} 50 ${y + 2.300}T46 ${y + .600}Z`, '#f8f4ea')
      + both(line(`M44.600 ${y - .700}Q44 ${y + .100} 44.800 ${y + .800}`, shade, .45));
  };
  const wink = ({ skin, hair }) => oval(55.400, 45.700, 3.500, 2.500, skin) + line('M52.700 46.500Q55.400 44.600 58.100 46.300', dim(hair, .2), .9) + line('M53.200 47.900Q55.400 48.800 57.700 47.700', mix(skin, '#3b1a0c', .4), .4);
  // A cap is drawn about its own band, then set on the head where the others wear theirs, so the forehead shows.
  const worn = art => at(50, 33.600, `<g transform="translate(-50 -37.500)">${art}</g>`, 0, .920);
  // Four points, one in each branch's colour, on a gold band.
  const motley = () => {
    const low = ['M40.500 37C37 27 29.500 24.500 26 32.500C24.400 36.500 24.600 40 25.800 43C27.800 37.500 31 35.500 37.800 40Z', 'M38 32.500Q31.500 27 28 33.500'];
    const tall = ['M50 32C48.500 21 42.500 17 35 18C31.500 18.600 29.500 20.500 29 24C33.500 22.500 37 25 38.300 37.500Z', 'M45 26.500Q41 20.400 35 20.500'];
    return worn(horn(...low, '#33497a') + flip(horn(...low, '#1b2547')) + horn(...tall, '#a3202a') + flip(horn(...tall, '#55613a'))
      + shape('M37.800 39C37 31 43 25.500 50 23C57 25.500 63 31 62.200 39Q50 33.500 37.800 39Z', '#a3202a', edge('#5a1116', .6)) + shape('M50 23C57 25.500 63 31 62.200 39Q56 36 50 36Z', '#55613a', edge('#2d331c', .5))
      + line('M41 32Q44 27.500 48.500 25.700', '#e07b80', .8, op(.8))
      + shape('M36.900 38.200Q50 32.800 63.100 38.200L62.600 42Q50 36.800 37.400 42Z', GOLD, edge(DEEP, .55)) + line('M38.500 39.500Q50 34.700 61.500 39.500', LIGHT, .45, dash('.900 .700'))
      + dot(50, 36.300, 3.100, '#17171c', edge(GOLD, .8)) + spade(50, 36.200, .195, LIGHT) + both(bell(25.800, 44.500) + bell(29, 25.800)));
  };
  // Two points, in the cloth of two old field jackets.
  const ragCap = () => {
    const side = ['M50 25C46 18.500 38.500 16.500 32 19.500C26.500 22 24.500 27.500 25.800 34.500C29 28.500 34 28 38.200 38Z', 'M44 22.500Q35.500 18.500 29.500 24.500'];
    return worn(horn(...side, '#6a7148') + flip(horn(...side, '#57472f'))
      + shape('M37.800 39C37 31 42.500 25 50 23C57.500 25 63 31 62.200 39Q50 33.500 37.800 39Z', '#6a7148', edge('#383d22', .6)) + shape('M50 23C57.500 25 63 31 62.200 39Q56 36 50 36Z', '#57472f', edge('#2c2214', .5))
      + line('M50 24V35.500', '#c9c39a', .6, dash('1 .900')) + line('M41 32Q43.500 27.500 48 25.300', '#a3ab78', .8, op(.8))
      + shape('M36.900 38.200Q50 32.800 63.100 38.200L62.600 41.800Q50 36.600 37.400 41.800Z', '#a99f74', edge('#5e5738', .55)) + line('M38.500 39.400Q50 34.600 61.500 39.400', '#5e5738', .4, dash('1 .800'))
      + spade(50, 36.800, .190, '#151515') + both(bell(25.700, 36)));
  };
  // Half Marine blues, half Army greens, under a fool's collar with a bell on every point.
  const halfAndHalf = () => {
    const a = '#1d2a4e', b = '#4d5236', red = '#a3202a';
    return torso(a) + shape('M50 68H55L61 71.500C71 74.500 80.500 80 81.500 89V130H50Z', b) + shape('M61 71.500C71 74.500 80.500 80 81.500 89V130H66.500C68.500 106 68 86 61 71.500Z', dim(b), op(.6))
      + line('M50 88V130', GOLD, .9) + [97, 104.500, 112].map(y => button(50, y, GOLD, 1.900)).join('') + board(-1, 0) + board(1, 0) + [-1, 1].map(k => chevrons(50 + k * 19.500, 80.800, 2.600, 2, DEEP, .8)).join('')
      + rack(29.500, 93, 4) + medal(61.500, 92, red) + cord('M36 84Q32 92 41 104') + cord('M38 85Q35.500 92 43.500 103') + line('M41 104v5M43.500 103v5.500', GOLD, 1.300)
      + [['M43 69L29.500 80.500L40.500 79.500Z', b], ['M44 70L40 89.500L50 81Z', red], ['M56 70L60 89.500L50 81Z', a], ['M57 69L70.500 80.500L59.500 79.500Z', red]].map(([d, c]) => shape(d, c, edge(GOLD, .8))).join('')
      + shape('M43.300 67.800Q50 73.500 56.700 67.800L59 73.800Q50 82 41 73.800Z', CREAM, edge('#b9ac87', .5)) + line('M45 70.400l-1.400 4.600M47.400 71.600l-.700 5.600M50 72v6M52.600 71.600l.700 5.600M55 70.400l1.400 4.600', '#cbbf9c', .6)
      + bell(29.500, 81.500, 2) + bell(40, 90.500, 2) + bell(60, 90.500, 2) + bell(70.500, 81.500, 2);
  };
  // A private's uniform, dog tags out, and the top three spades in his breast pocket.
  const private1 = clip => {
    const cloth = '#85835f';
    const trumps = [-16, 0, 16].map((turn, i) => at(35.300, 113, box(-3.900, -24, 7.800, 13, '#fdfbf4', ' rx=".900"' + edge('#6f6a5c', .45)) + text(-1.900, -20.600, 3.200, '#151515', 'AKQ'[i]) + spade(.600, -17, .270, '#151515'), turn)).join('');
    return camoUniform(7331, cloth, ['#5f6840', '#4b3e28', '#aaa67c', '#343a22'], clip) + flag(25, 79.500) + trumps
      + shape('M28.300 99.500h14v3l-7 2.400l-7-2.400Z', cloth, edge(dim(cloth, .45), .6)) + line('M28.300 105v11h14v-11', dim(cloth, .4), .5) + button(35.300, 102.700, '#4a4930', 1.100)
      + line('M44.500 69Q45 83 50 89Q55 83 55.500 69', '#c9cdd3', .7, dash('.700 .500')) + box(47.300, 88, 3.600, 6, '#cfd4da', ' rx="1.300"' + edge('#7c828c', .4)) + box(49.500, 89.500, 3.600, 6, '#dfe3e8', ' rx="1.300"' + edge('#7c828c', .4));
  };
  // The fool's sceptre, topped with a spade. The little joker's is a plainer, shorter copy.
  const sceptre = (stripe, fancy) => line('M72.200 131L70.800 66', DEEP, 3) + line('M72.200 131L70.800 66', GOLD, 2) + line('M72.200 131L70.800 66', stripe, 2, dash('2.400 3.600')) + oval(70.700, 65.500, 3.400, 1.400, GOLD, edge(DEEP, .4))
    + spade(70.600, 56, .720, '#17171c', ` stroke="${GOLD}" stroke-width="1.700" stroke-linejoin="round"`) + (fancy ? star(70.600, 56.400, 2.300, GOLD) : '');
  function joker(big) {
    const who = JOKER[big ? 'big' : 'little'], id = `mJ${big ? 1 : 0}-${++made}`;
    const ray = i => { const a = i / 20 * Math.PI * 2, p = t => `${(50 + 95 * Math.cos(t)).toFixed(1)} ${(48 + 95 * Math.sin(t)).toFixed(1)}`; return `M50 48L${p(a)}L${p(a + Math.PI / 20)}Z`; };
    const sky = box(22, 13, 56, 114, `url(#${id}s)`) + shape(Array.from({ length: 20 }, (_, i) => ray(i)).join(''), big ? '#b5121b' : '#3b4127', op(big ? .17 : .13));
    const person = at(-1, 0, neck(who) + (big ? halfAndHalf() : private1(id + 'b')) + face(who)
      + (big ? smile(who, 58.400) + shape('M43.600 58.300Q45.800 55 50 56.200Q54.200 55 56.400 58.300Q58.400 58.700 59.200 56.700Q59.900 59.900 56.800 59.900Q53.400 57.300 50 57.500Q46.600 57.300 43.200 59.900Q40.100 59.900 40.800 56.700Q41.600 58.700 43.600 58.300Z', who.moustache, edge(dim(who.moustache, .35), .35)) + motley()
        : smile(who, 57.500) + wink(who) + ragCap()));
    const held = big ? sceptre('#a3202a', true) + hand(71.700, 104, '#f4f3ec', '#4d5236', line('M67.500 116L77.200 115M68.200 119.500L78.400 118.500', GOLD, 1.300))
      : at(71, 108, `<g transform="translate(-71.700 -104)">${sceptre('#55613a', false)}</g>`, 0, .700) + hand(71, 106, who.skin, '#85835f');
    return defs(id, who.sky) + `<g clip-path="url(#${id}f)">${sky}${person}${held}${banner(115.800, who.name, who.frame, big ? 5.600 : 4.800, big ? .500 : .300)}</g>`
      + `<rect x="22" y="13" width="56" height="114" fill="none" stroke="${who.frame}" stroke-width="2.400"/><rect x="23.700" y="14.700" width="52.600" height="110.600" fill="none" stroke="${GOLD}" stroke-width=".800"/>`;
  }
  // Down the corner: the word, then a spade, because that is the suit a joker belongs to. The big one wears a star.
  const jokerCorner = big => [...'JOKER'].map((c, i) => text(11.800, (big ? 25.500 : 17) + i * 9.600, 11, JOKER[big ? 'big' : 'little'].ink, c)).join('')
    + (big ? star(11.800, 11.500, 5.400, GOLD, edge(DEEP, .5)) : '') + pip('S', 11.800, big ? 71 : 63, 10);

  // The twos that outrank the ace keep their plain faces, with a ribbon to say so and the same gold-trimmed frame.
  const highTwo = s => `<rect x="22" y="13" width="56" height="114" fill="none" stroke="${BRANCH.S.frame}" stroke-width="1.600"/><rect x="23.500" y="14.500" width="53" height="111" fill="none" stroke="${GOLD}" stroke-width=".800"/>`
    + banner(65.300, 'HIGH DEUCE', BRANCH.S.frame, 5.200, .400) + star(50, 56.500, 4.200, GOLD, edge(DEEP, .45)) + star(50, 83.500, 4.200, GOLD, edge(DEEP, .45));

  // A mark of rank under the corner suit, so a court card can be told apart in a tight fan.
  const rankMark = r => r === 11 ? chevrons(12, 49, 5, 2, '#b8861f', 1.900)
    : r === 12 ? oak(12, 50.500, 1) : r === 13 ? star(12, 50.500, 5.600, '#b8861f') : '';
  return { face: courtCard, ace, mark: rankMark, joker, jokerCorner, highTwo };
})();

// Above the ace come the cards of the house rules: 15 and 16 are the high twos of spades and diamonds, 17 and 18 the jokers.
function cardFace(code) {
  const two = { S15: 'S2', S16: 'D2' }[code];
  const s = (two || code)[0], r = Number((two || code).slice(1));
  const label = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' }[r] || r;
  const corner = r > 14 ? COURT.jokerCorner(r === 18) : `<text x="${r === 10 ? 11.5 : 12}" y="23" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="${r === 10 ? 17 : 23}" fill="${ink(s)}">${label}</text>${pip(s, 12, 35, 15)}${two ? (s === 'D' ? pip('S', 12, 51, 10) : '') : r > 10 && r < 14 ? COURT.mark(r) : ''}`; // the high two of diamonds is a spade now
  let body;
  if (r > 14) body = COURT.joker(r === 18);
  else if (r === 14) body = COURT.ace(s);
  else if (r > 10) body = COURT.face(r, s);
  else body = PIPS[r].map(([x, y]) => pip(s, x, y, 15, y > 70)).join('') + (two ? COURT.highTwo(s) : '');
  return `<svg viewBox="0 0 100 140" aria-hidden="true"><rect x=".7" y=".7" width="98.600" height="138.600" rx="7" fill="#fdfbf4" stroke="#9a958a" stroke-width="1.400"/>${body}${corner}<g transform="rotate(180 50 70)">${corner}</g></svg>`;
}

const cardBack = () => `<svg viewBox="0 0 100 140" aria-hidden="true"><rect x="1" y="1" width="98" height="138" rx="7" fill="#fdfbf4" stroke="#777"/><rect x="7" y="7" width="86" height="126" rx="4" fill="#1d3557"/><path d="M7 37L37 7M7 67L67 7M7 97L93 11M7 127L93 41M33 133L93 73M63 133L93 103M63 7L93 37M33 7L93 67M7 11L93 97M7 41L93 127M7 73L67 133M7 103L37 133" stroke="#c9a44c" stroke-width="1.200" opacity=".55"/><circle cx="50" cy="70" r="21" fill="#1d3557" stroke="#c9a44c" stroke-width="2"/>${pip('S', 50, 70, 24).replace('#151515', '#e0b84c')}</svg>`;

// [name, skin, hair, hair style, headgear, facial hair, shirt, glasses]
const PEOPLE = [
  ['Soldier', '#c98e63', '#2b1b10', 'short', 'patrol', '', '#8b8564', 0],
  ['Sailor', '#efc29c', '#7a4a21', 'short', 'sailor', '', '#17223f', 0],
  ['Marine', '#8a5a3b', '#17100b', 'short', 'campaign', '', '#a9976d', 0],
  ['Airman', '#f0cbaa', '#c99a4a', 'bun', 'flight', '', '#212c4a', 0],
  ['Guardsman', '#6d432b', '#120c08', 'bun', 'ball', '', '#2a3f66', 0],
  ['Pilot', '#dca878', '#3a2617', 'short', 'headset', '', '#6a7049', 1],
  ['Old Salt', '#e8b893', '#d9d9d4', 'short', 'ball', 'beard', '#1c2338', 1],
  ['Top', '#a86f48', '#8f8f8a', 'bald', '', 'mustache', '#4a4a31', 0],
  ['Doc', '#f2c7a5', '#8c3b1f', 'long', '', '', '#8b8564', 1],
  ['Gunny', '#70462d', '#1a120c', 'bald', 'patrol', 'beard', '#56603c', 0],
  ['Skipper', '#e2b08a', '#b9b9b4', 'long', 'peaked', '', '#18203a', 0],
  ['Chief', '#b9805a', '#20150d', 'short', '', 'mustache', '#ab9a70', 0],
  ['SPC Olson', '#70462d', '#1a120c', 'bald', 'patrol', 'beard', '#8b8564', 0], // a computer player: Gunny's face, Army uniform
];
const AVATARS = 12; // how many of them players can pick from

// What each of them wears, in the same order. The shirt or jacket colour is the one above.
const UNIFORMS = [
  { kind: 'combat', camo: 'ocp', trousers: '#8b8564', name: 'HAYES', branch: 'U.S. ARMY', chest: 'sergeant', badge: 'cib' },
  { kind: 'jumper', trousers: '#141c34', ribbons: true },
  { kind: 'service', trousers: '#3b4531', tie: '#857650', belt: '#8c7b51', sleeve: 'marine', ribbons: true },
  { kind: 'jacket', trousers: '#212c4a', under: '#b4c6e2', tie: '#141d38', metal: '#cfd4da', sleeve: 'airman', name: 'NOVAK', ribbons: true },
  { kind: 'combat', trousers: '#22345a', name: 'REYES', branch: 'U.S. COAST GUARD', collar: 'eagle' },
  { kind: 'flight', trousers: '#626844', name: 'COLE' },
  { kind: 'peacoat', trousers: '#1a2036' },
  { kind: 'jacket', agsu: true, trousers: '#6f624b', under: '#cbbd96', tie: '#3b3826', metal: '#b0904e', sleeve: 'firstSergeant', name: 'DANIELS', ribbons: true },
  { kind: 'combat', camo: 'ocp', trousers: '#8b8564', name: 'PARK', branch: 'U.S. ARMY', chest: 'corporal', badge: 'cmb' },
  { kind: 'combat', camo: 'marpat', trousers: '#4a5334', name: 'WARD', branch: 'U.S. MARINES', collar: 'chevrons' },
  { kind: 'jacket', trousers: '#141a2e', under: '#f1efe8', tie: '#0c0e16', metal: '#d6b056', double: true, stripes: true, ribbons: true },
  { kind: 'service', trousers: '#998a64', belt: '#a8976c', anchors: true, ribbons: true },
  { kind: 'combat', camo: 'ocp', trousers: '#8b8564', name: 'OLSON', branch: 'U.S. ARMY', chest: 'specialist' },
];

function avatar(i) {
  const [, skin, hair, style, gear, face, shirt, glasses] = PEOPLE[i] || PEOPLE[0];
  const hairBack = style === 'long' ? `<path d="M26 46Q22 14 50 14Q78 14 74 46L78 76H22Z" fill="${hair}"/>`
    : style === 'bun' ? `<circle cx="73" cy="54" r="10" fill="${hair}"/>` : '';
  const hairTop = style === 'bald' ? '' : `<path d="M29 45Q27 19 50 19Q73 19 71 45Q66 30 56 29Q40 34 34 30Q30 35 29 45Z" fill="${hair}"/>`;
  const hats = {
    patrol: '<path d="M28 33L31 17Q50 10 69 17L72 33Z" fill="#59633f"/><path d="M24 34Q50 26 76 34Q50 41 24 34Z" fill="#434b2f"/>',
    sailor: '<path d="M29 30Q28 12 50 12Q72 12 71 30Z" fill="#f4f4f0"/><rect x="27" y="26" width="46" height="8" rx="4" fill="#dcdcd6"/>',
    campaign: '<path d="M35 29Q36 6 50 11Q64 6 65 29Z" fill="#8a6f45"/><ellipse cx="50" cy="30" rx="34" ry="6" fill="#77603b"/><rect x="35" y="23" width="30" height="5" fill="#3f321d"/>',
    flight: '<path d="M27 33Q34 14 68 18L74 31Q50 26 27 33Z" fill="#2c4166"/>',
    headset: '<path d="M27 46Q24 14 50 14Q76 14 73 46" stroke="#222" stroke-width="5" fill="none"/><rect x="21" y="38" width="11" height="17" rx="5" fill="#333"/><rect x="68" y="38" width="11" height="17" rx="5" fill="#333"/><path d="M26 54Q30 70 44 66" stroke="#222" stroke-width="2.500" fill="none"/>',
    peaked: '<path d="M24 24Q26 6 50 6Q74 6 76 24L70 30H30Z" fill="#f4f4f0"/><rect x="30" y="26" width="40" height="7" fill="#151a28"/><path d="M31 33Q50 29 69 33Q60 41 50 40Q40 41 31 33Z" fill="#0b0d12"/><circle cx="50" cy="28" r="4" fill="#e0b84c"/>',
    ball: '<path d="M28 34Q27 13 50 13Q73 13 72 34Z" fill="#20262e"/><path d="M30 33Q50 27 70 33Q62 40 50 39Q38 40 30 33Z" fill="#11151a"/><circle cx="50" cy="23" r="4" fill="#e0b84c"/>',
  };
  const whiskers = face === 'beard' ? `<path d="M30 52Q33 77 50 77Q67 77 70 52Q64 66 50 61Q36 66 30 52Z" fill="${hair}"/>`
    : face === 'mustache' ? `<path d="M39 61Q50 54 61 61Q50 60 39 61Z" fill="${hair}" stroke="${hair}" stroke-width="3"/>` : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#b9ac87"/>${hairBack}
    <path d="M14 93Q20 73 41 70H59Q80 73 86 93Q70 100 50 100Q30 100 14 93Z" fill="${shirt}"/>
    <path d="M42 60H58V73Q50 80 42 73Z" fill="${skin}"/><path d="M42 68Q50 73 58 68V64H42Z" fill="#000" opacity=".15"/>
    <circle cx="29" cy="47" r="4.500" fill="${skin}"/><circle cx="71" cy="47" r="4.500" fill="${skin}"/>
    <path d="M29 40Q29 22 50 22Q71 22 71 40Q71 71 50 71Q29 71 29 40Z" fill="${skin}"/>${hairTop}
    <path d="M36 40q5-3 10 0M54 40q5-3 10 0" stroke="#2a1b10" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="41" cy="46" r="2.400" fill="#241a12"/><circle cx="59" cy="46" r="2.400" fill="#241a12"/>
    <path d="M50 47L47 55H52" stroke="#000" opacity=".25" stroke-width="1.600" fill="none"/>
    <path d="M43 62Q50 67 57 62" stroke="#6e2f28" stroke-width="2" fill="none" stroke-linecap="round"/>${whiskers}
    ${glasses ? '<g stroke="#333" stroke-width="1.800" fill="none"><circle cx="41" cy="46" r="7"/><circle cx="59" cy="46" r="7"/><path d="M48 46h4"/></g>' : ''}${hats[gear] || ''}</svg>`;
}

// Original emblems themed on each lobby. They are not the units' official insignia.
const G1 = '#e8c46a';
const line = (d, w = 6) => `<path d="${d}" fill="none" stroke="${G1}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const solid = d => `<path d="${d}" fill="${G1}"/>`;
const jet = solid('M100 52L108 88L146 118V128L108 116L106 134L118 146V152L100 147L82 152V146L94 134L92 116L54 128V118L92 88Z');
const EMBLEMS = {
  easy: ['#33492c', line('M60 90Q62 56 100 54Q138 56 140 90Q126 80 113 90Q100 80 87 90Q74 80 60 90Z', 5) + line('M60 90L96 132M87 90L98 132M113 90L102 132M140 90L104 132', 3) + solid('M93 130h14v18H93Z')],
  tuskegee: ['#7c1f24', solid('M94 60Q100 48 106 60L108 90L150 100V112L108 110L105 134L120 142V150H80V142L95 134L92 110L50 112V100L92 90Z')],
  hellfighters: ['#1f2b4d', solid('M108 58h8v68h-8Z') + solid('M116 58Q142 66 138 96Q134 78 116 78Z') + `<ellipse cx="94" cy="128" rx="22" ry="16" fill="${G1}"/>`],
  '442nd': ['#24466b', solid('M100 50L142 66Q142 126 100 150Q58 126 58 66Z') + '<path d="M100 66L124 96H109V130H91V96H76Z" fill="#24466b"/>'],
  sixtripleeight: ['#4a2f5c', line('M58 72H142V130H58Z') + line('M58 74L100 106L142 74') + line('M60 128L88 100M140 128L112 100', 4)],
  bigredone: ['#3d4a2a', line('M62 62L138 138M138 62L62 138', 8) + solid('M54 56L70 60L60 70ZM146 56L130 60L140 70Z') + solid('M100 84l5 11h12l-10 8 4 12-11-7-11 7 4-12-10-8h12Z')],
  tenthmountain: ['#2d5570', solid('M50 138L86 70L104 104L118 82L150 138Z') + '<path d="M86 70L74 93L83 89L88 96L93 87L98 93Z" fill="#fff"/>'],
  devildogs: ['#7a1d1d', `<ellipse cx="100" cy="118" rx="27" ry="23" fill="${G1}"/>` + [[66, 92], [86, 70], [114, 70], [134, 92]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="15" fill="${G1}"/>`).join('')],
  blacksheep: ['#20303a', [[82, 88], [100, 80], [118, 88], [128, 104], [112, 114], [90, 114], [74, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="17" fill="${G1}"/>`).join('') + solid('M82 114h7v28h-7ZM112 114h7v28h-7Z') + '<ellipse cx="68" cy="92" rx="15" ry="19" fill="#111"/>' + line('M58 80L48 74M76 78L84 70', 5)],
  jollyrogers: ['#15181d', jet + line('M56 150Q78 138 100 150T144 150', 4)],
  seabees: ['#1d4a52', `<circle cx="100" cy="100" r="33" fill="none" stroke="${G1}" stroke-width="13"/><circle cx="100" cy="100" r="45" fill="none" stroke="${G1}" stroke-width="9" stroke-dasharray="12 11.700"/>` + line('M82 118L118 82', 10) + solid('M108 68L128 66L134 72L132 92L122 82L118 82L108 72Z')],
  greenland: ['#14506b', line('M100 54V146M60 77L140 123M140 77L60 123', 6) + line('M86 60L100 72L114 60M86 140L100 128L114 140M60 96L76 91L73 74M140 96L124 91L127 74M60 104L76 109L73 126M140 104L124 109L127 126', 4)],
};

function emblem(id, name) {
  const [color, art] = EMBLEMS[id] || EMBLEMS.easy;
  const text = String(name).toUpperCase().replace(/[<>&"]/g, '');
  const size = text.length > 16 ? 15 : 18;
  return `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97" fill="#101a12" stroke="${G1}" stroke-width="4"/>
    <circle cx="100" cy="100" r="67" fill="${color}" stroke="${G1}" stroke-width="3"/>
    <path id="up-${id}" d="M23 100A77 77 0 0 1 177 100" fill="none"/>
    <text font-family="Georgia,serif" font-weight="700" font-size="${size}" fill="#f4efdf" text-anchor="middle"><textPath href="#up-${id}" startOffset="50%">${text}</textPath></text>
    <text x="100" y="188" font-size="18" fill="${G1}" text-anchor="middle">★ ★ ★</text>${art}</svg>`;
}
