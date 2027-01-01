'use strict';
// Your own two hands as you see them from your seat. Each is sculpted as one continuous piece of skin
// (rounded shapes melted together, then wrapped in a surface), with its own creases and thumbnail, and
// wears your avatar's sleeve. They are drawn in two layers, behind the cards and in front of them.
const holding = (() => {
  const UNIT = .25; // model units to one card width, so cloth patterns come out life size

  // The grip is the natural one for a fan of cards: the thumb lies across the front, the side of the
  // first finger presses behind, and the other three curl underneath it in a loose fist. From your own
  // eyes that is the thumb side of the hand. Everything is measured in card widths from where the left
  // hand grips the fan: [across to the right, up, out toward you, thickness]. The right hand is its mirror.
  const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Which way the hand lies: ALONG from the wrist to the knuckles (bent back a little from the forearm,
  // as a wrist is when holding something up), SIDE toward the thumb, which is straight at you, and PALM
  // out of the palm (down and to the right, the way the fingers curl).
  const ALONG = [Math.cos(.96), Math.sin(.96), 0], SIDE = [0, 0, 1];
  const PALM = cross(ALONG, SIDE); // which is what makes it a left hand
  const WRIST = [-1.04, -1.02, -.56], AWAY = [-.82, -.57]; // and the way the forearm runs from it
  // A point of the hand: so far along it, toward the thumb side, and toward the palm.
  const spot = (a, side, palm, r) => [0, 1, 2].map(i => WRIST[i] + ALONG[i] * a + SIDE[i] * side + PALM[i] * palm).concat(r);
  // A finger from its knuckle: each bone's length and the way it points, in degrees up from level.
  function finger(knuckle, bones, points, thick) {
    const joints = [knuckle.slice(0, 3).concat(thick[0])];
    bones.forEach((len, n) => {
      const a = points[n] * Math.PI / 180, [x, y, z] = joints[n];
      joints.push([x + Math.cos(a) * len, y + Math.sin(a) * len, z, thick[n + 1]]);
    });
    return joints;
  }
  const HAND = {
    thumb: [spot(.28, .2, .16, .26), [-.46, -.4, 0, .2], [-.26, .055, .12, .172], [-.005, .385, .135, .134]],
    fingers: [ // index to little: knuckle, middle joint, last joint, tip
      finger(spot(1, .3, 0), [.55, .36, .31], [42, 14, -8], [.19, .157, .14, .122]),
      finger(spot(.98, .06, .14), [.56, .38, .31], [12, -68, -122], [.2, .166, .146, .124]),
      finger(spot(.9, -.18, .18), [.52, .36, .3], [2, -82, -138], [.194, .162, .142, .12]),
      finger(spot(.78, -.4, .2), [.42, .29, .26], [-10, -94, -148], [.172, .144, .128, .11]),
    ],
  };

  // --- sculpting -----------------------------------------------------------------------------------
  // A rounded cone from a to b: how far a point is from its surface.
  function cone(a, b, r1 = a[3], r2 = b[3]) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9;
    const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
    return (x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2], t = px * bx + py * by + pz * bz, u = t - l2;
      const qx = px * l2 - bx * t, qy = py * l2 - by * t, qz = pz * l2 - bz * t, x2 = qx * qx + qy * qy + qz * qz;
      const y2 = t * t * l2, z2 = u * u * l2, k = Math.sign(rr) * rr * rr * x2;
      if (Math.sign(u) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
      if (Math.sign(t) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
      return (Math.sqrt(x2 * a2 * il2) + t * rr) * il2 - r1;
    };
  }
  // Two shapes melted into one, over a join about k wide.
  const melt = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };

  // The parts of a hand: the palm and wrist, the four fingers, and the end of the thumb. Shapes within a
  // part melt together over a join this wide, and the parts then meet more crisply or less.
  const JOIN = [.17, .03, .03, .03, .03, .035];
  function anatomy() {
    const { thumb: [root, knuckle, joint, tip], fingers } = HAND;
    const beside = [-AWAY[1], AWAY[0]]; // across the wrist
    const at = (d, side, z, r) => [WRIST[0] + AWAY[0] * d + beside[0] * side, WRIST[1] + AWAY[1] * d + beside[1] * side, WRIST[2] + z, r];
    const shapes = [], add = (part, ...made) => made.forEach(f => shapes.push({ f, part }));
    // the wrist: broader from thumb side to little finger side than it is thick
    add(0, cone(at(0, 0, .1, .29), at(.6, 0, .08, .33)), cone(at(0, .02, -.14, .27), at(.6, .02, -.12, .3)));
    // a bone from the wrist to each knuckle, which together make the flat of the hand
    add(0, ...fingers.map((f, i) => cone(spot(.04, .16 - i * .1, 0, .24), f[0], .24, f[0][3] * 1.08)));
    add(0, cone(spot(.3, .1, .16, .27), knuckle, .27, .19),       // the ball of the thumb
      cone(spot(.2, -.2, .12, .2), spot(.75, -.32, .12, .16)),    // the cushion under the little finger
      cone(knuckle, fingers[0][0], .14, .16), cone(root, knuckle)); // the web, and the root of the thumb
    fingers.forEach((f, n) => add(n + 1, cone(f[0], f[1]), cone(f[1], f[2]), cone(f[2], f[3]), cone(f[1], f[1], f[1][3] * 1.05, f[1][3] * 1.05)));
    add(5, cone(knuckle, joint), cone(joint, tip, joint[3] * 1.03, tip[3]), cone(joint, joint, joint[3] * 1.07, joint[3] * 1.07), cone(knuckle, knuckle, knuckle[3] * 1.05, knuckle[3] * 1.05));
    const part = new Float64Array(6);
    // How far a point is from the skin, counting only the shapes given. Leaves each part's own distance in part.
    const field = (x, y, z, list) => {
      part.fill(1e3);
      for (let i = 0; i < list.length; i++) {
        const { f, part: p } = list[i], d = f(x, y, z);
        part[p] = part[p] === 1e3 ? d : melt(part[p], d, JOIN[p]);
      }
      // Fingers that nearly touch are joined in a soft groove. (A hair of a gap between them is finer
      // than the surface can trace, and shows as a ragged, speckled edge.)
      const digits = melt(melt(melt(part[1], part[2], .075), part[3], .075), part[4], .075);
      return melt(melt(part[0], digits, .09), part[5], .08);
    };
    const points = [...fingers.flat(), root, knuckle, joint, tip, at(.65, 0, .1, .36), at(.65, 0, -.14, .34), spot(.3, .1, .16, .32)];
    const low = [0, 1, 2].map(i => Math.min(...points.map(p => p[i] - p[3])) - .08);
    const high = [0, 1, 2].map(i => Math.max(...points.map(p => p[i] + p[3])) + .08);
    return { shapes, field, part, low, high };
  }

  // Wraps a surface round the sculpted shape (surface nets), with a normal, the shade that nearby skin
  // casts, and which two bones carry each point.
  function surface(step = .029) {
    const { shapes, field, part, low, high } = anatomy();
    const n = [0, 1, 2].map(i => Math.ceil((high[i] - low[i]) / step)), [nx, ny, nz] = n;
    const W = nx + 1, H = ny + 1, value = new Float32Array(W * H * (nz + 1)).fill(NaN);
    const x = i => low[0] + i * step, y = j => low[1] + j * step, z = k => low[2] + k * step;
    const id = (i, j, k) => i + W * (j + H * k);
    // The space is taken a block at a time: only the shapes near a block are measured inside it.
    const B = 5, half = B * step * .87, reach = half + step * 2, far = [];
    const BX = Math.ceil(nx / B), BY = Math.ceil(ny / B), near = [], dist = new Float64Array(shapes.length);
    const blockOf = (i, j, k) => Math.min(BX - 1, i / B | 0) + BX * (Math.min(BY - 1, j / B | 0) + BY * (k / B | 0));
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const cx = x(i + B / 2), cy = y(j + B / 2), cz = z(k + B / 2);
      let least = 1e3;
      for (let m = 0; m < shapes.length; m++) { dist[m] = shapes[m].f(cx, cy, cz); if (dist[m] < least) least = dist[m]; }
      const list = shapes.filter((_, m) => dist[m] < least + 2 * half + .14);
      near[blockOf(i, j, k)] = list;
      const d = field(cx, cy, cz, list);
      if (Math.abs(d) > reach) { far.push([i, j, k, d]); continue; } // most blocks are nowhere near the skin
      for (let c = k; c <= Math.min(nz, k + B); c++) for (let b = j; b <= Math.min(ny, j + B); b++) for (let a = i; a <= Math.min(nx, i + B); a++) {
        if (Number.isNaN(value[id(a, b, c)])) value[id(a, b, c)] = field(x(a), y(b), z(c), list);
      }
    }
    for (const [i, j, k, d] of far) for (let c = k; c <= Math.min(nz, k + B); c++) for (let b = j; b <= Math.min(ny, j + B); b++) for (let a = i; a <= Math.min(nx, i + B); a++) {
      if (Number.isNaN(value[id(a, b, c)])) value[id(a, b, c)] = d;
    }
    const cell = new Int32Array(nx * ny * nz).fill(-1), found = [];
    const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const v = new Float32Array(8);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let inside = 0;
      for (let c = 0; c < 8; c++) { v[c] = value[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) inside++; }
      if (!inside || inside === 8) continue;
      let sx = 0, sy = 0, sz = 0, count = 0;
      for (let e = 0; e < 12; e++) {
        const a = EDGES[e][0], b = EDGES[e][1];
        if ((v[a] < 0) === (v[b] < 0)) continue;
        const t = v[a] / (v[a] - v[b]);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; count++;
      }
      cell[i + nx * (j + ny * k)] = found.length;
      found.push([x(i + sx / count), y(j + sy / count), z(k + sz / count), blockOf(i, j, k)]);
    }
    const index = [];
    const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) index.push(a, b, c, a, c, d); };
    const at = (i, j, k) => cell[i + nx * (j + ny * k)];
    for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const here = value[id(i, j, k)] < 0;
      if (i < nx && j && k && j < ny && k < nz && here !== value[id(i + 1, j, k)] < 0) quad(at(i, j - 1, k - 1), at(i, j, k - 1), at(i, j, k), at(i, j - 1, k));
      if (j < ny && i && k && i < nx && k < nz && here !== value[id(i, j + 1, k)] < 0) quad(at(i - 1, j, k - 1), at(i, j, k - 1), at(i, j, k), at(i - 1, j, k));
      if (k < nz && i && j && i < nx && j < ny && here !== value[id(i, j, k + 1)] < 0) quad(at(i - 1, j - 1, k), at(i, j - 1, k), at(i, j, k), at(i - 1, j, k));
    }
    // the field between grid points
    const sample = (px, py, pz) => {
      const fx = Math.max(0, Math.min(nx - .001, (px - low[0]) / step)), fy = Math.max(0, Math.min(ny - .001, (py - low[1]) / step)), fz = Math.max(0, Math.min(nz - .001, (pz - low[2]) / step));
      const i = fx | 0, j = fy | 0, k = fz | 0, u = fx - i, t = fy - j, q = fz - k, o = id(i, j, k), row = W, layer = W * H;
      const a = value[o] + (value[o + 1] - value[o]) * u, b = value[o + row] + (value[o + row + 1] - value[o + row]) * u;
      const c = value[o + layer] + (value[o + layer + 1] - value[o + layer]) * u, d = value[o + layer + row] + (value[o + layer + row + 1] - value[o + layer + row]) * u;
      const front = a + (b - a) * t;
      return front + (c + (d - c) * t - front) * q;
    };
    const data = new Float32Array(found.length * 10), e = step * .8;
    found.forEach(([px, py, pz, block], i) => {
      let gx = sample(px + e, py, pz) - sample(px - e, py, pz), gy = sample(px, py + e, pz) - sample(px, py - e, pz), gz = sample(px, py, pz + e) - sample(px, py, pz - e);
      const len = Math.hypot(gx, gy, gz) || 1; gx /= len; gy /= len; gz /= len;
      let shut = 0; // how hemmed in this point is by other skin
      for (const [d, weight] of [[.05, .35], [.1, .35], [.18, .3]]) shut += weight * Math.max(0, Math.min(1, 1 - sample(px + gx * d, py + gy * d, pz + gz * d) / d));
      field(px, py, pz, near[block]);
      let first = 0, second = 1;
      if (part[1] < part[0]) { first = 1; second = 0; }
      for (let b = 2; b < 6; b++) { if (part[b] < part[first]) { second = first; first = b; } else if (part[b] < part[second]) second = b; }
      const share = 1 / (1 + Math.exp(-(part[second] - part[first]) / .03));
      data.set([px, py, pz, gx, gy, gz, first, second, share, 1 - shut], i * 10);
    });
    return { data, index: new Uint16Array(index), vertices: found.length };
  }

  // --- the skin ------------------------------------------------------------------------------------
  const VS = `attribute vec3 p,n; attribute vec4 s; uniform mat4 vp; uniform vec4 bone[6], place; uniform vec2 pivot[6], wrist; uniform float side;
    varying vec3 N,Q; varying float open;
    vec2 spin(vec4 r, vec2 v){ return vec2(r.x*v.x-r.y*v.y, r.y*v.x+r.x*v.y); }
    void main(){ int a=int(s.x+.5), b=int(s.y+.5);
      vec2 pa=spin(bone[a],p.xy-pivot[a])+pivot[a]+bone[a].zw, pb=spin(bone[b],p.xy-pivot[b])+pivot[b]+bone[b].zw;
      vec3 m=vec3(mix(pb,pa,s.z),p.z), f=vec3(mix(spin(bone[b],n.xy),spin(bone[a],n.xy),s.z),n.z);
      m.x*=side; f.x*=side;
      vec2 w=vec2(wrist.x*side,wrist.y);
      m.xy=spin(place,m.xy-w)+w+place.zw; f.xy=spin(place,f.xy);
      N=f; Q=p; open=s.w; gl_Position=vp*vec4(m*${UNIT},1.); }`;
  const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 skin, along, nailY[5]; uniform vec4 nailAt[5], nailX[5], warm[5], crease[3];
    // nailAt: middle of each nail and half its length. nailX: its width axis and half its width. nailY: toward the tip.
    varying vec3 N,Q; varying float open;
    float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
    float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z); }
    void main(){
      vec3 n=normalize(N), base=skin;
      // no two patches of skin are quite the same shade, and there is a fine grain to it
      base*=.94+.12*noise(Q*9.); base=mix(base, base*vec3(1.05,.9,.88), smoothstep(.5,.8,noise(Q*5.+3.))*.6);
      base*=.965+.07*noise(Q*48.);
      float flush=0.; // knuckles and the tip of the thumb run warmer
      for(int i=0;i<5;i++){ vec3 d=Q-warm[i].xyz; flush+=exp(-dot(d,d)/(warm[i].w*warm[i].w)); }
      base=mix(base, base*vec3(1.07,.8,.76), clamp(flush,0.,1.)*.75);
      for(int i=0;i<3;i++){ // the folds of skin over the joints
        vec3 d=Q-crease[i].xyz; float a=dot(d,along)+.022*(noise(Q*17.)-.5)+.5*dot(d,d), off=length(d-along*dot(d,along));
        base*=1.-.3*(1.-smoothstep(.003,.013,abs(a)))*(1.-smoothstep(crease[i].w*.55,crease[i].w,off))*smoothstep(-.02,.06,d.z+.06); }
      // a nail on the back of each fingertip, and the fold of skin round it
      float nail=0.; vec2 q=vec2(0.);
      for(int i=0;i<5;i++){
        vec3 d=Q-nailAt[i].xyz;
        vec2 p=vec2(dot(d,nailX[i].xyz)/nailX[i].w, dot(d,nailY[i])/nailAt[i].w);
        float r=length(p), h=dot(d,cross(nailX[i].xyz,nailY[i]));
        float face=smoothstep(-.075,-.045,h)*(1.-smoothstep(.035,.065,h)), here=(1.-smoothstep(.88,1.02,r))*face;
        base*=1.-.22*face*(1.-smoothstep(0.,.18,abs(r-1.08)));
        if(here>nail){ nail=here; q=p; } }
      vec3 plate=mix(skin, vec3(.88,.56,.56), .45)*(1.+.12*(1.-smoothstep(.1,.9,length(q))));
      plate=mix(plate, vec3(.93,.86,.78), smoothstep(.62,.76,q.y+.14*q.x*q.x)*.8);   // the free edge
      plate=mix(plate, vec3(.93,.78,.74), (1.-smoothstep(.5,1.,length(vec2(q.x*1.3,(q.y+.82)*2.6))))*.45); // the half moon
      base=mix(base,plate,nail);
      vec3 key=normalize(vec3(-.4,.8,.55));
      float wrap=clamp((dot(n,key)+.4)/1.4,0.,1.), fill=max(dot(n,normalize(vec3(.8,.15,.35))),0.);
      vec3 lit=base*(.3+.7*wrap+.14*fill) + base*vec3(.22,.05,.02)*(1.-wrap); // blood warms the shadowed side
      lit*=mix(vec3(.5,.36,.32), vec3(1.), open); // where skin closes on skin
      float gloss=pow(max(dot(reflect(-key,n),vec3(0,0,1)),0.), mix(12.,60.,nail));
      lit+=gloss*mix(.07+.05*noise(Q*30.),.5,nail) + pow(1.-abs(n.z),3.)*vec3(.13,.085,.06)*open;
      gl_FragColor=vec4(lit,1.); }`;

  let paint, layers, state = null, shown = null, frame = 0;
  const meshes = {};

  function setUp() {
    if (paint !== undefined) return paint;
    paint = null;
    layers = ['back', 'front'].map(side => {
      const c = document.createElement('canvas');
      c.className = `hands ${side}`;
      c.setAttribute('aria-hidden', 'true');
      return c;
    });
    const source = document.createElement('canvas');
    const r = renderer(source); // the sleeves are drawn just as the other players' are
    if (!r) return paint;
    const gl = r.gl, program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(shader)); return paint; }
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program)); return paint; }
    const uniform = {};
    for (const k of ['vp', 'bone', 'place', 'pivot', 'wrist', 'side', 'skin', 'nailAt', 'nailX', 'nailY', 'along', 'warm', 'crease']) uniform[k] = gl.getUniformLocation(program, k);
    const attr = ['p', 'n', 's'].map(k => gl.getAttribLocation(program, k));
    paint = { source, r, program, uniform, attr };
    return paint;
  }

  // Sculpted once, when first needed. Also where its nail, creases and warm spots are.
  let mesh = null;
  function hand() {
    if (mesh) return mesh;
    const { gl } = paint.r, { data, index } = surface();
    const points = gl.createBuffer(), order = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    const { thumb: [, knuckle, joint, tip], fingers } = HAND;
    const lead = unit([0, 1, 2].map(i => tip[i] - joint[i]));
    const toward = unit([-.34, .16, .93]), k = dot(toward, lead);
    const out = unit(toward.map((v, i) => v - lead[i] * k)); // which way the thumbnail faces: at you
    // A nail lies on the back of the last bone, reaching nearly to the very tip. back is the way the
    // back of that finger faces.
    function nail(from, to, back, half, wide) {
      const axis = [0, 1, 2].map(i => to[i] - from[i]), len = Math.hypot(...axis), lie = axis.map(x => x / len);
      const u = dot(back, lie), face = unit(back.map((v, i) => v - lie[i] * u));
      const t = (len + to[3] * .8 - half) / len; // its middle, so that the free edge meets the tip
      const radius = from[3] + (to[3] - from[3]) * Math.min(1, t);
      const round = t > 1 ? Math.sqrt(Math.max(0, to[3] ** 2 - ((t - 1) * len) ** 2)) : radius;
      return { at: [...[0, 1, 2].map(i => from[i] + axis[i] * t + face[i] * round * .97), half], x: [...cross(lie, face), wide], y: lie };
    }
    // The fingers curl clockwise, so their backs face the other way, turned a little toward you.
    const nails = [nail(joint, tip, out, .14, .092), ...fingers.map(([, , last, end]) => {
      const a = unit([end[0] - last[0], end[1] - last[1], 0]);
      return nail(last, end, [-a[1] * .74, a[0] * .74, .67], .105, .074);
    })];
    const over = (p, d) => [0, 1, 2].map(i => p[i] + out[i] * p[3] + lead[i] * d); // on the back of the thumb
    return mesh = {
      points, order, count: index.length, along: lead,
      nailAt: nails.flatMap(n => n.at), nailX: nails.flatMap(n => n.x), nailY: nails.flatMap(n => n.y),
      warm: [[...over(joint, 0), .13], [...over(knuckle, 0), .15], [...tip.slice(0, 3), .16], [...fingers[1][3].slice(0, 3), .15], [...fingers[2][3].slice(0, 3), .14]].flat(),
      crease: [[...over(joint, -.025), .12], [...over(joint, .028), .095], [...over(knuckle, .02), .11]].flat(),
      pivots: [[0, 0], ...fingers.map(f => f[0].slice(0, 2)), knuckle.slice(0, 2)].flat(),
    };
  }

  const mix = (a, b, u) => a + (b - a) * u;
  const bump = t => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(hex.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');

  // The skin of one hand. side is 1 for your left and -1 for your right.
  function flesh(who, side, at, curl, time, vp) {
    const { r: { gl }, program, uniform, attr } = paint, mesh = hand();
    const hex = (PEOPLE[who] || PEOPLE[0])[1], was = gl.getParameter(gl.CURRENT_PROGRAM);
    gl.useProgram(program);
    // The fingers and the end of the thumb each turn a little on their own knuckle.
    const ease = bump(time / .7), angle = n => -.05 * curl * (n / 3) + .15 * bump((time - n * .09) / .6) - (n ? .1 : .72) * at.rest;
    const bones = [1, 0, 0, 0];
    for (let n = 0; n < 4; n++) bones.push(Math.cos(angle(n)), Math.sin(angle(n)), 0, 0);
    const thumb = .12 * ease - .34 * at.rest;
    bones.push(Math.cos(thumb), Math.sin(thumb), -.035 * ease, -.025 * ease);
    gl.uniformMatrix4fv(uniform.vp, false, vp);
    gl.uniform4fv(uniform.bone, bones);
    gl.uniform2fv(uniform.pivot, mesh.pivots);
    gl.uniform4f(uniform.place, Math.cos(at.turn), Math.sin(at.turn), at.x, at.y);
    gl.uniform2f(uniform.wrist, WRIST[0], WRIST[1]);
    gl.uniform1f(uniform.side, side);
    gl.uniform3fv(uniform.skin, [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
    gl.uniform4fv(uniform.nailAt, mesh.nailAt);
    gl.uniform4fv(uniform.nailX, mesh.nailX);
    gl.uniform3fv(uniform.nailY, mesh.nailY);
    gl.uniform3fv(uniform.along, mesh.along);
    gl.uniform4fv(uniform.warm, mesh.warm);
    gl.uniform4fv(uniform.crease, mesh.crease);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points);
    [[3, 0], [3, 12], [4, 24]].forEach(([size, off], i) => {
      gl.enableVertexAttribArray(attr[i]);
      gl.vertexAttribPointer(attr[i], size, gl.FLOAT, false, 40, off);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    gl.useProgram(was);
  }

  // The cuff and sleeve of one hand.
  function sleeve(who, side, at) {
    const { r } = paint, [, , , , , , shirt] = PEOPLE[who] || PEOPLE[0];
    const u = UNIFORMS[who] || UNIFORMS[0], cloth = u.camo === 'ocp' ? 5 : u.camo ? 2 : 1;
    const c = Math.cos(at.turn), s = Math.sin(at.turn), wx = WRIST[0] * side, wy = WRIST[1];
    r.setWorld([c, s, 0, -s, c, 0, 0, 0, 1], [(wx + at.x - (c * wx - s * wy)) * UNIT, (wy + at.y - (s * wx + c * wy)) * UNIT, 0]);
    const put = ([x, y, z, rad]) => [x * side * UNIT, y * UNIT, z * UNIT, (rad || 0) * UNIT];
    let parts = 0; // each shape has a name, so it is only built once
    const tube = (color, points, opt) => r.sweep(color, points.map(put), .08, { ...opt, keep: `sleeve${side}.${parts++}` });
    const along = d => [WRIST[0] + AWAY[0] * d, WRIST[1] + AWAY[1] * d, WRIST[2]];
    // The cuff ends at the wrist and takes its shape, which is wider toward you than it is from side to side.
    const from = put(along(.04)), to = put(along(.68)), d = to.slice(0, 3).map((v, i) => v - from[i]), len = Math.hypot(...d);
    const stand = [Math.asin(d[2] / len), Math.atan2(-d[0], d[1])]; // lies along the arm
    r.draw('tube', shade(shirt, .84), from.slice(0, 3).map((v, i) => v + d[i] / 2), [.4 * UNIT, len, .475 * UNIT], ...stand, .08, { pattern: cloth });
    const rim = (dist, wide, deep, thick, color, opt) => tube(color, Array.from({ length: 25 }, (_, k) => {
      const ang = k / 24 * Math.PI * 2, [x, y, z] = along(dist), co = Math.cos(ang) * wide;
      return [x - AWAY[1] * co, y + AWAY[0] * co, z + Math.sin(ang) * deep, thick];
    }), opt);
    rim(.075, .367, .442, .035, shade(shirt, .82), { pattern: cloth }); // the hem of the cuff
    if (u.under) rim(.01, .358, .433, .04, u.under, { pattern: 1 });   // a shirt cuff showing under the jacket
    if (u.stripes) [.462, .474, .488, .502].forEach((wide, n) => rim(.84 + n * .16, wide, wide, .035, '#d6b056', { pattern: 0 })); // a captain's stripes
    tube(shirt, [[...along(.62), .425], [...along(1.3), .48], [...along(1.8), .53], [...along(2.5), .61], [...along(3.5), .69]], { pattern: cloth });
  }

  // The ground the cards cover: each is w wide, turned about (x, y), with its foot 'inside' below that.
  function outline({ x, y, w, inside, turns }, dpr) {
    const all = new Path2D(), one = new Path2D();
    one.rect(-w / 2, inside - 1.4 * w, w, 1.4 * w);
    for (const turn of turns) all.addPath(one, new DOMMatrix().scale(dpr).translate(x, y).rotate(turn));
    return all;
  }
  function render(pose, time) {
    const { who, W, H, w, gx, gy } = shown, { source, r } = paint;
    const dpr = Math.min(2, window.devicePixelRatio || 1), pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (source.width !== pw || source.height !== ph) { source.width = pw; source.height = ph; }
    layers.forEach((layer, i) => {
      // Straight on, a card width being w pixels. Behind the cards goes the whole of the hand (the cards
      // hide what they should), and in front of them only what stands proud of them.
      const deep = 4, cut = i ? 1 - .004 / deep : 0;
      const vp = [2 * w / (UNIT * W), 0, 0, 0, 0, 2 * w / (UNIT * H), 0, 0, 0, 0, -2 / deep, 0, 2 * gx / W - 1, 1 - 2 * gy / H, cut, 1];
      r.begin(vp, [0, 0, 1], [0, 0, 0, 0]);
      for (const [side, at] of [[1, pose.left], [-1, pose.right]]) {
        flesh(who, side, at, pose.curl, time, vp);
        sleeve(who, side, at);
      }
      if (layer.width !== pw || layer.height !== ph) { layer.width = pw; layer.height = ph; }
      const g = layer.getContext('2d');
      g.clearRect(0, 0, pw, ph);
      if (i && shown.cards) { // a soft shadow on the cards under your thumbs, and nowhere else
        g.save();
        g.shadowColor = 'rgba(0, 0, 0, .5)';
        g.shadowBlur = 7 * dpr;
        g.shadowOffsetX = pw * 2 - 2 * dpr;
        g.shadowOffsetY = 4 * dpr;
        g.drawImage(source, -pw * 2, 0);
        g.restore();
        g.globalCompositeOperation = 'destination-in';
        g.fill(outline(shown.cards, dpr));
        g.globalCompositeOperation = 'source-over';
      }
      g.drawImage(source, 0, 0);
    });
  }

  // Where the two hands belong with this many cards, so that both are always in view. A big fan is held
  // between them. A small one stays in the left while the right waits beside it. The last card of all
  // goes over to the right, and then the left does the waiting. A waiting hand rests: its first finger
  // and thumb fold in.
  const place = (x, y, turn, rest = 0) => ({ x, y, turn, rest });
  // Both hands hold the fan alike, one each side of the point the cards turn about, which is at (gx, .22 up):
  // thumbs across the front and fingers all but meeting behind. The last card goes to the right hand,
  // with the pad of its thumb right on that point.
  const target = n => ({
    left: n > 1 ? place(-.49, 0, 0) : place(-1.45, -.18, -.06, 1),
    right: n > 1 ? place(.49, 0, 0) : place(-.13, 0, 0),
    curl: 1 - (n - 1) / 12,
  });
  // Part way from one to the other.
  const between = (a, b, u) => (typeof b === 'number' ? mix(a, b, u) : Object.fromEntries(Object.keys(b).map(k => [k, between(a[k], b[k], u)])));

  // what: { who, n, W, H, w, gx, gy } - whose hands, cards held, the size of the box they are in,
  // a card's width, and where the grip is in it. Gives back the two layers, or null without 3D.
  function show(what) {
    if (!setUp() || paint.r.gl.isContextLost() || !what.W) return null;
    const key = [what.who, what.n, what.W, what.H, what.w, what.gx, what.gy, what.cards?.y, what.cards?.inside, window.devicePixelRatio].join();
    if (shown && shown.key === key) return layers;
    const counted = shown && shown.n !== what.n && shown.who === what.who;
    const from = state, to = target(what.n);
    shown = { ...what, key };
    cancelAnimationFrame(frame);
    if (!counted || !from || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      state = to;
      render(state, 0);
      return layers;
    }
    let begun = 0;
    const step = now => {
      begun = begun || now;
      const t = Math.min(1, (now - begun) / 750), move = Math.min(1, t / .65);
      state = between(from, to, move * move * (3 - 2 * move));
      render(state, t < 1 ? t : 0);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    step(performance.now());
    return layers;
  }
  // Sculpted quietly while you are still on the menu, so the first deal does not have to wait.
  const idle = window.requestIdleCallback || (f => setTimeout(f, 200));
  setTimeout(() => idle(() => { if (setUp()) hand(); }), 900);

  // Forgets the hand just played, so the next deal starts afresh.
  function clear() { cancelAnimationFrame(frame); shown = state = null; }
  return { show, clear };
})();
