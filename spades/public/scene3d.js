'use strict';
// One small WebGL renderer draws both the clubhouse scene and the avatar pictures.
function renderer(canvas) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
  if (!gl) return null;
  // Q is where a surface pattern is read from. It comes from q, the same point of the cloth before it
  // moved (less slip, for a shape carried along), so camouflage stays on a sleeve as the arm moves.
  const VS = `attribute vec3 p,n,q; attribute vec2 t; uniform mat4 vp,world,m; uniform mat3 r; uniform vec3 slip; uniform vec2 glance;
    varying vec3 N,P,Q,R; varying vec2 T;
    void main(){ R=mat3(world[0].xyz,world[1].xyz,world[2].xyz)*(r*p); // outward from the middle of the shape
      Q=(m*vec4(q,1.)).xyz-slip; vec4 w=world*m*vec4(p,1.); P=w.xyz; T=t+glance; N=mat3(world[0].xyz,world[1].xyz,world[2].xyz)*(r*n); gl_Position=vp*w; }`;
  // Lets the light catch wrinkles in cloth. Without it the cloth is simply smooth.
  const creases = !!gl.getExtension('OES_standard_derivatives');
  const FS = `${creases ? '#extension GL_OES_standard_derivatives : enable\n#define CREASES\n' : ''}#ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec3 color,eye; uniform float shine,textured,unlit,pattern,soft,mood; uniform sampler2D map;
    uniform vec3 lampAt[8], lampCol[8];
    varying vec3 N,P,Q,R; varying vec2 T;
    float hash(vec3 p){ return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453); }
    float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z); }
    void main(){ vec4 base=vec4(color,1.); float cover=1.; if(textured>.5){ base=texture2D(map,T); if(soft>.5) cover=base.a; else if(base.a<.5) discard; }
      float woven=step(.5,pattern)*step(pattern,2.5)+step(4.5,pattern); // any of the uniform cloths
      if(pattern>4.5){ // operational camouflage: soft, broken patches running sideways, no squares
        float bend=noise(Q*9.)-.5;
        vec3 q=Q+vec3(.09,-.06,.08)*bend;
        base.rgb*=mix(vec3(1.),vec3(.8,.87,.72),smoothstep(.5,.57,noise(q*vec3(7.,12.,7.))));
        base.rgb*=mix(vec3(1.),vec3(1.18,1.16,1.12),smoothstep(.57,.64,noise(q*vec3(8.,13.,8.)+4.)));
        base.rgb*=mix(vec3(1.),vec3(.78,.68,.58),smoothstep(.64,.69,noise(q*vec3(11.,17.,11.)+9.)));
        base.rgb*=mix(vec3(1.),vec3(.6,.53,.45),smoothstep(.73,.77,noise(q*vec3(21.,36.,21.)+2.)));
        base.rgb*=mix(vec3(1.),vec3(1.28,1.27,1.22),smoothstep(.76,.8,noise(q*vec3(27.,44.,27.)+13.)));
        base.rgb*=.93+.14*noise(Q*70.); }
      else if(pattern>3.5) base.rgb*=.95+.1*noise(Q*38.); // skin mottling
      else if(pattern>2.5){ // hair; its N runs along the strand, and its light is worked out further down
        if(pattern<3.1){ // the close mat under the strands, melting away where the hair gets short
          cover=smoothstep(.4,.95,T.y);
          base.rgb*=.84+.22*noise(vec3(T.x*230.,Q.y*8.,Q.z*5.)); }
        else if(pattern>3.3){ // tight coils
          cover=smoothstep(.4,.98,T.y);
          base.rgb*=.66+.68*noise(Q*88.); }
        else base.rgb*=(.6+.8*T.x)*mix(.7,1.12,T.y); // each strand its own shade, darker at the root
        base.rgb=max(base.rgb,vec3(.09,.068,.055)); }
      else if(pattern>1.5){ // digital camouflage in four tones
        vec3 q=(floor(Q*46.)+.5)/46.;
        float a=noise(q*7.5), b=noise(q*9.+5.), c=noise(q*16.+11.);
        if(a>.56) base.rgb*=.6;
        if(b>.6) base.rgb=mix(base.rgb,vec3(.66,.6,.42),.55);
        if(c>.68) base.rgb=mix(base.rgb,vec3(.3,.2,.12),.5);
        base.rgb*=.94+.12*noise(Q*60.); }
      else if(pattern>.5) base.rgb*=.91+.18*noise(Q*62.); // woven cloth
      vec3 n=normalize(N), key=normalize(vec3(-.4,.8,.55));
      if(woven>.5){
        // Creases run across the cloth and slant in from the sides, deepest toward the waist and elbows.
        float slant=Q.y*15.+abs(Q.x)*7.;
        float fold=noise(vec3(Q.x*4.5,slant,Q.z*4.5)), pucker=noise(Q*13.+5.);
        float much=.45+.75*smoothstep(-.3,-.95,Q.y);
        float h=(fold+.3*pucker)*much;
        base.rgb*=.87+.26*fold; // the valleys hold a little shade
      #ifdef CREASES
        vec3 px=dFdx(P), py=dFdy(P);
        vec3 r1=cross(py,n), r2=cross(n,px);
        float det=dot(px,r1);
        vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
        n=normalize(abs(det)*n-.027*g);
      #endif
      }
      float d=max(dot(n,key),0.), fill=max(dot(n,normalize(vec3(.8,.2,.3))),0.);
      float rim=pow(1.-abs(dot(n,eye)),3.)*(1.-unlit), spec=pow(max(dot(reflect(-key,n),eye),0.),24.)*shine;
      vec3 lit=base.rgb*(.36+.66*d+.18*fill)+rim*vec3(.14,.1,.05)+spec;
      if(pattern>3.5&&pattern<4.5){ // soft light that wraps and warms the shadow side
        float wrap=clamp((dot(n,key)+.35)/1.35,0.,1.);
        lit=base.rgb*(.36+.62*wrap+.14*fill)+vec3(.07,.018,.008)*(1.-wrap)+rim*vec3(.07,.045,.035)+spec*.6; }
      if(pattern>2.5&&pattern<3.5){ // two bands of shine run across the strands
        vec3 along=normalize(N), outer=normalize(R), h=normalize(key+eye);
        float wrap=clamp((dot(outer,key)+.5)/1.5,0.,1.), shift=.3*(noise(Q*vec3(95.,16.,95.))-.5);
        float a=dot(normalize(along+outer*(shift+.12)),h), b=dot(normalize(along+outer*(shift-.18)),h);
        float glint=pow(max(0.,1.-a*a),48.), sheen=pow(max(0.,1.-b*b),12.);
        lit=base.rgb*(.4+.66*wrap+.15*fill)+wrap*(glint*(.085+.22*base.rgb)+sheen*(.44*base.rgb+.012))+rim*vec3(.06,.045,.03); }
      float dim=1.-.55*smoothstep(3.6,10.,length(P.xz));
      if(soft<.5){ if(cover<.5) discard; cover=1.; } else if(cover<.02) discard;
      vec3 shown=mix(lit,base.rgb,unlit);
      if(mood>1.5) dim=1.; // out of doors, in daylight
      else if(mood>.5){ // the room: pools of lamp light, and shade gathering in the corners
        vec3 away=vec3(9.4-abs(P.x), min(P.y+3.55,6.35-P.y), min(P.z+7.6,9.6-P.z));
        float corner=max(min(away.x,away.y), min(max(away.x,away.y),away.z));
        vec3 glow=vec3(0.);
        for(int i=0;i<8;i++){ vec3 to=lampAt[i]-P; glow+=lampCol[i]/(1.+dot(to,to)*.2); }
        shown*=(vec3(.47,.45,.46)+glow)*mix(.42,1.,smoothstep(-.1,1.7,corner));
        dim=1.; }
      gl_FragColor=vec4(shown*dim, cover); }`;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return null; }
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const U = {};
  for (const k of ['vp', 'world', 'm', 'r', 'color', 'eye', 'shine', 'textured', 'unlit', 'pattern', 'slip', 'glance', 'soft', 'mood', 'lampAt', 'lampCol']) U[k] = gl.getUniformLocation(prog, k);
  const attr = ['p', 'n', 't', 'q'].map(k => gl.getAttribLocation(prog, k));

  // A grid surface: fn(u 0..1, v 0..1) gives [point, normal].
  function mesh(fn, nu = 18, nv = 12, into) {
    // Each point is worked out once and shared by the triangles round it, which keeps moving arms cheap.
    const row = nv + 1, grid = new Float32Array((nu + 1) * row * 8), data = new Float32Array(nu * nv * 48);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [p, n, uv] = fn(i / nu, j / nv), k = (i * row + j) * 8;
      grid[k] = p[0]; grid[k + 1] = p[1]; grid[k + 2] = p[2]; grid[k + 3] = n[0]; grid[k + 4] = n[1]; grid[k + 5] = n[2];
      grid[k + 6] = uv ? uv[0] : i / nu; grid[k + 7] = uv ? uv[1] : j / nv;
    }
    let at = 0;
    const vert = (i, j) => { for (let c = 0, k = (i * row + j) * 8; c < 8; c++) data[at++] = grid[k++]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      vert(i, j); vert(i + 1, j); vert(i, j + 1); vert(i + 1, j); vert(i + 1, j + 1); vert(i, j + 1);
    }
    const buf = into || gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, into ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    return { buf, count: nu * nv * 6 };
  }
  const TAU = Math.PI * 2;
  const dome = to => mesh((u, v) => {
    const a = u * TAU, b = to * v, p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)];
    return [p, p];
  }, 40, 28);
  const torus = minor => mesh((u, v) => {
    const c = Math.cos(u * TAU), s = Math.sin(u * TAU), cw = Math.cos(v * TAU), sw = Math.sin(v * TAU);
    return [[c * (1 + minor * cw), s * (1 + minor * cw), minor * sw], [c * cw, s * cw, sw]];
  }, 64, 16);
  // A unit cube, for crates, lockers and the like. A picture on it shows upright on every side.
  function cube() {
    const faces = [[[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
      [[-1, 0, 0], [0, 0, 1], [0, -1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]]];
    const data = faces.flatMap(([n, a, b]) => [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]].flatMap(([u, v]) => [...[0, 1, 2].map(i => n[i] / 2 + a[i] * (u - .5) + b[i] * (v - .5)), ...n, u, v]));
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return { buf, count: 36 };
  }
  const shapes = {
    box: cube(), ball: dome(Math.PI), cap: dome(Math.PI / 2), ring: torus(.12), rim: torus(.07),
    tube: mesh((u, v) => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU); return [[c, v - .5, s], [c, 0, s]]; }, 72, 1),
    disc: mesh((u, v) => [[Math.cos(u * TAU) * v, 0, Math.sin(u * TAU) * v], [0, 1, 0]], 72, 1),
    plane: mesh((u, v) => [[u - .5, 0, v - .5], [0, 1, 0]], 1, 1),
    // few-sided shapes for the many small things about a room
    blob: mesh((u, v) => { const a = u * TAU, b = v * Math.PI, p = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; return [p, p]; }, 14, 9),
    cone: mesh((u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a); return [[c * v, .5 - v, s * v], [c * .7, .7, s * .7]]; }, 16, 1),
  };
  // mood: 0 for people and the table, 1 for the room round them, 2 for what is out of doors.
  const mood = m => gl.uniform1f(U.mood, m);
  function lamps(list) { // up to eight of [where, colour]
    const at = new Float32Array(24), col = new Float32Array(24);
    list.slice(0, 8).forEach(([p, c], i) => { at.set(p, i * 3); col.set(c, i * 3); });
    gl.uniform3fv(U.lampAt, at); gl.uniform3fv(U.lampCol, col);
  }

  // A smooth body part from cross-sections [y, half-width, half-depth, forward offset].
  function loft(rows, nu = 30, per = 5) {
    const at = t => {
      const f = Math.max(0, Math.min(rows.length - 1.000001, t * (rows.length - 1))), i = Math.floor(f), u = f - i;
      return [0, 1, 2, 3].map(k => {
        const g = j => rows[Math.max(0, Math.min(rows.length - 1, j))][k];
        const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
        return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
      });
    };
    const point = (u, v) => { const [y, x, z, o] = at(v), a = u * TAU; return [Math.cos(a) * Math.max(x, 0), y, Math.sin(a) * Math.max(z, 0) + o]; };
    return mesh((u, v) => {
      const du = sub(point(u + .002, v), point(u - .002, v)), dv = sub(point(u, Math.min(1, v + .002)), point(u, Math.max(0, v - .002)));
      const n = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]];
      const len = Math.hypot(...n);
      return [point(u, v), len > 1e-9 ? n.map(x => x / len) : [0, v > .5 ? 1 : -1, 0]];
    }, nu, (rows.length - 1) * per);
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; // points are written out: hair asks for millions
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const axis = f => cross(f.a, f.b); // the way a limb runs through one of its rings
  const unit = a => { const x = a[0], y = a[1], z = a[2], l = Math.sqrt(x * x + y * y + z * z) || 1; return [x / l, y / l, z / l]; };
  // Head: chin, jaw, cheekbones, brow and crown.
  // Equal thirds from hairline to brow, nose and chin, with the eyes about halfway down the head.
  const HEAD = [[-.53, 0, 0, .12], [-.505, .165, .14, .175], [-.43, .285, .27, .115], [-.3, .375, .385, .055], [-.11, .43, .46, .02],
    [.08, .47, .49, 0], [.26, .48, .5, -.01], [.42, .44, .462, -.02], [.53, .335, .362, -.03], [.603, .205, .222, -.03], [.635, 0, 0, -.03]];
  // Each character's own build: jaw width, nose size, lip fullness, brow weight.
  const BUILDS = [[1.02, 1, 1, 1], [.97, .95, 1.05, .85], [1.07, 1.08, 1.2, 1], [.88, .82, .98, .45], [.91, .92, 1.12, .5], [1, 1.02, .9, 1],
    [1.03, 1.12, .8, 1.1], [1.1, 1.1, .9, 1.25], [.87, .8, .94, .4], [1.11, 1.12, 1.15, 1.2], [.9, .88, .88, .5], [1.04, 1.05, 1, 1.05]];
  BUILDS[12] = BUILDS[9]; // SPC Olson has Gunny's face and figure
  let build = BUILDS[0];
  // What sets one face apart from the next, in the order of PEOPLE.
  // iris: colour. open: how wide the lids are held. tilt: lift of the outer corners. hood: a fold over the lid.
  // brow: [weight, arch, slant, height]. nose: [width, extra length, hump]. mouth: [width, lift of the corners].
  // chin: broader or finer. angle: squareness of the jaw. taper: a slimmer lower face. cleft: a dent in the chin.
  const face = (iris, open, tilt, hood, brow, nose, mouth, chin, angle, taper = 0, cleft = 0, soft = false) =>
    ({ iris, open, tilt, hood, brow, nose, mouth, chin, angle, taper, cleft, soft });
  const FACES = [
    face([104, 66, 36], .9, .007, 0, [1.15, .022, 0, 0], [1, 0, 0], [1, .008], .14, .012),                    // Soldier
    face([84, 134, 178], .96, .008, 0, [.95, .03, .002, .004], [.9, -.006, -.006], [.96, .018], .02, -.005),        // Sailor
    face([66, 38, 20], .85, .008, 0, [1.3, .014, .006, -.008], [1.1, .004, 0], [1.07, 0], .18, .02, 0, 1),   // Marine
    face([98, 136, 88], 1, .013, 0, [.75, .036, .006, .012], [.85, -.008, -.007], [.9, .013], -.2, -.02, .08, 0, true),    // Airman
    face([74, 42, 22], .98, .012, 0, [.85, .032, .004, .008], [.98, -.004, -.004], [1, .012], -.13, -.01, .06, 0, true),    // Guardsman
    face([134, 100, 46], .92, .006, 0, [1, .018, -.002, 0], [.93, .012, .01], [.95, .008], .04, 0),           // Pilot
    face([112, 140, 158], .8, .002, 1, [1.25, .022, -.008, 0], [1.06, .01, .015], [1, .01], .08, 0),          // Old Salt
    face([90, 54, 30], .8, .004, 1, [1.1, .012, -.004, -.004], [1.1, .006, .004], [1.1, .003], .1, .012),       // Top
    face([78, 136, 128], 1, .011, 0, [.72, .034, .004, .012], [.86, -.008, -.008], [.93, .016], -.18, -.02, .075, 0, true), // Doc
    face([56, 32, 18], .85, .008, 0, [1.35, .016, .004, -.006], [1.14, 0, 0], [1.1, 0], .15, .018),            // Gunny
    face([122, 134, 140], .88, .007, .6, [.75, .028, 0, .008], [.9, 0, .006], [.95, .011], -.12, -.01, .05, 0, true),   // Skipper
    face([132, 82, 34], .9, .007, 0, [1.18, .022, .002, -.002], [1.02, .004, .011], [1.02, .012], .1, .006, 0, .6),     // Chief
  ];
  FACES[12] = FACES[9];
  let look = FACES[0];
  // Torso, as [height, half width, half depth, forward offset]: waist, chest, and shoulders sloping into the neck.
  const TORSO = [[-1.68, .5, .34, 0], [-1.4, .54, .33, 0], [-1.05, .57, .34, 0], [-.7, .68, .405, .02], [-.42, .77, .41, -.005],
    [-.24, .75, .37, -.035], [-.1, .52, .305, -.05], [0, .33, .26, -.042], [.055, .22, .225, -.035], [.08, 0, 0, -.035]];
  shapes.torso = loft(TORSO, 56, 7);
  // How thick each neck is: slimmer on the women, and following the width of the jaw.
  const neckGirth = i => ([3, 4, 8, 10].includes(i) ? .93 : 1.1) * (.5 + .5 * (BUILDS[i] || BUILDS[0])[0]);
  // Hair and beards are thin shells that follow the head, between a low and a high edge.
  function rowAt(t) {
    const f = Math.max(0, Math.min(HEAD.length - 1.000001, t * (HEAD.length - 1))), i = Math.floor(f), u = f - i;
    const row = [0, 1, 2, 3].map(k => {
      const g = j => HEAD[Math.max(0, Math.min(HEAD.length - 1, j))][k];
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    });
    row[1] *= 1 + (build[0] - 1) * .65 * Math.max(0, Math.min(1, (.05 - row[0]) / .3)); // jaw
    const y = row[0];
    row[1] *= (1 + look.chin * Math.exp(-(((y + .47) / .085) ** 2)) + look.angle * Math.exp(-(((y + .32) / .095) ** 2)))
      * (1 - look.taper * Math.max(0, Math.min(1, (-.08 - y) / .36)));
    return row;
  }
  function vOf(y) { // where a height sits along the head, 0 chin to 1 crown
    let lo = 0, hi = 1;
    for (let n = 0; n < 22; n++) { const m = (lo + hi) / 2; if (rowAt(m)[0] < y) lo = m; else hi = m; }
    return lo;
  }
  const EYE_X = .2; // from the middle of the face to the middle of each eye, before the head is narrowed
  const bump = (x, y, cx, cy, wx, wy) => Math.exp(-(((x - cx) / wx) ** 2) - ((y - cy) / wy) ** 2);
  // How high the line between the lips runs at x: level in the middle, turning up or down at the corners.
  const mouthAt = x => -.283 + look.mouth[1] * Math.min(1.3, (x / (.162 * look.mouth[0])) ** 2);
  // The nose is laid on as one shape, from between the eyes to the upper lip:
  // [height on the face, how far it stands out down the middle, half width].
  const NOSE = [[-.2, 0, .05], [-.178, .014, .05], [-.16, .066, .054], [-.14, .11, .058], [-.118, .128, .055], [-.09, .112, .048],
    [-.04, .078, .04], [.03, .04, .035], [.09, .012, .036], [.14, 0, .04]];
  function noseLine(y) {
    const at = q => {
      let k = 1;
      while (k < NOSE.length - 1 && NOSE[k][0] < q) k++;
      const a = NOSE[k - 1], b = NOSE[k], t = Math.max(0, Math.min(1, (q - a[0]) / (b[0] - a[0])));
      return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    };
    let out = 0, half = 0; // averaged over a little height, so no corner of the table shows
    for (let k = -2; k <= 2; k++) { const [h, w] = at(y + k * .007); out += h / 5; half += w / 5; }
    return [out, half];
  }
  // A longer nose reaches further down; the root of it stays between the eyes.
  const noseY = y => y + look.nose[1] * Math.max(0, Math.min(1, (.09 - y) / .2));
  function noseAt(x, y) {
    if (y < -.24 || y > .16 || Math.abs(x) > .2) return 0;
    const m = Math.abs(x), [wide, , hump] = look.nose, nw = wide * 1.07, q = noseY(y), [out, half] = noseLine(q);
    const ridge = out * Math.exp(-((m / (half * nw)) ** 2.3));
    const wings = .05 * bump(m, q, .068 * nw, -.147, .027 * nw, .021);
    return (.4 + .6 * build[1]) * (ridge + wings + hump * bump(x, q, 0, -.015, .04, .045)) - .012 * bump(m, q, .112 * nw, -.132, .02, .032);
  }
  // The tip hangs a little over its own base, so the nostrils face down and not out.
  const droop = (x, y) => .017 * bump(x, noseY(y), 0, -.13, .075 * look.nose[0], .03);
  function relief(x, y) {
    const m = Math.abs(x), [jaw, , lips, brow] = build, mw = look.mouth[0], line = y - mouthAt(x);
    return .032 * brow * bump(m, y, EYE_X - .013, .17, .17, .04) - .006 * bump(x, y, 0, .13, .04, .03)
      - .06 * bump(m, y, EYE_X + .003, .062, .128, .07)
      // the groove under the nose and the two ridges beside it
      - .008 * bump(x, y, 0, -.222, .015, .028) + .007 * bump(m, y, .029, -.222, .012, .028)
      + .022 * bump(m, y, .29, -.04, .12, .085) - .012 * bump(m, y, .25, -.24, .12, .1)
      // lips with a bow on top, a fuller lower one, the line between them and a dimple at each corner
      + lips * (look.soft ? .8 : 1) * (.026 * bump(m, line, .038 * mw, .025, .062 * mw, .019) + .032 * bump(x, line, 0, -.032, .09 * mw, .024))
      - .03 * bump(x, line, 0, 0, .14 * mw, .0095) - .018 * bump(m, line, .164 * mw, 0, .022, .019)
      // the dip under the lower lip, and the chin standing out below it
      - .018 * bump(x, y, 0, -.372, .11, .026) + (look.soft ? .036 : .046) * jaw * bump(x, y, 0, -.445, .14 * (1 + look.chin * .6), .075)
      - .014 * look.cleft * bump(x, y, 0, -.462, .016, .035);
  }
  function surface(a, row, puff = 0) {
    const [y, x, z, o] = row, w = Math.max(x, 0), c = Math.cos(a), f = Math.sin(a);
    const front = f > 0 ? Math.min(1, f * 2.2) : 0;
    const d = puff + (front ? relief(c * w, y) * front : 0);
    return [c * (w + d), front ? y - droop(c * w, y) * front : y, f * (Math.max(z, 0) + d) + o + (front ? noseAt(c * w, y) * front : 0)];
  }
  function headAt(y, a, puff) { return surface(a, rowAt(vOf(y)), puff); }
  // The point on the face at x across and y up, in head space.
  const facePoint = (x, y, lift = 0) => { const row = rowAt(vOf(y)); return surface(Math.acos(Math.max(-1, Math.min(1, x / row[1]))), row, lift); };
  const skull = (p, q) => surface(p * TAU, rowAt(q));
  function normalAt(u, v) {
    const du = sub(skull(u + .002, v), skull(u - .002, v)), dv = sub(skull(u, Math.min(1, v + .002)), skull(u, Math.max(0, v - .002)));
    const n = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]];
    const len = Math.hypot(...n);
    return len > 1e-9 ? n.map(x => x / len) : [0, v > .5 ? 1 : -1, 0];
  }
  const headMesh = () => mesh((u, v) => [skull(u, v), normalAt(u, v)], 192, 160);
  // low/high take f = how far to the front this angle is (1 face, -1 back of the head).
  // The shell thins to nothing at its open edges, so no lip of it stands off the skin.
  function shell(low, high, from = 0, to = TAU, puff = .03) {
    const whole = to - from >= TAU - .01;
    return mesh((u, v) => {
      const a = from + (to - from) * u, f = Math.sin(a), q0 = vOf(low(f, a)), top = high(f) >= .63, q = q0 + ((top ? 1 : vOf(high(f))) - q0) * v;
      let edge = Math.min(1, v / .22, top ? 1 : (1 - v) / .22);
      if (!whole) edge = Math.min(edge, u / .06, (1 - u) / .06);
      const n = normalAt(a / TAU, Math.min(q, .998)), t = .004 + (puff - .004) * Math.sqrt(Math.max(0, edge));
      return [skull(a / TAU, q).map((x, k) => x + n[k] * t), n];
    }, 128, 48);
  }
  const smooth = (a, b, f) => { const t = Math.max(0, Math.min(1, (f - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hairline = f => -.3 + .34 * smooth(-.6, .1, f) + .32 * smooth(.25, .8, f);
  // The scalp hairline for one character: higher at the temples, a sideburn before each ear, and never ruler straight.
  const fringeAt = x => .3 - .062 * smooth(-.36, .3, x);
  const hairAt = (i, f, a) => {
    const low = edgeAt(i, f, a);
    if (CUTS[i].comb !== 'bob' || f < .45) return low;
    return low + (fringeAt(Math.cos(a) * .44) - low) * smooth(.45, .8, f);
  };
  const edgeAt = (i, f, a) => {
    const soft = [3, 4, 8, 10].includes(i), side = Math.abs(Math.cos(a)), front = smooth(.3, .7, f);
    return hairline(f) + front * ((soft ? .015 : .055) * bump(side, 0, .6, 0, .16, 1) - .02 * bump(side, 0, 0, 0, .14, 1) - (soft ? .01 : 0))
      - (soft ? .03 : .13) * bump(f, 0, .2, 0, .14, 1) + front * (.006 * Math.sin(a * 41 + i) + .004 * Math.sin(a * 97 + i * 3));
  };
  // ---- hair ----
  // Regulation cuts, in the order of PEOPLE. comb: the way it lies; top: how long it is on top.
  // A clipper fade is bare-clipped up to zero, then grows to full length at full (heights on the
  // sides and back). Without them the hair is only tapered just above its edge.
  const CUTS = [
    { comb: 'forward', top: .09, zero: -.17, full: .17 }, // Soldier: low fade, textured crop
    { comb: 'part', top: .12 },                           // Sailor: tapered side part
    { comb: 'coil', top: .03, zero: .27, full: .46 },     // Marine: high and tight
    { comb: 'bun', soft: true },                          // Airman: low bun
    { comb: 'bun', soft: true },                          // Guardsman: low bun
    { comb: 'part', top: .12, zero: -.22, full: .06 },    // Pilot: side part, low taper
    { comb: 'forward', top: .08 },                        // Old Salt: short taper
    { comb: 'bald' },                                     // Top: shaved
    { comb: 'bob', soft: true },                          // Doc: bob above the collar
    { comb: 'bald' },                                     // Gunny: shaved
    { comb: 'bob', soft: true },                          // Skipper: bob above the collar
    { comb: 'part', top: .11, zero: -.02, full: .3 },     // Chief: mid fade, side part
  ];
  CUTS[12] = CUTS[9];
  const PART = -.17; // where a parting runs
  const BUN = [0, -.13, -.52], BUN_SIZE = [.215, .2, .19];
  const beardTop = f => -.345 + .38 * (1 - smooth(.35, .92, f));
  const beardSide = f => smooth(.02, .24, f); // fades out just in front of the ears
  // Where the hair starts at this angle, and the heights where it begins to grow and reaches full length.
  function fadeAt(i, a) {
    const f = Math.sin(a), low = hairAt(i, f, a), cut = CUTS[i];
    const back = 1 - (cut.zero === undefined ? smooth(.3, .75, f) : smooth(.66, .96, f));
    const from = low + back * Math.max(0, (cut.zero ?? low) - low);
    const full = low + (cut.soft ? .05 : .13);
    const to = Math.max(from + .06, low + .05 + back * Math.max(0, (cut.full ?? full) - low - .05));
    return { low, from: from - .01, to };
  }
  const thickness = (i, a, y) => { const { from, to } = fadeAt(i, a); return smooth(from, to, y); };
  const flatten = (d, n) => { const k = dot(d, n); return unit([d[0] - n[0] * k, d[1] - n[1] * k, d[2] - n[2] * k]); };
  const outwardAt = p => unit([p[0], (p[1] - .08) * .9, p[2]]);
  const between = (a, b, t) => a.map((x, j) => x + (b[j] - x) * t);
  // Which way the hair lies at a point of the scalp.
  function combed(comb, p, n) {
    if (comb === 'bun') return flatten(sub(BUN, p), n);
    const top = smooth(.22, .46, p[1]), side = p[0] > PART ? 1 : -1;
    const [upper, lower] = comb === 'part' ? [[side, -.1, .4], [0, -1, -.35]]
      : comb === 'back' ? [[p[0] * .4, -.15, -1], [0, -.6, -.8]]
      : comb === 'bob' ? [[side * .9, -.45, .2], [0, -1, .04]]
      : [[p[0] * .7, p[1] - .72, p[2] + .28], [0, -1, -.2]]; // forward, away from the crown
    return flatten(between(lower, upper, top), n);
  }
  // Strands are thin tapering ribbons. N holds the way each one runs; its shade and how far along
  // the point lies are kept where a picture's corner would be.
  function ribbon(out, pts, faces, wide, shade, rand) {
    const last = pts.length - 1, turn = (rand() - .5) * 1.3, fx = faces[0], fy = faces[1], fz = faces[2], edges = [];
    for (let k = 0; k <= last; k++) {
      const p = pts[k], to = pts[k < last ? k + 1 : last], from = pts[k > 0 ? k - 1 : 0];
      let rx = to[0] - from[0], ry = to[1] - from[1], rz = to[2] - from[2], l = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
      rx /= l; ry /= l; rz /= l;
      let x = ry * fz - rz * fy, y = rz * fx - rx * fz, z = rx * fy - ry * fx;
      l = Math.sqrt(x * x + y * y + z * z) || 1;
      x = x / l + fx * turn; y = y / l + fy * turn; z = z / l + fz * turn;
      l = Math.sqrt(x * x + y * y + z * z) || 1;
      const w = wide * (1 - .78 * k / last) / 2 / l;
      edges.push([p[0] - x * w, p[1] - y * w, p[2] - z * w, p[0] + x * w, p[1] + y * w, p[2] + z * w, rx, ry, rz]);
    }
    const put = (k, side) => { const e = edges[k]; out.push(e[side], e[side + 1], e[side + 2], e[6], e[7], e[8], shade, k / last); };
    for (let k = 0; k < last; k++) { put(k, 0); put(k, 3); put(k + 1, 0); put(k, 3); put(k + 1, 3); put(k + 1, 0); }
  }
  function uploaded(out) {
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return { buf, count: out.length / 8 };
  }
  // The head's cross-sections, read once into a table: growing hair asks for them constantly.
  function surveyed() {
    const rows = Array.from({ length: 401 }, (_, k) => rowAt(vOf(-.53 + 1.165 * k / 400)));
    const ring = y => rows[Math.round(Math.max(0, Math.min(1, (y + .53) / 1.165)) * 400)];
    const on = (a, y, lift) => {
      const p = surface(a, ring(y), lift);
      p[1] = y + lift * Math.max(0, y - .45) / .185; // near the crown, "out" is mostly up
      return p;
    };
    const angle = p => { const [, w, z, o] = ring(p[1]); return Math.atan2((p[2] - o) / Math.max(.03, z), p[0] / Math.max(.03, w)); };
    return { ring, on, angle };
  }
  // The fringe is grown on its own, swept from the parting and trimmed to one clean edge.
  function fringe(out, head, rand) {
    for (let n = 0; n < 650; n++) {
      const x = -.37 + .74 * rand(), edge = fringeAt(x), from = Math.min(.56, edge + .07 + .2 * rand());
      const [, w] = head.ring(from), a = Math.acos(Math.max(-1, Math.min(1, x / Math.max(.1, w))));
      const way = x > -.3 ? 1 : -1;
      const pts = follow(head, a, from, from - edge + .09, 6, t => .012 + .022 * Math.sin(t * Math.PI * .8),
        (p, nrm) => flatten([way * .62 + (rand() - .5) * .1, -.8, .1], nrm)).filter(p => p[1] > fringeAt(p[0]) - .012 - .012 * rand());
      if (pts.length > 1) ribbon(out, pts, outwardAt(pts[0]), .0095, rand(), rand);
    }
  }
  // A strand that follows the head from a root: steer says which way to go at each step.
  function follow(head, a, y, length, steps, lift, steer, over, ear = .12) {
    let p = head.on(a, y, lift(0));
    const pts = [p];
    for (let k = 1; k <= steps; k++) {
      const n = outwardAt(p), d = steer(p, n);
      const next = p.map((x, j) => x + d[j] * length / steps), h = Math.max(-.53, Math.min(.632, next[1]));
      p = head.on(head.angle(next), h, lift(k / steps));
      if (Math.abs(p[0]) > .4 && p[1] < .14 && p[2] < ear && p[2] > -.2) { // leave the ears clear
        if (!over || p[1] < .03) break;
        p = head.on(head.angle(p), .145, lift(k / steps));
      }
      pts.push(p);
    }
    return pts;
  }
  // Somewhere on the scalp, spread evenly: [angle, height].
  function scalp(head, rand, bottom = -.33) {
    for (;;) {
      const y = bottom + (.634 - bottom) * rand();
      if (rand() < head.ring(y)[1] / .49 + .08) return [rand() * TAU, y];
    }
  }
  function scalpHair(i, head, rand, hat) {
    const cut = CUTS[i], out = [], comb = cut.comb, bun = comb === 'bun', bob = comb === 'bob', coil = comb === 'coil';
    const count = coil ? 2200 : bun ? 3400 : bob ? 2600 : 4200;
    for (let n = 0, tries = 0; n < count && tries < count * 8; tries++) {
      const [a, y] = scalp(head, rand), thick = thickness(i, a, y), front = Math.sin(a);
      if (rand() > smooth(.3, .85, thick) || (hat && y > .44)) continue;
      // one narrow parting, where there is a parting
      if (comb === 'part' && y > .32 && front > -.2 && Math.abs(head.on(a, y, 0)[0] - PART) < .012) continue;
      n++;
      const tucked = hat && front > .5 && !bob ? .45 : 1; // no fringe under a cap
      const length = (bun ? .15 : bob ? .2 : cut.top * (.55 + .45 * smooth(.2, .45, y))) * (.75 + .5 * rand()) * (.3 + .7 * thick) * tucked;
      const rise = (coil ? .016 : bun ? .012 : bob ? .026 : comb === 'forward' ? .022 : .032) * smooth(.12, .5, y) * thick * (hat ? .5 : 1) * (.45 + .7 * rand());
      const lift = t => .006 + .004 * thick + rise * Math.sin(t * (bun || bob ? Math.PI : 2.1));
      const loose = coil ? 3 : .22, stray = [(rand() - .5) * loose, (rand() - .5) * loose, (rand() - .5) * loose];
      const pts = follow(head, a, y, length, coil ? 2 : bun || bob ? 5 : 3, lift,
        (p, nrm) => flatten((coil ? stray : combed(comb, p, nrm).map((x, j) => x + stray[j])), nrm), bun);
      // finer where the clippers went, so a fade melts into the skin
      const kept = bob ? pts.filter(p => !(p[2] > .2 && Math.abs(p[0]) < .37 && p[1] < fringeAt(p[0]) - .018)) : pts;
      if (kept.length > 1) ribbon(out, kept, outwardAt(kept[0]), (coil ? .011 : .0095) * (.45 + .55 * thick * thick), rand(), rand);
    }
    if (bob) fringe(out, head, rand);
    // fine hairs along the edge, so that no hairline is a ruled line; clipped sides have none
    for (let n = 0; n < (coil || comb === 'bald' ? 0 : 220); n++) {
      const a = rand() * TAU, f = Math.sin(a), y = hairAt(i, f, a) + rand() * .03;
      if (hat || (!cut.soft && f < .6)) continue;
      const pts = follow(head, a, y, .025 + rand() * .03, 3, t => .007 + .006 * t * rand(),
        (p, nrm) => flatten(combed(comb, p, nrm).map(x => x + (rand() - .5) * .4), nrm));
      if (pts.length > 1) ribbon(out, pts, outwardAt(pts[0]), .0038, rand(), rand);
    }
    return uploaded(out);
  }
  // The mat under the strands. Its second pattern number says how thick the hair is at each point.
  const mat = (i, head) => mesh((u, v) => {
    const a = u * TAU, low = hairAt(i, Math.sin(a), a) - .015, y = low + (.634 - low) * v;
    const thick = thickness(i, a, y), p = head.on(a, y, .002 + .016 * smooth(.1, .45, y) * thick);
    if (v > .995) return [[0, .66, -.03], [0, 0, 1], [u, 1]];
    return [p, combed(CUTS[i].comb, p, outwardAt(p)), [u, thick]];
  }, 128, 56);

  // A bob: the hanging part, full over the ears and turning in under at the ends.
  const DROP = [[.56, .34, .35], [.46, .462, .462], [.3, .545, .535], [.08, .575, .545], [-.16, .565, .52], [-.33, .52, .47], [-.42, .43, .39]];
  function hang(u, v, out = 1) {
    const a = Math.PI - .24 + (Math.PI + .48) * u, f = Math.min(1.04, v) * (DROP.length - 1), i = Math.min(DROP.length - 2, Math.floor(f)), t = f - i;
    const [y, w, z] = [0, 1, 2].map(k => { // a smooth curve through the rows
      const [p, q, r2, q2] = [i - 1, i, i + 1, i + 2].map(j => DROP[Math.max(0, Math.min(DROP.length - 1, j))][k]);
      return .5 * (2 * q + (r2 - p) * t + (2 * p - 5 * q + 4 * r2 - q2) * t * t + (3 * q - p - 3 * r2 + q2) * t * t * t);
    });
    const end = Math.min(1, u / .22, (1 - u) / .22), pull = (.9 + .1 * Math.sqrt(Math.max(0, end))) * out;
    return [Math.cos(a) * w * pull, y + (1 - end) ** 2 * .1 * v * v, Math.sin(a) * z * pull - .03];
  }
  const curtain = () => mesh((u, v) => {
    const p = hang(u, v, .975);
    return [p, unit(sub(hang(u, Math.min(1, v + .02), .975), hang(u, Math.max(0, v - .02), .975))), [u, 1 - smooth(.76, 1, v)]];
  }, 112, 40);
  function locks(rand) {
    const out = [];
    for (let n = 0; n < 2400; n++) {
      const u = rand(), from = rand() < .7 ? 0 : rand() * .5, to = .8 + rand() * .25, sway = (rand() - .5) * .07, deep = .99 + rand() * .042;
      const pts = Array.from({ length: 9 }, (_, k) => {
        const t = k / 8, v = from + (to - from) * t;
        return hang(Math.max(0, Math.min(1, u + sway * Math.sin(t * 3.4))), v, deep);
      });
      ribbon(out, pts, unit([pts[3][0], 0, pts[3][2]]), .0088, rand(), rand);
    }
    return uploaded(out);
  }
  // A bun is a rope of hair wound round on itself.
  const wound = (x, y) => unit([-y, x, .12]);
  const knot = () => mesh((u, v) => {
    const a = u * TAU, b = v * Math.PI, d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)];
    return [d.map((x, j) => BUN[j] + x * BUN_SIZE[j] * .96), wound(d[0], d[1]), [u, 1]];
  }, 48, 32);
  function coiled(rand) {
    const out = [];
    for (let n = 0; n < 1100; n++) {
      const z = 1 - 1.7 * rand(), turn = rand() * TAU, sweep = .5 + rand() * .6, drift = (rand() - .5) * .25, puff = .97 + rand() * .07;
      const pts = Array.from({ length: 6 }, (_, k) => {
        const a = turn + sweep * k / 5, h = Math.max(-1, Math.min(1, z + drift * k / 5)), s = Math.sqrt(1 - h * h);
        return [s * Math.cos(a), s * Math.sin(a), h].map((x, j) => BUN[j] + x * BUN_SIZE[j] * puff);
      });
      ribbon(out, pts, unit(sub(pts[2], BUN)), .0095, rand(), rand);
    }
    return uploaded(out);
  }
  // Beard: the mat that gives it its shape, then the hairs that stand out of it.
  const beardMat = head => mesh((u, v) => {
    const a = -.15 + (Math.PI + .3) * u, f = Math.sin(a), y = -.54 + (beardTop(f) + .54) * v;
    const edge = Math.min((1 - v) / .2, 1) * beardSide(f), p = head.on(a, y, .004 + .03 * Math.sqrt(Math.max(0, edge)));
    return [p, flatten([p[0] * .3, -1, .2], outwardAt(p)), [u, Math.max(0, Math.min(1, edge * 1.15))]];
  }, 112, 36);
  function whiskers(head, rand, coil) {
    const out = [];
    for (let n = 0; n < (coil ? 3600 : 2600);) {
      const a = -.1 + (Math.PI + .2) * rand(), y = -.54 + (beardTop(Math.sin(a)) + .55) * rand();
      const root = head.on(a, y, .02);
      const inside = smooth(-.01, .05, beardTop(Math.sin(a)) - y) * beardSide(Math.sin(a));
      if (rand() > inside || (Math.abs(root[0]) < .17 && y > -.36 && root[2] > 0)) continue;
      n++;
      const stray = [(rand() - .5) * .9, (rand() - .5) * .5, (rand() - .5) * .9];
      const full = Math.min(1, (beardTop(Math.sin(a)) - y) / .09 + .2);
      const wild = () => (rand() - .5) * (coil ? 4 : 1.1);
      const pts = follow(head, a, y, coil ? .02 + .016 * rand() : .024 + .028 * rand() * full, coil ? 2 : 4, t => (coil ? .017 : .022) + (coil ? .008 : .014) * t * full * rand(),
        (p, nrm) => flatten([p[0] * .5 + stray[0] + wild(), -1 + stray[1] + wild(), .2 + stray[2] + wild()], nrm), false, .05);
      if (pts.length > 1) ribbon(out, pts, outwardAt(root), coil ? .007 : .0065, rand(), rand);
    }
    return uploaded(out);
  }
  // The line of an eyebrow, t running from beside the nose out to the temple.
  const browAt = t => { const [, arch, slant, high] = look.brow; return .163 + high + arch * Math.sin(t * 2.6) + slant * (t * 2 - 1) - t * .012; };
  // Eyebrows, and a mustache for those who have one, grown hair by hair on the face.
  function facialHair(i, rand) {
    const brows = [], lip = [], worn = PEOPLE[i][5];
    const at = (x, y, lift) => facePoint(x, y, lift);
    const weight = look.brow[0];
    for (const k of [-1, 1]) for (let n = 0; n < Math.round(150 * weight); n++) {
      const t = rand(), x = .08 + t * .24, y = browAt(t) + (rand() - .5) * .027 * weight * (1.15 - t);
      const up = t < .2 ? .022 : .006 - t * .016 + look.brow[1] * Math.cos(t * 2.4) * .3;
      const pts = [at(k * x, y, .004), at(k * (x + .017), y + up * .7, .011), at(k * (x + .033), y + up, .009)];
      ribbon(brows, pts, outwardAt(pts[0]), .0042 + .0016 * weight, rand(), rand);
    }
    if (worn) for (let n = 0; n < 420; n++) {
      // trimmed: no wider than the mouth and a little, never down past its corners or over the lip
      const t = rand() * 2 - 1, x = t * .128, y = -.198 - Math.abs(t) * .032 - rand() * .018, side = t < 0 ? -1 : 1;
      const long = .018 + .02 * rand(), drop = .01 + .008 * Math.abs(t) + .008 * rand();
      const pts = [at(x, y + .008, .008), at(x + side * long * .55, y - drop * .45, .028 + .01 * rand()), at(x + side * long, y - drop, .02)];
      ribbon(lip, pts, [0, 0, 1], .007, rand(), rand);
    }
    return [uploaded(brows), worn ? uploaded(lip) : null];
  }
  // Head, hair and beard are built to each character's face the first time it is drawn.
  const heads = new Map();
  function headFor(i) {
    build = BUILDS[i] || BUILDS[0];
    look = FACES[i] || FACES[0];
    if (!heads.has(i)) {
      const [, , hair, style, gear, face] = PEOPLE[i] || PEOPLE[0];
      let seed = i * 191 + 29;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const head = surveyed(), cut = CUTS[i], hat = !['', 'headset'].includes(gear), locked = [];
      const add = (shape, colour, pattern, soft) => shape && locked.push([shape, colour, pattern, soft]);
      if (style !== 'bald') {
        const under = tint(hair, cut.comb === 'coil' ? .9 : .82), kind = cut.comb === 'coil' ? 3.4 : 3;
        add(mat(i, head), under, kind, true);
        add(scalpHair(i, head, rand, hat), hair, 3.2);
      }
      if (cut.comb === 'bob') { add(curtain(), tint(hair, .82), 3); add(locks(rand), hair, 3.2); }
      if (cut.comb === 'bun') { add(knot(), tint(hair, .82), 3); add(coiled(rand), hair, 3.2); }
      const coil = i === 9 || i === 12;
      if (face === 'beard') { add(beardMat(head), tint(hair, .85), coil ? 3.4 : 3, true); add(whiskers(head, rand, coil), rgb(hair)[0] < .3 ? tint(hair, 1.7) : hair, 3.2); }
      const [brows, mustache] = facialHair(i, rand);
      add(brows, style === 'bald' && !face ? '#3a2a1e' : tint(hair, .85), 3.2);
      add(mustache, hair, 3.2);
      heads.set(i, { head: headMesh(), locked });
    }
    return heads.get(i);
  }

  const tapers = new Map();
  const taper = k => {
    const key = k.toFixed(2);
    if (!tapers.has(key)) tapers.set(key, loft([[-.5, 1, 1, 0], [-.17, (2 + k) / 3 * 1.05, (2 + k) / 3 * 1.05, 0], [.17, (1 + 2 * k) / 3, (1 + 2 * k) / 3, 0], [.5, k, k, 0]], 32, 4));
    return tapers.get(key);
  };

  const rgb = h => { if (h.length === 4) h = '#' + [...h.slice(1)].map(c => c + c).join(''); return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); };
  const mul3 = (a, b) => [0, 1, 2].flatMap(c => [0, 1, 2].map(r => a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]));

  let fabric = 0; // surface pattern for whatever is drawn next
  const weave = u => u.camo === 'ocp' ? 5 : u.camo ? 2 : 1;
  let grow = null; // shrinks everything drawn about a point, used for heads

  // Draws a shape scaled by s, rotated (z, then x, then y), moved to t.
  function draw(shape, color, t, s = [1, 1, 1], rx = 0, rz = 0, shine = .08, opt = {}) {
    const cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz), cy = Math.cos(opt.ry || 0), sy = Math.sin(opt.ry || 0);
    const R = mul3([cy, 0, -sy, 0, 1, 0, sy, 0, cy], [cz, sz, 0, -sz * cx, cz * cx, sx, sz * sx, -cz * sx, cx]);
    if (grow) { t = t.map((v, i) => grow.at[i] + (v - grow.at[i]) * grow.k[i] + (i === 1 ? grow.dy : i === 2 ? grow.dz || 0 : 0)); s = s.map((v, i) => v * grow.k[i]); }
    const M = [0, 1, 2].flatMap(c => [R[c * 3] * s[c], R[c * 3 + 1] * s[c], R[c * 3 + 2] * s[c], 0]);
    gl.uniformMatrix4fv(U.m, false, [...M, ...t, 1]);
    gl.uniformMatrix3fv(U.r, false, R.map((x, i) => x / s[Math.floor(i / 3)]));
    gl.uniform3fv(U.color, rgb(color));
    gl.uniform1f(U.shine, shine);
    gl.uniform1f(U.textured, opt.tex ? 1 : 0);
    gl.uniform1f(U.unlit, opt.unlit || 0);
    gl.uniform1f(U.pattern, opt.pattern ?? fabric);
    gl.uniform3fv(U.slip, opt.slip || [0, 0, 0]);
    gl.uniform2fv(U.glance, opt.glance || [0, 0]); // slides a picture over its shape: eyes turning
    if (opt.tex) gl.bindTexture(gl.TEXTURE_2D, opt.tex);
    const sh = shape.buf ? shape : shapes[shape];
    gl.bindBuffer(gl.ARRAY_BUFFER, sh.buf);
    [[3, 0], [3, 12], [2, 24]].forEach(([size, off], i) => {
      gl.enableVertexAttribArray(attr[i]);
      gl.vertexAttribPointer(attr[i], size, gl.FLOAT, false, 32, off);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, (opt.still || sh).buf); // the points the pattern is read from
    gl.enableVertexAttribArray(attr[3]);
    gl.vertexAttribPointer(attr[3], 3, gl.FLOAT, false, 32, 0);
    gl.uniform1f(U.soft, opt.soft ? 1 : 0);
    if (opt.soft) { // see-through where thin: drawn over the head, without hiding what comes after
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.drawArrays(gl.TRIANGLES, 0, sh.count);
    if (opt.soft) { gl.disable(gl.BLEND); gl.depthMask(true); }
  }

  // A rounded limb between two points, thicker at the first end if r2 is smaller.
  function limb(color, a, b, r, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.hypot(...d);
    const rz = -Math.asin(d[0] / len), rx = Math.atan2(d[2], d[1]);
    draw(taper(r2 / r), color, a.map((v, i) => v + d[i] / 2), [r, len, r], rx, rz);
    draw('ball', color, a, [r, r, r]); draw('ball', color, b, [r2, r2, r2]);
  }

  const sweeps = new Map(), stills = new Map(), scratch = gl.createBuffer(), kept = new Map();
  function ringsOf(points) {
    const at = t => {
      const f = Math.max(0, Math.min(points.length - 1.000001, t * (points.length - 1))), i = Math.floor(f), u = f - i;
      return [0, 1, 2, 3].map(k => {
        const g = j => points[Math.max(0, Math.min(points.length - 1, j))][k];
        const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
        return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
      });
    };
    const steps = (points.length - 1) * 7, frames = [];
    let side = null;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, along = unit(sub(at(Math.min(1, t + .004)), at(Math.max(0, t - .004))).slice(0, 3));
      side = side || (Math.abs(along[1]) > .9 ? [1, 0, 0] : [0, 1, 0]);
      const k = side[0] * along[0] + side[1] * along[1] + side[2] * along[2];
      side = unit(side.map((x, i) => x - along[i] * k)); // carried along so the tube never twists
      frames.push({ p: at(t), a: side, b: cross(along, side) });
    }
    return frames;
  }
  // rest: the rings of the unmoved limb. Each ring then turns only as far as the limb turned there,
  // so a sleeve does not roll round its own arm as the hand moves.
  function tube(points, around, into, rest) {
    const frames = ringsOf(points), steps = frames.length - 1;
    if (rest) frames.forEach((f, j) => {
      const from = axis(rest[j]), to = axis(f), turn = cross(from, to), a = rest[j].a;
      const c = dot(from, to), k = dot(turn, a) / Math.max(1e-3, 1 + c), side = cross(turn, a);
      f.a = a.map((x, i) => x * c + side[i] + turn[i] * k);
      f.b = cross(to, f.a);
    });
    return mesh((u, v) => {
      const { p, a, b } = frames[Math.round(v * steps)], c = Math.cos(u * TAU), s = Math.sin(u * TAU);
      const n = [0, 1, 2].map(i => a[i] * c + b[i] * s);
      return [n.map((x, i) => p[i] + x * p[3]), n];
    }, around, steps, into);
  }
  // points are [x, y, z, radius]. opt.rest is the same limb unmoved (as many points): the pattern is printed on that.
  function sweep(color, points, shine = .08, opt = {}) {
    const key = opt.live || opt.keep ? null : points.join(), around = key ? 32 : 24;
    const rest = opt.rest && opt.rest.join() !== points.join() ? opt.rest : null;
    let still, rings;
    if (rest) {
      const at = `${around}|${rest.join()}`;
      if (!stills.has(at)) stills.set(at, { mesh: tube(rest, around), rings: ringsOf(rest) });
      ({ mesh: still, rings } = stills.get(at));
    }
    let shape = key && sweeps.get(key);
    if (opt.keep) { // a named part with a buffer of its own, rebuilt only when its shape changes
      let part = kept.get(opt.keep);
      if (!part) kept.set(opt.keep, part = { buf: gl.createBuffer() });
      if (part.text !== points.join()) { part.text = points.join(); part.shape = tube(points, around, part.buf); }
      shape = part.shape;
    }
    if (!shape) {
      shape = tube(points, around, key ? undefined : scratch, rings);
      if (key) sweeps.set(key, shape);
    }
    draw(shape, color, [0, 0, 0], [1, 1, 1], 0, 0, shine, { ...opt, still });
    for (const n of [0, points.length - 1]) { // rounded ends, which take their pattern with them
      const [x, y, z, rad] = points[n];
      if (rad < .0125) continue;
      const slip = rest ? [x - rest[n][0], y - rest[n][1], z - rest[n][2]] : undefined;
      draw('ball', color, [x, y, z], [rad, rad, rad], 0, 0, shine, { ...opt, slip });
    }
  }

  // A field cap cut to its wearer's head: snug round the brow, above the ears, flat on top, with a short bill.
  // Marines wear theirs with eight corners to the crown.
  const caps = new Map();
  function capFor(i) {
    if (caps.has(i)) return caps.get(i);
    build = BUILDS[i] || BUILDS[0];
    look = FACES[i] || FACES[0];
    const eight = (UNIFORMS[i] || UNIFORMS[0]).camo === 'marpat';
    const room = (PEOPLE[i] || PEOPLE[0])[3] === 'bald' ? .014 : .036; // hair takes up space under it
    const edge = a => .305 + .04 * Math.max(0, Math.sin(a)) - .07 * Math.max(0, -Math.sin(a)); // level in front, lower behind
    const top = a => .575 + .012 * Math.sin(a);
    // round the head at height v: 0 the edge on the brow, 1 the seam of the crown
    const wall = (a, v) => {
      const [x, , z] = surface(a, rowAt(vOf(edge(a))), room), o = rowAt(vOf(edge(a)))[3];
      const corner = Math.cos(Math.PI / 8) / Math.cos((((a - Math.PI * 3 / 8) % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4) - Math.PI / 8);
      const k = (1 - .09 * v * v) * (eight ? 1 + (corner * 1.035 - 1) * v : 1);
      return [x * k, edge(a) + (top(a) - edge(a)) * v, o + (z - o) * k];
    };
    // over the top: t 0 at the seam, 1 in the middle
    const crown = (a, t) => {
      const [x, y, z] = wall(a, 1), k = 1 - t;
      return [x * k, y + (.665 - y) * Math.sin(t * Math.PI / 2), -.02 + (z + .02) * k];
    };
    const faced = (point, u, v) => {
      const du = sub(point(u + .002, v), point(u - .002, v)), dv = sub(point(u, Math.min(1, v + .002)), point(u, Math.max(0, v - .002)));
      const n = [dv[1] * du[2] - dv[2] * du[1], dv[2] * du[0] - dv[0] * du[2], dv[0] * du[1] - dv[1] * du[0]], len = Math.hypot(...n);
      return len > 1e-9 ? n.map(x => x / len) : [0, 1, 0];
    };
    const sheet = (point, nu, nv) => mesh((u, v) => [point(u, v), faced(point, u, Math.min(v, .995))], nu, nv);
    // the bill: across from -1 to 1, then out from the edge, dipping and curving down at the sides
    const billAt = (k, v) => {
      const a = Math.PI / 2 - k * .78, [x, , z] = wall(a, 0), out = .2 * Math.cos(k * Math.PI / 2) ** .55;
      return [x * (1 + .03 * v), edge(a) - (.035 + .035 * k * k) * v, z + out * v - .006];
    };
    const bill = lift => (u, v) => { const [x, y, z] = billAt(u * 2 - 1, v); return [x, y + lift, z]; };
    const up = point => mesh((u, v) => {
      const n = faced(point, u, v), flip = n[1] < 0 ? -1 : 1;
      return [point(u, v), n.map(x => x * flip)];
    }, 32, 6);
    const line = (at, n, r) => Array.from({ length: n + 1 }, (_, k) => {
      const [x, y, z] = at(k / n);
      return [x, y + .66, z + .03, r]; // stitching is swept in body space, like the head's own lift
    });
    const front = wall(Math.PI / 2, .5), back = wall(Math.PI / 2, .25), fore = wall(Math.PI / 2, .75);
    const cap = {
      wall: sheet((u, v) => wall(u * TAU, v), 128, 10),
      crown: sheet((u, v) => crown(u * TAU, v), 128, 10),
      over: up(bill(.008)), under: up(bill(-.008)),
      band: line(t => wall(t * TAU, .015), 48, .011),
      seam: line(t => wall(t * TAU, 1), eight ? 64 : 48, .008),
      lip: line(t => billAt(t * 2 - 1, 1), 16, .011),
      badge: [front[0], front[1] + .66, front[2] + .042],
      lean: Math.atan2(back[2] - fore[2], fore[1] - back[1]) * -1 + Math.PI / 2,
    };
    caps.set(i, cap);
    return cap;
  }

  // Skin detail painted flat, then wrapped round the head.
  const faces = new Map();
  function faceTexture(i) {
    if (faces.has(i)) return faces.get(i);
    const [, skin, hair, style, , beard] = PEOPLE[i] || PEOPLE[0];
    const S = 1024, c = document.createElement('canvas');
    c.width = c.height = S * 2;
    const g = c.getContext('2d');
    g.scale(2, 2);
    let seed = i * 97 + 13;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    build = BUILDS[i] || BUILDS[0];
    look = FACES[i] || FACES[0];
    const at = (x, y) => { const v = vOf(y), w = rowAt(v)[1]; return [Math.acos(Math.max(-1, Math.min(1, x / w))) / TAU * S, v * S]; };
    const rgba = (hex, a, k = 1) => `rgba(${rgb(hex).map(v => Math.round(Math.min(1, v * k) * 255)).join()},${a})`;
    g.fillStyle = skin;
    g.fillRect(0, 0, S, S);
    const glow = (x, y, rx, ry, color) => {
      const [px, py] = at(x, y);
      g.save(); g.translate(px, py); g.scale(rx, ry);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, color); grad.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = grad; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
    };
    for (let n = 0; n < 2600; n++) { // uneven tone and pores
      g.fillStyle = rand() < .5 ? rgba(skin, .14, .78) : rgba(skin, .14, 1.16);
      g.beginPath(); g.arc(rand() * S, rand() * S, 1 + rand() * 4, 0, TAU); g.fill();
    }
    for (const k of [-1, 1]) {
      glow(k * .27, -.12, 55, 56, 'rgba(176,62,48,0.18)'); // cheeks
      glow(k * (EYE_X + .003), .062, 66, 44, rgba(skin, .45, .76));    // eye hollows
    }
    const [nw, long] = look.nose;
    glow(0, -.115 - long, 32 * nw, 28, 'rgba(178,66,50,0.2)');
    glow(0, -.29, 100, 70, rgba(skin, .14, .86)); // round the mouth, a shade deeper than the cheeks
    // Soft edges: the mark is drawn off the picture and only its blurred shadow lands on it.
    // (ctx.filter would do this too, but it takes many times as long.)
    let blur = 0;
    const ink = (prop, color, trace) => {
      g.save();
      if (blur) { g.shadowColor = color; g.shadowBlur = blur * 2; g.shadowOffsetX = S * 8; g.translate(-S * 4, 0); }
      g[prop] = blur ? '#000' : color;
      trace();
      g.restore();
    };
    const stroke = (pts, color, width) => ink('strokeStyle', color, () => {
      g.lineWidth = width; g.lineCap = 'round'; g.beginPath();
      pts.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](...at(x, y))); g.stroke();
    });
    // modelling: shadow under the nose, lip and jaw, light on the bridge, brow and chin
    glow(0, -.19, 52, 12, rgba(skin, .38, .66));
    glow(0, -.375, 52, 17, rgba(skin, .5, .66));
    glow(0, -.01, 17, 78, rgba(skin, .26, 1.2));
    glow(0, -.108 - long, 21, 17, rgba(skin, .36, 1.2)); // the tip of the nose catches the light
    for (const k of [-1, 1]) {
      glow(k * .062 * nw, -.045, 17, 72, rgba(skin, .28, .74));              // the sides of the nose
      glow(k * .068 * nw, -.142 - long, 13 * nw, 12, rgba(skin, .2, 1.12));    // its wings
    }
    glow(0, .27, 110, 60, rgba(skin, .3, 1.14));
    glow(0, -.44, 34, 22, rgba(skin, .4, 1.14));
    for (const k of [-1, 1]) {
      glow(k * .3, -.34, 60, 80, rgba(skin, .34, .72)); // under the cheekbone
      glow(k * .42, .16, 40, 90, rgba(skin, .3, .74));  // temple
      glow(k * EYE_X, .0, 50, 12, rgba(skin, .4, .7));   // under the eye
      glow(k * .075, .085, 16, 30, rgba(skin, .4, .7)); // beside the bridge
      glow(k * .25, -.02, 48, 26, rgba(skin, .3, 1.16)); // cheekbone
    }
    blur = 3;
    for (const k of [-1, 1]) { // fold from nose to mouth, and the two ridges above the lip
      g.strokeStyle = rgba(skin, look.soft ? .12 : .24, .6); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
      [[k * .09, -.15], [k * .145, -.205], [k * .17, -.285]].forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](...at(x, y))); g.stroke();
      g.strokeStyle = rgba(skin, .4, .72); g.lineWidth = 4; g.beginPath();
      g.moveTo(...at(k * .022, -.185)); g.lineTo(...at(k * .03, -.228)); g.stroke();
    }
    blur = 0;
    for (const k of [-1, 1]) { // the crease round each wing of the nose, and the nostril under it
      blur = 2;
      stroke([[.084, -.118], [.1, -.136], [.097, -.156], [.08, -.168]].map(([x, y]) => [k * x * nw, y - long]), rgba(skin, .34, .52), 3);
      const [px, py] = at(k * .04 * nw, -.165 - long);
      blur = 1.4;
      ink('fillStyle', 'rgba(42,13,7,0.74)', () => { g.translate(px, py); g.rotate(-k * .34); g.beginPath(); g.ellipse(0, 0, 8.6 * nw, 4.4, 0, 0, TAU); g.fill(); });
      blur = 0;
    }
    const freckled = { 1: 260, 3: 90, 8: 420 }[i] || 0;
    for (let n = 0; n < freckled; n++) {
      const x = (rand() - .5) * .66, y = -.1 + (rand() - .5) * .22 * (1 - Math.abs(x));
      glow(x, y, 1.4 + rand() ** 2 * 4.6, 1.2 + rand() ** 2 * 3.4, rgba(skin, .2 + rand() ** 2 * .48, .66));
    }
    blur = 0;
    const mole = { 4: [.2, -.21], 5: [-.27, -.13], 9: [.31, .0], 11: [-.16, -.36], 12: [.31, .0] }[i];
    if (mole) { g.fillStyle = rgba(skin, .85, .45); g.beginPath(); g.arc(...at(...mole), 4.5, 0, TAU); g.fill(); }
    const dark = style === 'bald' && !beard ? '#3a2a1e' : hair;
    const [weight] = look.brow;
    for (const k of [-1, 1]) { // eyebrows, hair by hair
      blur = 2;
      stroke([0, .25, .5, .75, 1].map(t => [k * (.085 + t * .235), browAt(t)]), rgba(dark, .26, .8), 9 * weight * weight);
      blur = 0;
      for (let n = 0; n < 170 * weight; n++) {
        const t = rand(), x = .08 + t * .242, y = browAt(t) + (rand() - .5) * .028 * weight * (1.15 - t);
        stroke([[k * x, y], [k * (x + .022), y + .006 - t * .012]], rgba(dark, .62, .8), 1.7);
      }
      stroke([[k * .097, .117 + look.tilt * -.5], [k * EYE_X, .142], [k * .31, .112 + look.tilt * .5]], rgba(skin, .6, .6), 3.2); // lid crease
    }
    // lips: a bow along the top, a rounder lower one, and the corners turned as this face holds them
    const mw = look.mouth[0], tall = build[2], soft = look.soft;
    const across = (from, to, n = 24) => Array.from({ length: n + 1 }, (_, k) => from + (to - from) * k / n);
    const corner = .162 * mw, round = x => Math.max(0, 1 - (x / corner) ** 2);
    const bow = x => mouthAt(x) + tall * .048 * round(x) ** .7 * (1 - .22 * Math.exp(-((x / .022) ** 2)) + .12 * Math.exp(-(((Math.abs(x) - .036) / .022) ** 2)));
    const under = x => mouthAt(x) - tall * .056 * round(x) ** .55;
    const shape = (edge, color) => ink('fillStyle', color, () => {
      g.beginPath();
      across(-corner, corner).forEach((x, n) => g[n ? 'lineTo' : 'moveTo'](...at(x, edge(x))));
      across(corner, -corner).forEach(x => g.lineTo(...at(x, mouthAt(x))));
      g.closePath(); g.fill();
    });
    const red = rgb(skin).map((v, n) => v * (soft ? [.89, .6, .6] : [.88, .68, .66])[n] + (soft ? [.09, .025, .035] : [.04, .012, .016])[n]);
    const lipTone = (a, k) => `rgba(${red.map(v => Math.round(Math.min(1, v * k) * 255)).join()},${a})`;
    blur = 2;
    shape(bow, lipTone(soft ? .7 : .46, .9));
    shape(under, lipTone(soft ? .66 : .4, 1.07));
    blur = 3;
    stroke(across(-corner * .62, corner * .62).map(x => [x, bow(x) + .007]), rgba(skin, .4, 1.2), 3);   // light on the upper edge
    stroke(across(-corner * .55, corner * .55).map(x => [x, under(x) - .016]), rgba(skin, .5, .7), 6);  // shadow below the lower lip
    blur = 0;
    for (let n = 0; n < 90; n++) { // creases across the lips
      const x = (rand() - .5) * corner * 1.7, up = rand() < .45, edge = up ? bow(x) : under(x), mid = mouthAt(x);
      stroke([[x, mid + (edge - mid) * .2], [x * 1.04, mid + (edge - mid) * .9]], rand() < .7 ? lipTone(.32, .66) : 'rgba(255,215,205,0.2)', 1.3);
    }
    glow(.012, under(0) + .02, 22 * mw, 7, 'rgba(255,224,214,0.34)');
    stroke(across(-corner * 1.02, corner * 1.02).map(x => [x, mouthAt(x)]), 'rgba(52,16,14,0.8)', 3.4);
    for (const k of [-1, 1]) {
      glow(k * corner * 1.04, mouthAt(corner) + .002, 9, 8, rgba(skin, .62, .5));                          // the corner itself
      glow(k * corner * 1.18, mouthAt(corner) + look.mouth[1] * .8, 14, 16, rgba(skin, .26, .76));
    }
    if (style !== 'long' && style !== 'bun') { // shaved jaw and lip
      for (let n = 0; n < 3200; n++) {
        const x = (rand() - .5) * .74, y = -.48 + rand() * .34;
        if (y > -.22 && Math.abs(x) > .15) continue;
        if (y > -.345 && y < -.232 && Math.abs(x) < .15) continue;
        const [px, py] = at(x, y);
        g.fillStyle = rgba(dark, beard === 'beard' ? .55 : .2, .7); g.fillRect(px, py, 2, 2);
      }
    }
    if (beard) for (let n = 0; n < 520; n++) { // mustache, hair by hair, clear of the lips
      const t = rand() * 2 - 1, x = t * .155, y = -.202 - Math.abs(t) * .056 - rand() * .032;
      stroke([[x, y + .012], [x + t * .022, y - .014]], rgba(hair, .75, .7 + rand() * .5), 2);
    }
    if ([6, 7, 10].includes(i)) { // lines that come with the years
      const line = rgba(skin, .55, .62);
      for (const y of [.25, .3, .35]) stroke([[-.2, y - .008], [-.07, y + .004], [.05, y - .003], [.2, y - .01]], line, 2);
      for (const k of [-1, 1]) {
        stroke([[k * .09, -.16], [k * .16, -.23], [k * .18, -.32]], line, 3);
        for (const d of [-.028, .002, .03]) stroke([[k * .255, .065 + d * .4], [k * .31, .065 + d]], line, 2);
      }
    }
    { // Clipped hair, painted on the skin as a smooth wash so that a fade has no patches.
      const bald = style === 'bald', grey = bald && i === 7, full = beard === 'beard', coat = grey ? '#b9b6b0' : hair;
      const tone = rgb(coat), light = tone[0] + tone[1] + tone[2] > 1.35;
      // how strongly it shows on the scalp at angle a and height y
      const scalpAt = a => {
        const f = Math.sin(a), { low, from, to } = fadeAt(i, a);
        return y => {
          const soft = CUTS[i].zero === undefined ? .022 : .038, edge = smooth(low - soft, low + soft, y);
          if (grey) return .34 * edge * (1 - smooth(.26, .46, y)) * (1 - smooth(.15, .7, f));
          if (bald) return .34 * edge;
          const clipped = light ? .18 : .36; // even clipped to the skin, cut hair leaves a shadow
          return (light ? .84 : .94) * edge * (clipped + (1 - clipped) * smooth(from, to, y));
        };
      };
      const W = 384, H = 256, small = document.createElement('canvas');
      small.width = W; small.height = H;
      const sg = small.getContext('2d'), img = sg.createImageData(W, H), px = img.data;
      const rows = Array.from({ length: H }, (_, k) => rowAt((k + .5) / H));
      for (let col = 0; col < W; col++) {
        const a = (col + .5) / W * TAU, f = Math.sin(a), shown = scalpAt(a);
        for (let row = 0; row < H; row++) {
          const [y, w] = rows[row], at4 = (row * W + col) * 4;
          let alpha = shown(y);
          if (full) { // the skin under a beard is dark with it, leaving the mouth clear
            const mouth = smooth(.8, 1.2, Math.hypot(Math.cos(a) * w / .17, (y + .285) / .06));
            alpha = Math.max(alpha, .62 * smooth(-.035, .09, beardTop(f) - y) * beardSide(f) * mouth);
          }
          for (let k = 0; k < 3; k++) px[at4 + k] = tone[k] * 225;
          px[at4 + 3] = alpha * 255;
        }
      }
      sg.putImageData(img, 0, 0);
      g.drawImage(small, 0, 0, S, S);
      for (let n = 0; n < 14000; n++) { // the fine grain of cut ends
        const a = rand() * TAU, low = hairAt(i, Math.sin(a), a), y = low + (.63 - low) * rand(), strength = scalpAt(a)(y);
        g.fillStyle = rgba(coat, strength * .5, rand() < .6 ? .6 : 1.3);
        g.fillRect(a / TAU * S, vOf(y) * S, 1.4, 1.8);
      }
    }
    const tex = texture(c, S * 2, S * 2);
    faces.set(i, tex);
    return tex;
  }

  // Almond-shaped eyes: pointed corners, the outer one a touch higher.
  // t runs across the eye (-1 to 1); side is which eye it is, so both mirror each other.
  const EYE_W = .108;
  // The lids of the face now being drawn.
  const upper = (t, side) => .037 * look.open * Math.pow(Math.max(0, 1 - t * t), .72) + look.tilt * t * side;
  const lower = (t, side) => -.027 * (.55 + .45 * look.open) * Math.pow(Math.max(0, 1 - t * t), .9) + look.tilt * t * side;
  const depth = (t, side) => -.012 * t * t - .02 * Math.max(0, t * side) ** 2 + .024 * Math.max(0, -t * side) ** 1.5;
  const eyes = new Map();
  function eyeFor(i, side) {
    const key = i + ':' + side;
    if (eyes.has(key)) return eyes.get(key);
    const point = (u, v) => {
      const t = u * 2 - 1, y = lower(t, side) + (upper(t, side) - lower(t, side)) * v;
      return [t * EYE_W, y, depth(t, side) + .008 * (1 - (2 * v - 1) ** 2) * (1 - t * t)];
    };
    const surfaceMesh = mesh((u, v) => {
      const n = [(u - .5) * .9, (v - .5) * .5, 1], l = Math.hypot(...n);
      return [point(u, v), n.map(x => x / l)];
    }, 32, 12);
    // Painted pixel by pixel so the iris stays round however the lids are shaped.
    const c = document.createElement('canvas');
    const N = 256;
    c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * Math.max(0, Math.min(1, t)));
    const iris = look.iris, rim = iris.map(v => v * .34), heart = mix(iris.map(v => v * 1.5), [176, 120, 50], .32);
    const R = .0352;
    for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const [x, y] = point((k + .5) / N, (j + .5) / N);
      const wide = (x - side * .004) * .9, dy = y - .005, d = Math.hypot(wide, dy), a = Math.atan2(dy, wide); // .9: the head is narrowed
      const edge = Math.min(1, Math.abs(x) / EYE_W);
      let col = mix([222, 214, 207], [168, 132, 122], edge ** 2.2); // white, pinker and dimmer to the corners
      const fibre = .5 + .5 * Math.sin(a * 23 + Math.sin(a * 7 + side) * 2.4) * Math.sin(a * 41 + d * 300);
      let eye = mix(heart, iris, (d - .016) / .009);
      eye = eye.map(v => v * (.78 + .4 * fibre));
      eye = mix(eye, iris.map(v => v * 1.35), (dy < 0 ? -dy / R : 0) * .7); // light pools low in the iris
      eye = mix(eye, rim, (d - .028) / .005);
      eye = mix([9, 6, 5], eye, (d - .0135) / .002);
      col = mix(eye, col, (d - R + .0012) / .0024);
      // two points of light: the lamp, and a softer one opposite
      const glint = Math.hypot(wide + .012, y - .017), back = Math.hypot(wide - .014, y + .008);
      col = mix([255, 252, 246], col, (glint - .0052) / .002);
      col = mix(mix(col, [215, 225, 235], .55), col, (back - .0026) / .002);
      const shade = 1 - .38 * Math.max(0, Math.min(1, (j / N - .52) / .46)); // shadow cast by the upper lid
      img.data.set([col[0] * shade, col[1] * shade, col[2] * shade, 255], (j * N + k) * 4);
    }
    g.putImageData(img, 0, 0);
    const eye = { mesh: surfaceMesh, tex: texture(c, N, N) };
    eyes.set(key, eye);
    return eye;
  }

  // Place what follows at pos, turned by yaw; bent forward by pitch and sideways by roll about the
  // hips, and slid by shift in the seat.
  const HIPS = [0, -1.65, -.05];
  const turnY = a => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
  const turnX = a => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
  const turnZ = a => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const move = (R, p) => [0, 1, 2].map(i => R[i] * p[0] + R[3 + i] * p[1] + R[6 + i] * p[2]);
  let placed = null; // the turn and position last asked for
  const setWorld = (R, t) => gl.uniformMatrix4fv(U.world, false, [R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, t[0], t[1], t[2], 1]);
  function place(pos = [0, 0, 0], yaw = 0, pitch = 0, roll = 0, shift = [0, 0, 0]) {
    const lean = mul3(turnX(pitch), turnZ(roll)), turned = turnY(yaw);
    const still = move(lean, HIPS).map((v, i) => HIPS[i] - v + shift[i]); // keeps the hips where they are
    placed = { R: mul3(turned, lean), t: move(turned, still).map((v, i) => pos[i] + v) };
    setWorld(placed.R, placed.t);
  }
  // Turns what follows about a point of the body, for a head on its neck; with no argument, turns it back.
  function swivel(at, about) {
    if (!at) return setWorld(placed.R, placed.t);
    const own = mul3(turnY(at.yaw), mul3(turnX(at.pitch), turnZ(at.roll)));
    const back = move(own, about).map((v, i) => about[i] - v);
    setWorld(mul3(placed.R, own), move(placed.R, back).map((v, i) => placed.t[i] + v));
  }
  // Where a point of the chair's space is for a body bent forward that far.
  const unbend = (p, pitch) => {
    const c = Math.cos(pitch), s = Math.sin(pitch), y = p[1] - HIPS[1], z = p[2] - HIPS[2];
    return [p[0], HIPS[1] + c * y + s * z, HIPS[2] - s * y + c * z];
  };

  function begin(vp, eye, clear) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...clear);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(U.vp, false, vp);
    gl.uniform3fv(U.eye, eye);
    place();
  }

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  function texture(image, w = 512, h = 512) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(image, 0, 0, w, h);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  const tint = (hex, k) => '#' + rgb(hex).map(v => Math.round(Math.min(1, v * k) * 255).toString(16).padStart(2, '0')).join('');


  // Where the front of the torso is at x across and y up, so that things sewn to it lie flat on it.
  // The torso's half width, half depth and forward offset at a height, read once into a table.
  const TORSO_STEPS = 700, torsoTable = (() => {
    const at = t => {
      const f = Math.max(0, Math.min(TORSO.length - 1.000001, t * (TORSO.length - 1))), i = Math.floor(f), u = f - i;
      return [0, 1, 2, 3].map(k => {
        const g = j => TORSO[Math.max(0, Math.min(TORSO.length - 1, j))][k];
        const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
        return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
      });
    };
    const bottom = TORSO[0][0], top = TORSO[TORSO.length - 1][0];
    return Array.from({ length: TORSO_STEPS + 1 }, (_, i) => {
      const y = bottom + (top - bottom) * i / TORSO_STEPS;
      let lo = 0, hi = 1;
      for (let n = 0; n < 20; n++) { const mid = (lo + hi) / 2; if (at(mid)[0] < y) lo = mid; else hi = mid; }
      return at(lo).slice(1);
    });
  })();
  function torsoAt(y) {
    const bottom = TORSO[0][0], top = TORSO[TORSO.length - 1][0];
    const f = Math.max(0, Math.min(TORSO_STEPS - 1e-6, (y - bottom) / (top - bottom) * TORSO_STEPS)), i = Math.floor(f);
    return torsoTable[i].map((v, k) => v + (torsoTable[i + 1][k] - v) * (f - i));
  }
  function front(x, y) {
    const [w, d, o] = torsoAt(y);
    return d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + o;
  }
  const along = (pts, t) => {
    const f = Math.min(pts.length - 1.000001, t * (pts.length - 1)), i = Math.floor(f);
    return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * (f - i));
  };
  // A surface made once from point(u, v), with v running down the garment.
  const cloth = new Map();
  function surfaceOf(key, point, nu = 16, nv = 10) {
    if (!cloth.has(key)) cloth.set(key, mesh((u, v) => {
      const du = sub(point(Math.min(1, u + .02), v), point(Math.max(0, u - .02), v)), dv = sub(point(u, Math.min(1, v + .02)), point(u, Math.max(0, v - .02)));
      const n = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
      const l = Math.hypot(...n) || 1, out = n[2] < 0 ? -1 : 1; // always lit from the front
      return [point(u, v), n.map(x => out * x / l)];
    }, nu, nv));
    return cloth.get(key);
  }
  // A panel on the torso between two edges, each a few [x, y] points.
  function panel(color, from, to, lift = .01, opt = {}) {
    const shape = surfaceOf(`p${from}|${to}|${lift}`, (u, v) => {
      const a = along(from, u), b = along(to, u), x = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v;
      return [x, y, front(x, y) + lift];
    });
    draw(shape, color, [0, 0, 0], [1, 1, 1], 0, 0, .08, opt);
  }
  // Flat artwork sewn or pinned on: the picture's top left corner goes to [x0, y0].
  const flat = (tex, x0, x1, y0, y1, lift = .016) => panel('#ffffff', [[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]], lift, { tex, pattern: 0, unlit: .25 });
  const thread = (color, pts, r, lift = .02, shine = .1) => sweep(color, pts.map(([x, y]) => [x, y, front(x, y) + lift, r]), shine, {});
  const stud = (color, x, y, r = .022, lift = .02, shine = .8) => draw('ball', color, [x, y, front(x, y) + lift], [r, r, r * .55], 0, 0, shine, { pattern: 0 });

  // Insignia, name tapes and patches, painted on demand. These are our own simple designs.
  const art = new Map();
  function badge(key, w, h, paint) {
    if (!art.has(key)) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      paint(c.getContext('2d'), w, h);
      art.set(key, texture(c, w, h));
    }
    return art.get(key);
  }
  const tape = (text, bg, ink) => badge(`tape${text}${bg}${ink}`, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = ink; g.globalAlpha = .45; g.lineWidth = 3; g.setLineDash([7, 5]); g.strokeRect(4, 4, w - 8, h - 8); g.globalAlpha = 1;
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 40px "Arial Narrow", Arial, sans-serif';
    g.fillText(text, w / 2, h / 2 + 2, w - 18);
  });
  const star = (g, x, y, r) => {
    g.beginPath();
    for (let n = 0; n < 10; n++) { const a = n * Math.PI / 5 - Math.PI / 2, k = n % 2 ? r * .42 : r; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
    g.closePath(); g.fill();
  };
  const RANKS = {
    specialist: { colour: '#1d2016', shield: true },
    corporal: { colour: '#1d2016', up: 2 }, sergeant: { colour: '#1d2016', up: 3 }, gunny: { colour: '#14160f', up: 3, rockers: 2, centre: 'rifles' }, marine: { colour: '#2c4426', up: 3, centre: 'rifles' }, firstSergeant: { colour: '#d6b056', up: 3, rockers: 3, centre: 'diamond' },
    airman: { colour: '#d5dbe4', airman: true },
  };
  // A spread eagle, head turned to its right, filled in the current colour.
  const eagle = (g, x, y, w) => {
    const k = w / 100, to = pts => { g.beginPath(); pts.forEach(([a, b], n) => g[n ? 'lineTo' : 'moveTo'](x + a * k, y + b * k)); g.closePath(); g.fill(); };
    for (const m of [-1, 1]) to([[m * 7, -6], [m * 20, -17], [m * 37, -21], [m * 50, -13], [m * 45, -8], [m * 47, -2], [m * 40, 0], [m * 40, 6], [m * 32, 6], [m * 30, 12], [m * 22, 10], [m * 18, 16], [m * 7, 10]]);
    to([[-8, -8], [8, -8], [10, 12], [5, 16], [10, 27], [0, 23], [-10, 27], [-5, 16], [-10, 12]]);
    to([[-3, -8], [-6, -16], [-14, -17], [-6, -23], [3, -20], [4, -8]]);
  };
  const ratingArt = () => badge('rating', 128, 256, g => {
    g.translate(0, 32);
    g.fillStyle = '#eef0f2'; eagle(g, 64, 34, 116);
    g.strokeStyle = '#eef0f2'; g.lineWidth = 7; g.lineCap = 'round';
    for (const m of [-1, 1]) { // crossed anchors, a boatswain's mate
      g.beginPath(); g.moveTo(64 - m * 22, 66); g.lineTo(64 + m * 18, 102); g.moveTo(64 + m * 7, 108); g.quadraticCurveTo(64 + m * 27, 111, 64 + m * 27, 90); g.stroke();
      g.beginPath(); g.arc(64 - m * 26, 63, 5, 0, TAU); g.stroke();
    }
    g.strokeStyle = '#c0272d'; g.lineWidth = 13; g.lineCap = 'butt';
    for (let n = 0; n < 2; n++) { g.beginPath(); g.moveTo(14, 118 + n * 26); g.lineTo(64, 148 + n * 26); g.lineTo(114, 118 + n * 26); g.stroke(); }
  });
  const rankArt = name => badge('rank' + name, 128, 128, g => {
    const r = RANKS[name];
    g.strokeStyle = g.fillStyle = r.colour; g.lineWidth = 11; g.lineJoin = 'miter';
    const line = pts => { g.beginPath(); pts.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
    for (let n = 0; n < (r.up || 0); n++) line([[14, 46 + n * 17], [64, 14 + n * 17], [114, 46 + n * 17]]);
    for (let n = 0; n < (r.rockers || 0); n++) { g.beginPath(); g.moveTo(14, 78 + n * 16); g.quadraticCurveTo(64, 104 + n * 16, 114, 78 + n * 16); g.stroke(); }
    if (r.shield) { g.beginPath(); g.moveTo(12, 34); g.quadraticCurveTo(64, 2, 116, 34); g.lineTo(116, 62); g.quadraticCurveTo(104, 94, 64, 120); g.quadraticCurveTo(24, 94, 12, 62); g.closePath(); g.fill(); g.fillStyle = '#b9b28c'; eagle(g, 64, 60, 84); }
    if (r.centre === 'diamond') { g.beginPath(); g.moveTo(64, 56); g.lineTo(78, 72); g.lineTo(64, 88); g.lineTo(50, 72); g.closePath(); g.fill(); }
    if (r.centre === 'rifles') { g.lineWidth = 6; line([[40, 86], [88, 60]]); line([[88, 86], [40, 60]]); g.lineWidth = 11; }
    if (r.airman) { for (let n = 0; n < 3; n++) { line([[6, 36 + n * 20], [50, 58 + n * 20]]); line([[122, 36 + n * 20], [78, 58 + n * 20]]); } g.beginPath(); g.arc(64, 62, 22, 0, TAU); g.fill(); g.fillStyle = '#253761'; star(g, 64, 62, 17); }
  });
  const ribbons = () => badge('ribbons', 256, 128, g => {
    ['#a3262e,#e8e2d0', '#27508f,#d6b056', '#2f6b43,#e8e2d0', '#d6b056,#7a1f28', '#5a2f7a,#e8e2d0', '#1f2f55,#a3262e'].forEach((pair, n) => {
      const [a, b] = pair.split(','), x = 6 + (n % 3) * 82, y = 14 + Math.floor(n / 3) * 52;
      g.fillStyle = a; g.fillRect(x, y, 80, 46);
      g.fillStyle = b; g.fillRect(x + 30, y, 20, 46); g.fillRect(x + 8, y, 7, 46); g.fillRect(x + 65, y, 7, 46);
    });
  });
  // On the right shoulder the flag is reversed, so that the stars lead; on the left it reads as usual.
  const flag = left => badge(left ? 'flagLeft' : 'flag', 128, 64, (g, w, h) => {
    if (!left) { g.translate(w, 0); g.scale(-1, 1); }
    for (let n = 0; n < 13; n++) { g.fillStyle = n % 2 ? '#f0ede4' : '#b3232c'; g.fillRect(0, n * h / 13, w, h / 13 + 1); }
    g.fillStyle = '#1f3566'; g.fillRect(0, 0, w * .46, h * 7 / 13);
    g.fillStyle = '#fff';
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) star(g, 7 + i * 11, 5 + j * 8.5, 3);
    g.strokeStyle = '#2a2418'; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
  });
  const roundPatch = () => badge('patch', 128, 128, g => {
    g.fillStyle = '#e0b84c'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    g.fillStyle = '#1b2c48'; g.beginPath(); g.arc(64, 64, 53, 0, TAU); g.fill();
    g.fillStyle = '#e0b84c'; g.beginPath(); [[64, 24], [74, 62], [102, 80], [102, 90], [72, 82], [70, 94], [80, 102], [64, 98], [48, 102], [58, 94], [56, 82], [26, 90], [26, 80], [54, 62]].forEach(([x, y]) => g.lineTo(x, y)); g.fill();
  });
  const wingsPatch = name => badge('wings' + name, 256, 128, (g, w, h) => {
    g.fillStyle = '#5a3a22'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a54a'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#e8c46a';
    for (const k of [-1, 1]) for (let n = 0; n < 4; n++) g.fillRect(k > 0 ? 144 : 112 - (86 - n * 17), 22 + n * 9, 86 - n * 17, 6);
    g.beginPath(); g.arc(128, 38, 17, 0, TAU); g.fill(); g.fillStyle = '#5a3a22'; star(g, 128, 38, 12);
    g.fillStyle = '#f0e3c0'; g.textAlign = 'center'; g.font = '700 34px "Arial Narrow", Arial, sans-serif'; g.fillText(name, w / 2, 104, w - 20);
  });
  const anchor = () => badge('anchor', 128, 128, g => {
    g.strokeStyle = g.fillStyle = '#e0b84c'; g.lineWidth = 12; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 22, 12, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(64, 36); g.lineTo(64, 112); g.moveTo(38, 52); g.lineTo(90, 52); g.moveTo(20, 76); g.quadraticCurveTo(26, 114, 64, 114); g.quadraticCurveTo(102, 114, 108, 76); g.stroke();
  });

  // A plain metal or plastic name plate, without the stitching of a cloth tape.
  const plate = (text, bg, ink) => badge(`plate${text}${bg}`, 256, 64, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 42px Arial, sans-serif';
    g.fillText(text, w / 2, h / 2 + 2, w - 22);
  });
  // The round collar brass of a dress coat: the letters U.S., or a branch of service.
  const disc = (kind, metal) => badge(`disc${kind}${metal}`, 128, 128, g => {
    g.fillStyle = metal; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    g.strokeStyle = g.fillStyle = '#2a2414'; g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 53, 0, TAU); g.stroke();
    if (kind === 'us') { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 52px Georgia, serif'; g.fillText('U.S.', 64, 68); }
    else { g.lineWidth = 9; for (const m of [-1, 1]) { g.beginPath(); g.moveTo(64 - m * 36, 90); g.lineTo(64 + m * 36, 40); g.moveTo(64 - m * 36, 90); g.lineTo(64 - m * 22, 92); g.stroke(); } }
  });
  // Skill badges, in an oak wreath: a rifle for infantry, a stretcher and staff for a medic.
  const combatBadge = kind => badge('combat' + kind, 256, 128, g => {
    g.fillStyle = g.strokeStyle = '#211d14';
    for (const m of [-1, 1]) for (let n = 0; n < 8; n++) {
      const a = .25 + n * .34, x = 128 + m * Math.sin(a) * 74, y = 64 + Math.cos(a) * 50;
      g.beginPath(); g.ellipse(x, y, 15, 7, m * (Math.PI / 2 - a) * .9, 0, TAU); g.fill();
    }
    g.lineWidth = 6;
    if (kind === 'cib') {
      g.fillRect(8, 46, 240, 36); g.strokeStyle = '#8b8564'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(36, 68); g.lineTo(72, 62); g.lineTo(224, 60); g.moveTo(84, 66); g.lineTo(150, 68); g.stroke();
    } else {
      g.fillRect(14, 68, 228, 10); for (const x of [28, 228]) g.fillRect(x - 4, 68, 8, 26);
      g.fillRect(124, 16, 8, 100);
      for (const m of [-1, 1]) {
        g.beginPath(); g.moveTo(128, 30); g.quadraticCurveTo(128 + m * 34, 6, 128 + m * 60, 22); g.quadraticCurveTo(128 + m * 36, 26, 128, 42); g.fill();
        g.beginPath(); g.moveTo(128, 46); g.bezierCurveTo(128 + m * 30, 58, 128 - m * 30, 74, 128 + m * 14, 96); g.stroke();
      }
    }
  });
  // A globe and anchor with an eagle on top, simplified.
  const globeAnchor = colour => badge('globe' + colour, 128, 128, g => {
    g.strokeStyle = g.fillStyle = colour; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(98, 34); g.lineTo(34, 106); g.moveTo(16, 92); g.quadraticCurveTo(22, 118, 52, 116); g.stroke();
    g.beginPath(); g.arc(64, 72, 30, 0, TAU); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.ellipse(64, 72, 13, 30, 0, 0, TAU); g.moveTo(34, 72); g.lineTo(94, 72); g.stroke();
    eagle(g, 62, 30, 80);
  });
  // A petty officer's collar device: an eagle over chevrons.
  const birdDevice = () => badge('birdDevice', 128, 128, g => {
    g.fillStyle = '#d8dde2'; eagle(g, 64, 40, 118);
    g.strokeStyle = '#d8dde2'; g.lineWidth = 12;
    for (let n = 0; n < 2; n++) { g.beginPath(); g.moveTo(28, 76 + n * 22); g.lineTo(64, 98 + n * 22); g.lineTo(100, 76 + n * 22); g.stroke(); }
  });
  const chiefAnchor = () => badge('chiefAnchor', 128, 128, g => {
    g.strokeStyle = g.fillStyle = '#e0b84c'; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 18, 11, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(64, 30); g.lineTo(64, 114); g.moveTo(36, 40); g.lineTo(92, 40); g.moveTo(18, 80); g.quadraticCurveTo(24, 116, 64, 116); g.quadraticCurveTo(104, 116, 110, 80); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 42px Arial, sans-serif';
    g.lineWidth = 9; g.strokeStyle = '#3a2c0c'; g.strokeText('USN', 64, 72); g.fillStyle = '#eef0f4'; g.fillText('USN', 64, 72);
  });
  const anchorButton = () => badge('anchorButton', 128, 128, g => {
    g.fillStyle = '#10121a'; g.beginPath(); g.arc(64, 64, 62, 0, TAU); g.fill();
    g.strokeStyle = '#737b99'; g.lineWidth = 9; g.beginPath(); g.arc(64, 64, 52, 0, TAU); g.stroke();
    g.strokeStyle = '#b4bbd4'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.arc(64, 36, 8, 0, TAU); g.moveTo(64, 44); g.lineTo(64, 98); g.moveTo(48, 56); g.lineTo(80, 56); g.moveTo(34, 74); g.quadraticCurveTo(40, 100, 64, 100); g.quadraticCurveTo(88, 100, 94, 74); g.stroke();
  });
  const goldStar = () => badge('goldStar', 128, 128, g => { g.fillStyle = '#d6b056'; star(g, 64, 66, 60); });
  // Stitched-on work that leaves the cloth showing between: a sleeve pocket, pens in their slots,
  // service stripes and the white tapes round a sailor's cuff.
  const sleevePocket = () => badge('sleevePocket', 128, 256, (g, w, h) => {
    g.strokeStyle = '#5c563c'; g.lineWidth = 5;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.beginPath(); g.moveTo(8, 52); g.lineTo(w - 8, 52); g.stroke();
  });
  const pens = () => badge('pens', 128, 128, g => {
    for (let n = 0; n < 3; n++) { g.fillStyle = '#15171a'; g.fillRect(22 + n * 32, 20, 18, 80); g.fillStyle = '#cfd4da'; g.fillRect(22 + n * 32, 12, 18, 24); }
    g.fillStyle = '#2b2e26'; g.fillRect(8, 76, 112, 12);
  });
  const serviceStripes = () => badge('service', 128, 128, g => {
    g.strokeStyle = '#d6b056'; g.lineWidth = 11;
    for (let n = 0; n < 4; n++) { g.beginPath(); g.moveTo(14 + n * 24, 112); g.lineTo(62 + n * 24, 16); g.stroke(); }
  });
  const cuffTapes = () => badge('cuffTapes', 64, 128, (g, w) => {
    g.fillStyle = '#f0ede4';
    for (let n = 0; n < 3; n++) g.fillRect(0, 14 + n * 40, w, 17);
  });

  // Artwork sewn onto a sleeve. It is built from the same rings as the arm, a hair above them, so the
  // cloth can never show through, at rest or reaching. It runs from t0 to t1 along the arm (0..1);
  // turn is measured from the front toward the outside, and half is how far it reaches round.
  const sewn = new Map();
  function sleeve(k, arm, tex, t0, t1, turn, half, band, top) { // band: plain all the way round; top: turn is from the top of a forearm
    const key = arm.live ? null : `${arm.path}|${t0}|${t1}|${turn}|${half}|${band}|${top}`;
    let shape = key && sewn.get(key);
    if (!shape) {
      const rings = ringsOf(arm.path), last = rings.length - 1;
      shape = mesh((u, v) => {
        const f = Math.min(last - 1e-6, (t0 + (t1 - t0) * v) * last), j = Math.floor(f), g = f - j;
        const mix = (a, b) => a.map((x, i) => x + (b[i] - x) * g);
        const p = mix(rings[j].p, rings[j + 1].p), side = mix(rings[j].a, rings[j + 1].a), up = mix(rings[j].b, rings[j + 1].b);
        const along = [side[1] * up[2] - side[2] * up[1], side[2] * up[0] - side[0] * up[2], side[0] * up[1] - side[1] * up[0]];
        const angle = turn + (u - .5) * 2 * half * k, want = [k * Math.sin(angle), 0, Math.cos(angle)];
        if (band) { const n = side.map((x, i) => x * Math.cos(u * TAU) + up[i] * Math.sin(u * TAU)); return [[0, 1, 2].map(i => p[i] + n[i] * (p[3] + .004)), n]; }
        const d = want[0] * along[0] + want[1] * along[1] + want[2] * along[2];
        const out = want.map((x, i) => x - along[i] * d), l = Math.hypot(...out) || 1;
        let n = out.map(x => x / l);
        if (top) { // across the upper side of the arm, which is what shows over a table
          const axis = unit(along), roof = unit([-axis[1] * axis[0], 1 - axis[1] * axis[1], -axis[1] * axis[2]]);
          let flank = unit(cross(axis, roof));
          if (flank[0] * k < 0) flank = flank.map(x => -x);
          n = roof.map((x, i) => x * Math.cos(angle) + flank[i] * Math.sin(angle));
        }
        return [[0, 1, 2].map(i => p[i] + n[i] * (p[3] + .007)), n];
      }, half > 2 ? 48 : 16, 14, key ? undefined : scratch);
      if (key) sewn.set(key, shape);
    }
    draw(shape, '#ffffff', [0, 0, 0], [1, 1, 1], 0, 0, .08, { tex, pattern: 0, unlit: .25 });
  }
  // How far along an arm (at rest) a given height falls, for the upper arm.
  const depths = new Map();
  function armAt(rest, y) {
    const key = `${rest}|${y}`;
    if (!depths.has(key)) {
      const rings = ringsOf(rest), j = rings.findIndex(r => r.p[1] <= y);
      const a = rings[j - 1].p[1], b = rings[j].p[1];
      depths.set(key, (j - 1 + (a - y) / (a - b)) / (rings.length - 1));
    }
    return depths.get(key);
  }
  const goldStripes = () => badge('stripes', 64, 256, (g, w, h) => {
    g.fillStyle = '#d6b056';
    for (let n = 0; n < 4; n++) g.fillRect(0, n * 72 + 6, w, 30);
  });

  // ---- collars ----
  // What a collar has to lie over, besides the torso: the slope to each shoulder and the top of each arm.
  const SLOPE = [[.12, -.01, -.085, .095], [.35, -.1, -.075, .125], [.6, -.24, -.05, .13]];
  const SHOULDERS = [SLOPE, [[.42, -.25, -.04, .2], [.7, -.37, -.035, .19]]]
    .flatMap(run => run.slice(1).map((b, n) => [run[n], b.map((v, i) => v - run[n][i])]));
  function inBody([x, y, z], pad) {
    const h = y - pad;
    if (h < TORSO[TORSO.length - 1][0]) {
      const [w, d, o] = torsoAt(h);
      if ((x / (w + pad)) ** 2 + ((z - o) / (d + pad)) ** 2 < 1) return true;
    }
    for (const [a, run] of SHOULDERS) { // the same on both sides
      const i = Math.abs(x) - a[0], j = y - a[1], k = z - a[2];
      const t = Math.max(0, Math.min(1, (i * run[0] + j * run[1] + k * run[2]) / (run[0] * run[0] + run[1] * run[1] + run[2] * run[2])));
      const reach = a[3] + run[3] * t + pad;
      if ((i - run[0] * t) ** 2 + (j - run[1] * t) ** 2 + (k - run[2] * t) ** 2 < reach * reach) return true;
    }
    return false;
  }
  // Moves a point that has sunk into the body back out to just above it.
  const CORE = [0, -.32, -.04];
  function outside(p, pad) {
    if (!inBody(p, pad)) return p;
    const d = unit(sub(p, CORE));
    let lo = Math.hypot(...sub(p, CORE)), hi = lo + .4;
    for (let n = 0; n < 14; n++) { const mid = (lo + hi) / 2; if (inBody(CORE.map((c, i) => c + d[i] * mid), pad)) lo = mid; else hi = mid; }
    return CORE.map((c, i) => c + d[i] * hi);
  }
  const spline = (pts, t) => {
    const f = Math.max(0, Math.min(pts.length - 1.000001, t * (pts.length - 1))), i = Math.floor(f), u = f - i;
    return [0, 1, 2].map(k => {
      const g = j => pts[Math.max(0, Math.min(pts.length - 1, j))][k];
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
      return .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    });
  };
  // Cuts of collar. Each half runs from its start to its front end between a roll line, where the cloth turns
  // over, and an outer edge lying on the body. "out" and "up" say how full the turn is along the way.
  function cuts(g) {
    const neck = (deg, y, r) => { const a = deg * Math.PI / 180; return [Math.sin(a) * r * g, y, -.035 + (y - .02) * .07 + Math.cos(a) * r * g]; };
    const on = side => (x, y) => { const [w, d, o] = torsoAt(y); return [x, y, o + side * d * Math.sqrt(Math.max(0, 1 - (x / w) ** 2))]; };
    const F = on(1), B = on(-1), S = on(0);
    const full = [[.07, .012], [.07, .012], [.068, .012], [.05, .008], [.022, 0], [.004, 0]];
    return {
      // open at the throat, as on field and flight uniforms
      open: { smooth: true, stand: 3, out: full,
        roll: [neck(180, .128, .232), neck(135, .122, .232), neck(90, .108, .236), neck(48, .078, .234), F(.1, -.025), F(.008, -.195)],
        edge: [B(0, -.035), B(.19, -.04), S(.315, -.035), F(.29, -.125), F(.232, -.208), F(.15, -.298)] },
      // buttoned up for a tie
      closed: { smooth: true, stand: 5, out: full,
        roll: [neck(180, .128, .232), neck(135, .122, .232), neck(90, .108, .236), neck(52, .082, .234), neck(24, .062, .232), neck(5, .048, .232)],
        edge: [B(0, -.035), B(.19, -.04), S(.31, -.035), F(.27, -.115), F(.2, -.17), F(.115, -.228)] },
      // the smaller shirt collar under a dress jacket
      shirt: { smooth: true, stand: 5, out: [[.022, .008], [.022, .008], [.022, .006], [.02, .004], [.012, 0], [.004, 0]],
        roll: [neck(180, .14, .232), neck(135, .134, .232), neck(90, .116, .234), neck(52, .09, .232), neck(24, .066, .23), neck(5, .05, .23)],
        edge: [neck(180, .088, .25), neck(135, .083, .252), neck(90, .062, .262), F(.19, -.035), F(.165, -.105), F(.08, -.155)] },
      jacket: { smooth: true, stand: 3, out: full,
        roll: [neck(180, .112, .268), neck(135, .107, .27), neck(90, .092, .276), neck(55, .062, .28), F(.175, -.06), F(.118, -.155)],
        edge: [B(0, -.05), B(.22, -.055), S(.37, -.06), F(.355, -.115), F(.325, -.172), F(.265, -.208)] },
      lapel: { nv: 8, out: [[.012, 0], [.014, 0], [.012, 0], [.002, 0]],
        roll: [F(.118, -.155), F(.096, -.26), F(.062, -.42), F(.004, -.628)],
        edge: [F(.214, -.19), F(.312, -.248), F(.15, -.42), F(.016, -.636)] },
      peacoat: { smooth: true, stand: 3, out: [[.095, .014], [.095, .014], [.09, .014], [.065, .01], [.03, 0], [.008, 0]],
        roll: [neck(180, .165, .252), neck(135, .156, .252), neck(90, .128, .256), neck(55, .08, .266), F(.15, -.07), F(.096, -.205)],
        edge: [B(0, -.11), B(.27, -.115), S(.47, -.11), F(.45, -.175), F(.405, -.238), F(.285, -.272)] },
      broad: { nv: 8, out: [[.016, 0], [.02, 0], [.016, 0], [.002, 0]],
        roll: [F(.096, -.205), F(.08, -.34), F(.048, -.49), F(.008, -.66)],
        edge: [F(.25, -.262), F(.43, -.338), F(.215, -.53), F(.035, -.685)] },
      sailor: { smooth: true, stand: 0, out: [[.045, .01], [.045, .01], [.045, .01], [.035, .006], [.016, 0], [.004, 0], [0, 0]],
        roll: [neck(180, .098, .238), neck(135, .094, .24), neck(90, .082, .245), neck(55, .055, .25), F(.13, -.04), F(.074, -.205), F(.006, -.385)],
        edge: [B(0, -.3), B(.2, -.3), B(.4, -.285), S(.485, -.09), F(.41, -.18), F(.245, -.315), F(.04, -.465)] },
    };
  }
  const cutCache = new Map();
  // Makes both halves of one cut and draws them: a fold, a stand under it, a raised edge and its shadow.
  function fold(i, name, colour, opt = {}) {
    const g = neckGirth(i);
    if (!cutCache.has(g)) cutCache.set(g, cuts(g));
    const cut = cutCache.get(g)[name], n = cut.roll.length - 1, pad = opt.pad ?? .02;
    const edgeColour = tint(colour, .9), shadow = tint(opt.under || colour, .6);
    for (const k of [-1, 1]) {
      const key = `${name}|${g}|${k}|${pad}`, side = p => [p[0] * k, p[1], p[2]];
      const roll = t => (cut.smooth ? spline : along)(cut.roll, t);
      const at = (u, v, lift = pad) => {
        const r = roll(u), e = along(cut.edge, u), [out, up] = along(cut.out, u);
        const c = [r[0], 0, r[2] + .035], l = Math.hypot(c[0], c[2]) || 1;
        const mid = r.map((x, j) => x + (e[j] - x) * .28 + (j === 1 ? up : c[j] / l * out));
        const end = outside(e, lift);
        const p = r.map((x, j) => (1 - v) * (1 - v) * x + 2 * v * (1 - v) * mid[j] + v * v * end[j]);
        return side(outside(p, lift));
      };
      const shaped = (id, point, nu, nv) => {
        if (!cloth.has(id)) {
          const grid = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => point(i / nu, j / nv)));
          cloth.set(id, mesh((u, v) => {
            const i = Math.round(u * nu), j = Math.round(v * nv);
            const du = sub(grid[Math.min(nu, i + 1)][j], grid[Math.max(0, i - 1)][j]), dv = sub(grid[i][Math.min(nv, j + 1)], grid[i][Math.max(0, j - 1)]);
            const normal = unit(cross(du, dv)), way = dot(normal, sub(grid[i][j], CORE)) < 0 ? -1 : 1;
            return [grid[i][j], normal.map(x => x * way)];
          }, nu, nv));
        }
        return cloth.get(id);
      };
      // the slip moves a camouflage pattern, so the collar reads as its own piece of cloth
      const slip = { slip: [.23 * k, .31, .17] };
      draw(shaped(`leaf|${key}`, at, n * 7, cut.nv || 10), colour, [0, 0, 0], [1, 1, 1], 0, 0, .08, slip);
      if (cut.stand) {
        const standing = (u, v) => {
          const t = u * cut.stand / n, r = roll(t), c = [r[0], r[2] + .035], l = Math.hypot(...c) || 1;
          const base = [c[0] / l * .226 * g, .015, -.035 + c[1] / l * .226 * g];
          return side(base.map((x, j) => x + (r[j] - x) * v));
        };
        draw(shaped(`stand|${key}`, standing, cut.stand * 7, 3), colour, [0, 0, 0], [1, 1, 1], 0, 0, .08, slip);
      }
      const trace = (point, count) => Array.from({ length: count + 1 }, (_, j) => point(j / count));
      if (!cutCache.has(key)) {
        const outer = trace(t => [...at(t, 1), .0048], n * 4), end = trace(t => [...at(1, 1 - t), .0045], 5).slice(1);
        cutCache.set(key, {
          rim: [...outer, ...end],
          turn: trace(t => [...at(t, 0), .0062], n * 4),
          shade: trace(t => [...at(1.03, 1 - t, .004), .0058], 5),
        });
      }
      const lines = cutCache.get(key);
      draw(shaped(`shade|${key}`, (u, t) => at(u, 1 + t * (cut.cast ?? .11), .005), n * 7, 2), shadow, [0, 0, 0], [1, 1, 1], 0, 0, .02);
      sweep(shadow, lines.shade, .02, {});
      sweep(edgeColour, lines.rim, .08, slip);
      sweep(colour, lines.turn, .08, slip);
      (opt.stripes || []).forEach((v, m) => { // flat tape sewn parallel to the edge
        draw(shaped(`stripe${m}|${key}`, (u, t) => at(u, v + t * .05, pad + .005), n * 7, 2), '#f0ede4', [0, 0, 0], [1, 1, 1], 0, 0, .08, { pattern: 0 });
      });
    }
  }
  // ---- tailoring ----
  // Points along a straight run, close enough together that stitching stays on the curve of the chest.
  const run = (a, b, n = 5) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  const path = (...pts) => pts.slice(1).flatMap((p, i) => run(pts[i], p).slice(i ? 1 : 0));
  // A strip of the same cloth sewn on top, with a row of stitching down each side.
  function placket(shirt, y0, y1, half = .036) {
    panel(tint(shirt, 1.05), [[-half, y0], [-half, (y0 + y1) / 2], [-half, y1]], [[half, y0], [half, (y0 + y1) / 2], [half, y1]], .011, { slip: [.11, .07, .2] });
    for (const k of [-1, 1]) thread(tint(shirt, .6), run([k * half, y0], [k * half, y1], 9), .0032, .012);
  }
  // A patch pocket: the bag stitched on, and a flap over its mouth with the shadow it casts.
  // at: which side (-1 or 1), top of the flap, centre and half width; tilt lifts the outer end.
  function pocket(shirt, k, o) {
    const { top, x = .29, w = .135, deep = .25, flap = .075, point = 0, tilt = 0, button, pleat } = o;
    const dark = tint(shirt, .55), stitch = tint(shirt, .66);
    const P = (dx, dy) => [k * (x + dx), top + dy + tilt * dx / w / 2];
    const slip = { slip: [.19 * k, .29, .13] };
    panel(tint(shirt, .98), [P(-w, -flap * .6), P(0, -flap * .6), P(w, -flap * .6)], [P(-w, -deep), P(0, -deep), P(w, -deep)], .016, slip);
    thread(dark, path(P(-w, -flap), P(-w, -deep + .012), P(-w + .018, -deep), P(w - .018, -deep), P(w, -deep + .012), P(w, -flap)), .0085, .01);
    thread(tint(shirt, 1.14), run(P(-w + .006, -flap - .006), P(-w + .006, -deep + .02)), .0035, .019);
    thread(stitch, path(P(-w + .022, -flap), P(-w + .022, -deep + .024), P(w - .022, -deep + .024), P(w - .022, -flap)), .0026, .019);
    if (pleat) for (const [dx, c] of [[-.012, dark], [.012, tint(shirt, 1.18)]]) thread(c, run(P(dx, -flap - point - .01), P(dx, -deep + .02)), .0042, .019);
    const W = w + .009;
    panel(tint(shirt, 1.09), [P(-W, 0), P(0, 0), P(W, 0)], [P(-W, -flap), P(0, -flap - point), P(W, -flap)], .032, slip);
    thread(tint(shirt, .42), path(P(-W, -flap - .009), P(0, -flap - point - .009), P(W, -flap - .009)), .01, .02);
    thread(tint(shirt, 1.2), path(P(-W, -flap + .002), P(0, -flap - point + .002), P(W, -flap + .002)), .0042, .033);
    thread(stitch, path(P(-W + .014, -flap + .018), P(0, -flap - point + .02), P(W - .014, -flap + .018)), .0024, .035);
    thread(dark, run(P(-W, .003), P(W, .003)), .0045, .028);
    if (button) stud(button, P(0, 0)[0], top - flap - point * .45, .017, .036, .35);
  }
  // A slit pocket with a narrow lip, as on a dress coat.
  function welt(cloth, a, b) {
    thread(tint(cloth, 1.18), run(a, b), .009, .012);
    thread(tint(cloth, .5), run([a[0], a[1] + .011], [b[0], b[1] + .011]), .004, .016);
  }
  // The seam where each sleeve is set into the body.
  function armholes(shirt) {
    for (const k of [-1, 1]) {
      const dir = unit([.28, -.12, .005]), over = [-dir[1], dir[0], 0], c = [.55, -.306, -.038];
      sweep(tint(shirt, .62), Array.from({ length: 13 }, (_, n) => {
        const a = -.55 + n * .26, r = .2;
        const p = c.map((v, j) => v + r * (Math.cos(a) * over[j] + (j === 2 ? Math.sin(a) : 0)));
        return [k * p[0], p[1], p[2], .0045];
      }), .02, {});
    }
  }
  // A strap along the top of each shoulder, buttoned at the neck end.
  function shoulderStraps(shirt, button) {
    const top = x => x < .35 ? .085 + (x - .12) / .23 * -.06 : .025 + (x - .35) / .25 * -.135;
    for (const k of [-1, 1]) {
      const strap = surfaceOf(`strap${k}`, (u, v) => { const x = .25 + .27 * u, z = -.07 + (v - .5) * .13; return [k * x, top(x) + .014 - (v - .5) ** 2 * .02, z]; }, 8, 4);
      draw(strap, tint(shirt, 1.12), [0, 0, 0]);
      draw('ball', button, [k * .29, top(.29) + .03, -.07], [.024, .014, .024], 0, 0, .7, { pattern: 0 });
    }
  }
  // Belt and buckle round the waist.
  function belt(colour, metal) {
    draw('tube', colour, [0, -1.22, 0], [.578, .095, .348], 0, 0, .25);
    draw('plane', metal, [0, -1.22, .354], [.15, 1, .09], Math.PI / 2, 0, .9, { pattern: 0 });
    draw('plane', tint(metal, .62), [0, -1.22, .357], [.095, 1, .05], Math.PI / 2, 0, .9, { pattern: 0 });
  }

  // Everything sewn, buttoned and pinned on over the torso.
  function dress(i, shirt, arms) {
    const u = UNIFORMS[i] || UNIFORMS[0], cloth2 = weave(u);
    const stitch = tint(shirt, .6), lapel = tint(shirt, 1.1);
    const army = u.camo === 'ocp', marine = u.camo === 'marpat';
    // What shows inside an open collar, up to the neck: a T-shirt, or a shirt.
    const vee = (depth, colour) => draw(surfaceOf(`vee${depth}`, (u, v) => {
      const [x0, y0] = along([[-.17, -.015], [-.09, .052], [.09, .052], [.17, -.015]], u), x1 = -.006 + .012 * u, y = y0 + (depth - y0) * v, x = x0 + (x1 - x0) * v;
      return [x, y, front(x, y) + .008];
    }, 20, 36), colour, [0, 0, 0]);
    // The rolled neck of a T-shirt or sweater.
    const crew = (colour, y, r = .012) => sweep(colour, [-100, -65, -32, 0, 32, 65, 100].map(deg => {
      const a = deg * Math.PI / 180, g = neckGirth(i), up = y + .022 * (1 - Math.cos(a));
      return [Math.sin(a) * .229 * g, up, -.035 + Math.cos(a) * .229 * g, r];
    }), .05, {});
    const knot = (colour, y) => draw('ball', colour, [0, y, front(0, y) + .022], [.04, .052, .026], 0, 0, .2);
    // A pair of badges on the collar points.
    const collarPins = (tex, half, y0, y1) => { for (const k of [-1, 1]) flat(tex, k * .165 - half, k * .165 + half, y0, y1, .046); };
    fabric = cloth2;
    armholes(shirt);
    if (u.kind === 'combat') {
      const tee = army ? '#8a7752' : marine ? '#5f5338' : '#161f36';
      vee(-.19, tee); // T-shirt
      crew(tint(tee, .85), .046);
      fold(i, 'open', tint(shirt, 1.14));
      if (army) { // zip front with its covering flap
        placket(shirt, -.24, -1.3, .045);
        draw('ball', '#2a2820', [0, -.25, front(0, -.25) + .03], [.012, .03, .01], 0, 0, .5, { pattern: 0 });
      } else { // buttoned front
        placket(shirt, -.22, -1.3);
        for (const y of [-.32, -.53, -.74, -.95, -1.16]) stud(marine ? '#3a3624' : '#10182e', 0, y, .019, .022, .4);
      }
      for (const k of [-1, 1]) {
        pocket(shirt, k, { top: army ? -.525 : -.49, deep: .29, flap: .085, tilt: army ? .08 : marine ? .03 : 0, point: army ? 0 : .012, button: army ? null : marine ? '#3a3624' : '#10182e', pleat: !army && !marine });
      }
      thread(stitch, run([-.5, -1.3], [.5, -1.3], 12), .0045, .008); // hem
      if (u.name) {
        const [bg, ink] = army ? ['#a39c7a', '#17140c'] : marine ? ['#6d7450', '#101009'] : ['#111a30', '#eef0f4'];
        flat(tape(u.name, bg, ink), -.43, -.13, -.385, -.465, .022);
        flat(tape(u.branch, bg, ink), .13, .43, -.385, -.465, .022);
      }
      if (u.badge) flat(combatBadge(u.badge), .2, .4, -.285, -.375, .026);
      if (u.chest) {
        panel('#a39c7a', [[-.062, -.52], [.062, -.52]], [[-.062, -.66], [.062, -.66]], .022, { pattern: 1 });
        flat(rankArt(u.chest), -.055, .055, -.535, -.65, .03);
      }
      if (marine) flat(globeAnchor('#15150e'), .235, .345, -.6, -.71, .034);
      if (u.collar === 'chevrons') collarPins(rankArt('gunny'), .047, -.14, -.236);
      if (u.collar === 'eagle') collarPins(birdDevice(), .044, -.145, -.233);
      if (!u.camo) belt('#0d0f14', '#3b3e46'); // the Coast Guard blouse tucks in
    } else if (u.kind === 'service') {
      const button = tint(shirt, .72);
      if (u.tie) {
        panel(u.tie, [[-.026, -.05], [-.048, -.6], [-.004, -.68]], [[.026, -.05], [.048, -.6], [.004, -.68]], .016);
        fold(i, 'closed', lapel);
        knot(u.tie, -.028);
        thread('#d6b056', run([-.05, -.44], [.05, -.44]), .0075, .026, .9); // tie clasp
        placket(shirt, -.7, -1.19);
      } else {
        vee(-.19, '#eeebe2');
        crew('#dedace', .046);
        fold(i, 'open', lapel);
        placket(shirt, -.22, -1.19);
      }
      for (const y of u.tie ? [-.78, -.93, -1.08] : [-.33, -.51, -.69, -.87, -1.05]) stud(button, 0, y, .019, .022, .5);
      for (const k of [-1, 1]) {
        pocket(shirt, k, { top: -.53, deep: .27, point: .032, button, pleat: true });
        for (const [y0, y1] of [[-.22, -.52], [-.83, -1.16]]) thread(tint(shirt, 1.2), run([k * .29, y0], [k * .29, y1], 6), .0032, .008); // pressed creases
      }
      if (u.anchors) collarPins(chiefAnchor(), .045, -.14, -.235);
      if (u.ribbons) flat(ribbons(), .18, .4, -.415, -.52, .024);
      belt(u.belt, '#d6b056');
    } else if (u.kind === 'jacket') {
      const agsu = !!u.agsu;
      panel(u.under, [[-.09, .052], [-.19, -.04], [-.1, -.3], [-.004, -.645]], [[.09, .052], [.19, -.04], [.1, -.3], [.004, -.645]], .006, { pattern: 1 });
      panel(u.tie, [[-.026, -.06], [-.046, -.5], [-.004, -.6]], [[.026, -.06], [.046, -.5], [.004, -.6]], .014);
      fold(i, 'shirt', tint(u.under, .97), { pad: .012 });
      knot(u.tie, -.038);
      fold(i, 'jacket', lapel, { pad: .022, under: shirt });
      fold(i, 'lapel', lapel, { pad: .022, under: shirt });
      thread(stitch, u.double ? path([.06, -.63], [.19, -.75], [.2, -1.16]) : path([.004, -.64], [.02, -.72], [.02, -1.16]), .0055, .014);
      const ys = agsu ? [-.68, -.82, -.96, -1.09] : [-.73, -.9, -1.07];
      for (const y of ys) for (const x of u.double ? [-.13, .13] : [-.015]) stud(u.metal, x, y, agsu ? .027 : .03, .022);
      if (agsu) {
        shoulderStraps(shirt, u.metal);
        for (const k of [-1, 1]) pocket(shirt, k, { top: -.56, x: .3, w: .125, deep: .27, point: .025, button: u.metal, pleat: true });
        flat(disc('us', u.metal), -.212, -.138, -.25, -.322, .052);
        flat(disc('branch', u.metal), .138, .212, -.25, -.322, .052);
        belt(tint(shirt, .9), u.metal); // the coat's own belt
      } else if (!u.double) { // the Air Force coat: a slit breast pocket and two flaps at the waist
        welt(shirt, [.19, -.53], [.41, -.53]);
        for (const k of [-1, 1]) pocket(shirt, k, { top: -.93, x: .3, w: .125, deep: .1 });
        for (const k of [-1, 1]) flat(disc('us', u.metal), k * .175 - .037, k * .175 + .037, -.25, -.322, .052);
      } else { // a naval officer's blues carry no collar brass
        welt(shirt, [.19, -.535], [.41, -.535]);
      }
      if (u.name) flat(agsu ? plate(u.name, '#3b2a1c', '#c9bb9c') : plate(u.name, '#cdd2d8', '#1b2a52'), -.41, -.19, -.455, -.512, .024);
      if (u.ribbons) flat(ribbons(), .19, .41, -.415, -.515, .03);
    } else if (u.kind === 'jumper') {
      vee(-.37, '#eeeae0');
      crew('#e2ded3', .046);
      for (const k of [-1, 1]) panel('#08090d', [[k * .02, -.45], [k * .06, -.56], [k * .085, -.72]], [[k * .002, -.45], [k * .008, -.55], [k * .018, -.75]], .026, { pattern: 1 }); // neckerchief ends
      fold(i, 'sailor', lapel, { stripes: [.64, .75, .86] }); // the big square collar with its three stripes
      draw('ball', '#08090d', [0, -.43, front(0, -.43) + .045], [.055, .044, .032], 0, 0, .3, { pattern: 1 });
      for (const k of [-1, 1]) draw('ball', '#10121a', [k * .045, -.437, front(k * .045, -.437) + .042], [.03, .026, .022], 0, 0, .3, { pattern: 1 });
      welt(shirt, [.19, -.575], [.42, -.575]); // breast pocket, ribbons over it
      thread(stitch, run([0, -.75], [0, -1.3], 8), .005);
      for (const k of [-1, 1]) thread(stitch, run([k * .47, -.62], [k * .46, -1.3], 8), .0045, .008); // side seams
      if (u.ribbons) flat(ribbons(), .2, .41, -.455, -.555, .024);
    } else if (u.kind === 'flight') {
      vee(-.19, '#4a4030');
      crew('#3a3224', .046);
      fold(i, 'open', lapel);
      panel(tint(shirt, .86), [[-.036, -.21], [-.036, -1.18]], [[.036, -.21], [.036, -1.18]], .01);
      thread('#b9bec2', run([0, -.21], [0, -1.18], 10), .0055, .018, .9);
      draw('ball', '#d8dde2', [0, -.26, front(0, -.26) + .034], [.016, .042, .012], 0, 0, .9, { pattern: 0 });
      for (const k of [-1, 1]) {
        // chest pockets, zipped on the slant
        thread(tint(shirt, .6), path([k * .1, -.54], [k * .1, -.83], [k * .44, -.83], [k * .44, -.54], [k * .1, -.54]), .004, .011);
        thread(tint(shirt, .5), run([k * .14, -.73], [k * .41, -.59]), .012, .01);
        thread('#b9bec2', run([k * .14, -.73], [k * .41, -.59]), .0034, .024, .9);
        stud('#d8dde2', k * .14, -.73, .015, .03);
        // waist tabs
        panel(tint(shirt, 1.1), [[k * .28, -1.14], [k * .5, -1.14]], [[k * .28, -1.23], [k * .5, -1.23]], .02);
        thread(tint(shirt, .55), path([k * .28, -1.14], [k * .28, -1.23], [k * .5, -1.23]), .0045, .02);
      }
      flat(wingsPatch(u.name), .12, .43, -.36, -.505, .022); // name on the left breast
      flat(roundPatch(), -.37, -.2, -.35, -.52, .022);      // squadron on the right
    } else { // peacoat
      vee(-.4, '#141824'); // sweater
      crew('#1b2131', .058, .022);
      fold(i, 'peacoat', tint(shirt, 1.3), { pad: .026, under: shirt });
      fold(i, 'broad', tint(shirt, 1.3), { pad: .022, under: shirt });
      for (const k of [-1, 1]) {
        welt(shirt, [k * .29, -.82], [k * .38, -1.04]); // hand-warmer pocket
        for (const y of [-.72, -.9, -1.08]) {
          stud('#10121a', k * .16, y, .046, .016, .7);
          flat(anchorButton(), k * .16 - .043, k * .16 + .043, y + .043, y - .043, .045);
        }
      }
      thread(stitch, path([.06, -.62], [.22, -.75], [.23, -1.18]), .006);
    }
    fabric = 0;
    for (const k of [-1, 1]) {
      const arm = arms[k], right = k < 0;
      const patch = (tex, y0, y1, turn, half) => sleeve(k, arm, tex, armAt(arm.rest, y0), armAt(arm.rest, y1), turn, half);
      // Soldiers and fliers wear patches; Marines and the Coast Guard do not.
      if (army) {
        patch(sleevePocket(), -.37, -.69, .95, .6);
        patch(right ? flag() : roundPatch(), -.44, right ? -.575 : -.62, 1, .42);
      }
      if (u.kind === 'flight') {
        patch(right ? roundPatch() : flag(true), -.43, right ? -.61 : -.57, 1, .44);
        if (!right) patch(pens(), -.62, -.74, .8, .34);
      }
      if (u.kind === 'jumper') {
        if (!right) patch(ratingArt(), -.43, -.71, .75, .5);
        sleeve(k, arm, cuffTapes(), .765, .862, 0, Math.PI, true);
      } else if (u.sleeve) patch(rankArt(u.sleeve), u.agsu && !right ? -.5 : -.47, u.agsu && !right ? -.71 : -.69, .75, .55);
      if (u.agsu && !right) {
        patch(roundPatch(), -.36, -.47, .85, .28);
        sleeve(k, arm, serviceStripes(), .71, .855, .55, .62, false, true);
      }
      if (u.stripes) { // a captain's four stripes, under the star of a line officer
        sleeve(k, arm, goldStripes(), .745, .865, .6, Math.PI, true);
        sleeve(k, arm, goldStar(), .655, .735, .6, .4, false, true);
      }
    }
  }

  function person(i, holding, act, blink, head) {
    const [, skin, hair, style, gear, face, shirt, glasses] = PEOPLE[i] || PEOPLE[0];
    const lip = tint(skin, .72), shade = tint(skin, .86), seam = tint(shirt, .84);
    // body, shoulders and collar
    const u = UNIFORMS[i] || UNIFORMS[0], older = [6, 7, 10].includes(i);
    fabric = weave(u);
    draw('torso', shirt, [0, 0, 0]);
    const L = .09;
    const HUG = .17, inward = holding ? HUG : 0; // hands come together under a fan of cards
    const arms = {};
    for (const k of [-1, 1]) {
      const x0 = v => k * (v - inward);
      // While the right hand sorts the cards its shape comes ready made, and the arm bends to follow it.
      const grip = k < 0 && act ? act.grip : null;
      // m() moves a point of the right arm toward the table; w is how much of the movement it takes.
      const shift = act && (k < 0 ? act.right : act.left), moving = !!grip || (!!act && shift.some(v => v !== 0));
      const m = (p, w = 1) => moving ? p.map((v, j) => j < 3 ? v + shift[j] * w : v) : p;
      const pinch = k < 0 && act && act.pinch; // thumb on top of the card, fingers under it
      const live = opt => (moving ? { ...opt, live: true } : opt); // a moving arm is rebuilt each frame
      const held = grip || (holding && (k > 0 || !act || act.keep) ? idle.hold(k) : null); // a hand on the fan
      fabric = weave(u);
      // Elbows hang by the waist, so the upper arm is as long as the forearm and hand.
      const armPath = (m, hug = inward) => [[k * .42, -.25, -.04, .2], [k * .7, -.37, -.035, .19], m([k * .785, -.73, -.015, .152], .08), m([k * .81, -1.11, .065, .128], .4),
        m([k * (.7 - hug * .35), -1.105, .27, .117], .62), m([k * (.545 - hug * .7), -1.05, .48, .099], .85), m([k * (.43 - hug), -1.11 + L, .65, .086])];
      const cuffPath = (m, hug = inward) => [m([k * (.46 - .92 * hug), -1.028, .606, .101], .94), m([k * (.427 - hug), -1.019, .655, .094])];
      const still = armPath(p => p), path = moving ? idle.bend(still, k, shift, grip ? grip.away : act.away || 0, grip ? undefined : [.85, -.12, .5]) : still; // reaching over the rim, the elbow lifts
      arms[k] = { path, rest: still, live: moving };
      // The pattern is always taken from the same pose, so it never shifts, whatever the arm is doing.
      sweep(shirt, arms[k].path, .08, live({ rest: armPath(p => p, HUG) }));
      const [fore, wrist] = path.slice(5), back = wrist.map((v, j) => (j < 3 ? v + (fore[j] - v) * .24 : .101));
      sweep(seam, moving ? [back, [wrist[0], wrist[1], wrist[2], .094]] : cuffPath(p => p), .08, live({ rest: cuffPath(p => p, HUG) })); // cuff
      // hand: palm, four fingers and a thumb
      const flesh = { pattern: 4 };
      draw('ball', skin, grip ? grip.palm : m([x0(.37), -1.128 + L, .74]), [.108, .056, .132], 0, grip ? grip.roll : k * .1, .08, flesh);
      for (let n = 0; n < 4; n++) {
        const x = x0(.295 + n * .05), tip = n === 0 || n === 3 ? .905 : .945;
        const finger = held ? held.fingers[n] : pinch
          ? [[x, -1.128 + L, .8, .032], [x, -1.173 + L, .88, .028], [x, -1.191 + L, .945, .022]]
          : [[x, -1.118 + L, .8, .032], [x - k * .006, -1.12 + L, .875, .029], [x - k * .016, -1.168 + L, tip, .022]];
        sweep(skin, grip ? finger : finger.map(p => m(p)), .08, live(flesh)); // a sorting hand is already in place
      }
      const thumb = held ? held.thumb : pinch
        ? [[x0(.34), -1.128 + L, .71, .05], [x0(.3), -1.103 + L, .82, .038], [x0(.29), -1.119 + L, .93, .026]]
        : [[x0(.34), -1.13 + L, .7, .05], [x0(.25), -1.14 + L, .755, .038], [x0(.2), -1.165 + L, .83, .028]];
      sweep(skin, grip ? thumb : thumb.map(p => m(p)), .08, live(flesh));
      sweep(shirt, SLOPE.map(([x, y, z, r]) => [k * x, y, z, r]), .08, {}); // slope from neck to shoulder
    }
    dress(i, shirt, arms);
    // wristwatch and fingernails
    // The watch goes round the right wrist, whichever way the forearm is pointing.
    const [elbowward, wrist] = arms[-1].path.slice(5), run = unit(sub(wrist, elbowward).slice(0, 3));
    const worn = wrist.slice(0, 3).map((v, n) => v - run[n] * .02), up = unit([-run[0] * run[1], 1 - run[1] * run[1], -run[2] * run[1]]);
    const lie = v => [Math.atan2(v[2], v[1]), -Math.asin(v[0])]; // the turn that stands a shape's height along v
    const dial = lift => worn.map((v, n) => v + up[n] * lift);
    draw('tube', '#15171a', worn, [.102, .058, .102], ...lie(run), .6);
    draw('ball', '#d9dde0', dial(.099), [.052, .018, .052], ...lie(up), 1);
    draw('ball', '#16202c', dial(.115), [.038, .01, .038], ...lie(up), .8);
    if (!holding && !act) for (const k of [-1, 1]) for (let n = 0; n < 4; n++) {
      const x = k * (.295 + n * .05), tip = n === 0 || n === 3 ? .905 : .945;
      draw('ball', tint(skin, 1.08), [x - k * .017, -1.147 + L, tip - .012], [.015, .006, .022], 0, 0, .5);
    }
    const lean = act ? act.nod : 0; // the head goes forward and down into a play
    const girth = neckGirth(i);
    sweep(tint(skin, .93), [[0, -.16, -.045, .235 * girth], [0, .02, -.035 + lean * .012, .22 * girth], [0, .16, -.025 + lean * .03, .205 * girth], [0, .34, .01 + lean * .045, .17]], .08, { pattern: 4, live: !!act && !act.keep });

    // head, scaled to natural adult proportions
    if (head) swivel(head, [0, .28, 0]);
    grow = { at: [0, .66, .03], k: [.67, .745, .725], dy: -.155 - lean * .015, dz: lean * .045 };
    const shape = headFor(i), map = faceTexture(i), flesh = { pattern: 4 };
    const at = (x, y, lift = 0) => { const p = facePoint(x, y, lift); return [p[0], p[1] + .66, p[2] + .03]; };
    draw(shape.head, '#ffffff', [0, .66, .03], [1, 1, 1], 0, 0, .1, { tex: map, pattern: 4 });
    const lensZ = at(.04, .062)[2] + .03;
    for (const k of [-1, 1]) {
      if (style !== 'long') {
      const ear = (x, y, z, r) => [k * (.467 + (x - .47) * .76), .652 + (y - .665) * 1.34, -.05 + (z + .05) * 1.2, r];
      const spot = (x, y, z) => ear(x, y, z).slice(0, 3);
      draw('ball', tint(skin, .9), spot(.47, .665, -.04), [.028, .148, .084], 0, k * -.1, .08, flesh);
      sweep(tint(skin, .92), [[.478, .62, .012, .017], [.496, .7, .028, .022], [.516, .765, -.01, .025], [.526, .74, -.075, .025],
        [.511, .665, -.1, .021], [.485, .59, -.062, .018], [.478, .555, -.028, .019]].map(p => ear(...p)), .08, flesh);
      draw('ball', tint(skin, .68), spot(.495, .66, -.028), [.012, .058, .033], 0, k * -.1, .05, flesh);
      draw('ball', tint(skin, .9), spot(.475, .562, -.022), [.022, .038, .03], 0, 0, .08, flesh);
      }
      // eye set back under the brow, with lids over it
      const [ex, ey, ez] = at(k * EYE_X, .062);
      const z = ez + .022, eye = eyeFor(i, k);
      // the eyes turn before the head does
      const glance = head && head.eyes ? [-head.eyes[0] * .34, head.eyes[1] * .3] : undefined;
      draw(eye.mesh, '#ffffff', [ex, ey, z], [1, 1, 1], 0, 0, .25, { tex: eye.tex, pattern: 0, unlit: .2, glance });
      // a line that follows one edge of the eye, pushed out by up and forward
      const rim = (curve, up, fwd, radius, color, opt) => sweep(color, [-1.06, -.7, -.35, 0, .35, .7, 1.06].map(t => {
        const c = Math.max(-1, Math.min(1, t));
        return [ex + t * EYE_W, ey + curve(c, k) + up * (1 - c * c * .6), z + depth(c, k) + fwd, radius * (1 - c * c * .65)];
      }), .08, opt);
      draw('ball', '#a9615a', [ex - k * EYE_W * .86, ey - .006, z - .004], [.011, .009, .006], 0, 0, .5, { pattern: 0 }); // tear duct
      if (blink) {
        draw(eye.mesh, tint(skin, .96), [ex, ey, z + .006], [1.03, 1.05, 1], 0, 0, .08, flesh);
        rim(lower, .004, .014, .0048, '#24160e', { pattern: 0 }); // closed lashes
      }
      rim(upper, .012, 0, .0125, skin, flesh);                 // upper lid
      if (!blink) rim(upper, .001, .011, look.soft ? .0058 : .0042, '#1c110a', { pattern: 0 }); // lash line, thicker lashes on the women
      rim(lower, -.008, -.002, .0085, shade, flesh);            // lower lid
      if (look.hood) rim(upper, .03, -.006 + .006 * look.hood, .009 * look.hood, tint(skin, .97), flesh); // a heavy fold
      if (glasses) {
        draw('rim', '#2a2e33', [k * (EYE_X + .004), ey, lensZ], [.158, .104, .09], 0, 0, .9);
        const side = [.375, .43].map(x => { const [px, py, pz] = at(x * k, .065, .06); return [px, py, pz, .009]; });
        sweep('#2a2e33', [[k * .355, ey + .012, lensZ - .01, .009], ...side, [k * .535, ey + .01, .09, .009], [k * .52, ey - .02, -.05, .008]], .9);
      }
    }
    if (glasses) sweep('#2a2e33', [[-.05, .735, lensZ, .009], [0, .765, lensZ + .02, .009], [.05, .735, lensZ, .009]], .9);
    for (const [lock, colour, pattern, soft] of shape.locked) draw(lock, colour, [0, .66, .03], [1, 1, 1], 0, 0, .1, { pattern, soft });
    // headgear
    if (gear === 'patrol') {
      const cap = capFor(i), at = [0, .66, .03], opt = { pattern: 0 }, cut = { slip: [.061, 0, .023] }; // keeps a patch edge off the middle
      fabric = weave(u);
      draw(cap.wall, shirt, at, [1, 1, 1], 0, 0, .08, cut);
      draw(cap.crown, tint(shirt, 1.06), at, [1, 1, 1], 0, 0, .08, cut);
      draw(cap.over, tint(shirt, .9), at, [1, 1, 1], 0, 0, .1);
      draw(cap.under, tint(shirt, .6), at, [1, 1, 1], 0, 0, .05);
      for (const line of [cap.band, cap.seam, cap.lip]) sweep(tint(shirt, .8), line, .08);
      // worn on the front of the cap: a Marine's emblem, a soldier's rank
      const badgeArt = u.camo === 'marpat' ? globeAnchor('#12120c') : u.chest ? rankArt(u.chest) : null;
      if (badgeArt) draw('plane', '#ffffff', cap.badge, [.14, 1, .12], cap.lean, 0, .08, { tex: badgeArt, ...opt, unlit: .2 });
      fabric = 0;
    } else if (gear === 'peaked') {
      draw('tube', '#10131d', [0, 1.11, 0], [.52, .11, .535]); draw('tube', '#d6b056', [0, 1.1, 0], [.527, .035, .542], 0, 0, .7);
      draw('tube', '#efede6', [0, 1.21, -.01], [.57, .1, .585]); draw('cap', '#f6f4ee', [0, 1.26, -.01], [.6, .16, .615]);
      draw('ball', '#0b0d12', [0, 1.05, .46], [.37, .032, .27], .2, 0, .8);
      draw('ball', '#e0b84c', [0, 1.17, .54], [.085, .075, .025], 0, 0, .9);
    } else if (gear === 'sailor') {
      draw('tube', '#f4f4f0', [0, 1.17, 0], [.525, .2, .545], -.1); draw('cap', '#f4f4f0', [0, 1.27, -.01], [.525, .16, .545], -.1);
      draw('tube', '#dcdcd6', [0, 1.085, .008], [.548, .085, .568], -.1);
    } else if (gear === 'campaign') {
      draw('ball', '#77603b', [0, 1.09, 0], [.86, .045, .82]); draw('cap', '#8a6f45', [0, 1.1, 0], [.525, .52, .545]);
      draw('tube', '#3f321d', [0, 1.15, 0], [.53, .08, .55]);
    } else if (gear === 'flight') {
      draw('tube', '#14161c', [0, 1.085, 0], [.555, .095, .582], 0, -.1); draw('cap', '#2c4166', [.01, 1.11, 0], [.565, .37, .59], 0, -.1); draw('ball', '#e0b84c', [-.33, 1.2, .43], [.05, .05, .03], 0, 0, .9);
    } else if (gear === 'ball') {
      draw('cap', '#20262e', [0, 1.02, 0], [.54, .38, .54]); draw('ball', '#11151a', [0, 1.055, .46], [.35, .05, .3], .08);
      draw('ball', '#e0b84c', [0, 1.205, .483], [.062, .062, .024], -.5, 0, .9);
    } else if (gear === 'headset') {
      sweep('#1d1f22', [[-.55, .68, 0, .032], [-.54, 1.02, 0, .032], [-.34, 1.3, 0, .032], [0, 1.39, 0, .032], [.34, 1.3, 0, .032], [.54, 1.02, 0, .032], [.55, .68, 0, .032]], .5);
      for (const k of [-1, 1]) draw('ball', '#2b2e33', [k * .55, .66, 0], [.13, .21, .18], 0, 0, .6);
      sweep('#1d1f22', [[-.57, .57, .05, .018], [-.52, .44, .35, .018], [-.37, .37, .56, .018], [-.21, .35, .62, .018]], .5); draw('ball', '#111111', [-.18, .35, .625], [.06, .045, .045]);
    }
    grow = null;
    fabric = 0;
    if (head) swivel();
  }

  const drop = tex => gl.deleteTexture(tex);

  // A shape turned on a lathe: profile is a list of [radius, height], from the inner or top end outward
  // and down. A picture on it runs round the shape across and follows the profile down.
  function lathe(profile, around = 128) {
    const n = profile.length - 1, run = [0];
    for (let i = 1; i <= n; i++) run.push(run[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
    const normals = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dr, dy) || 1;
      return [-dy / len, dr / len];
    });
    return mesh((u, v) => {
      const i = Math.round(v * n), a = -u * TAU, c = Math.cos(a), s = Math.sin(a), [radius, height] = profile[i], [out, up] = normals[i];
      return [[c * radius, height, s * radius], [c * out, up, s * out], [u, run[i] / run[n]]];
    }, around, n);
  }

  return { gl, draw, limb, sweep, place, setWorld, begin, texture, drop, person, unbend, mood, lamps, lathe };
}

// Head-and-shoulders picture for the avatar picker and lobby list.
const avatar3d = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 384;
  const r = renderer(canvas), cache = new Map();
  return i => {
    if (!r || r.gl.isContextLost()) return cache.get(i) || null;
    if (!cache.has(i)) {
      const k = 11;
      r.begin([k, 0, 0, 0, 0, k, 0, 0, 0, -.04 * k, -.2, -1, 0, -.46 * k, 0, 9], [0, 0, 1], [0, 0, 0, 0]);
      r.person(i);
      cache.set(i, canvas.toDataURL());
    }
    return cache.get(i);
  };
})();
