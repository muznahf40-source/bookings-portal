/* The stage: one compact, built from code, on a clay backdrop, and the loose pigment that
   lifts out of its pans. Units are centimetres. Scroll drives everything; the only things
   on a timer are the change of look, the class clip and the slow drift of loose grains.
   Page content and layout are in home.js; this file only draws. */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

/* Colours and typefaces are read from the tokens in css/world.css when the stage starts, so the page and the object change together. */
const C = { blazer: 0x3b2417, insert: '#281710', clay: 0xa8603c, gold: 0xe2bd74, tin: 0xd8c08c, ink: 0x23130c, label: '#c9a66a' };
const F = { display: 'sans-serif', text: 'sans-serif', mark: '500', strong: '500' };
const OPEN = 1.83;                       // lid angle when open, radians (about 105 degrees)

/* ------------------------------------------------------------------ small tools */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function rr(w, h, r, x = 0, y = 0, path = new THREE.Shape()) {
  const a = w / 2, b = h / 2; r = Math.min(r, a - .001, b - .001);
  path.moveTo(x - a + r, y - b); path.lineTo(x + a - r, y - b); path.absarc(x + a - r, y - b + r, r, -Math.PI / 2, 0, false);
  path.lineTo(x + a, y + b - r); path.absarc(x + a - r, y + b - r, r, 0, Math.PI / 2, false);
  path.lineTo(x - a + r, y + b); path.absarc(x - a + r, y + b - r, r, Math.PI / 2, Math.PI, false);
  path.lineTo(x - a, y - b + r); path.absarc(x - a + r, y - b + r, r, Math.PI, Math.PI * 1.5, false);
  return path;
}
/* A slab: the outline extruded upward with a small rounded edge. Occupies y 0..h; outline y runs toward -z. */
function slab(shape, h, bev, segs = 5, curve = 28) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * bev, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: segs, curveSegments: curve });
  g.translate(0, 0, bev); g.rotateX(-Math.PI / 2);
  g = toCreasedNormals(g, .2);
  return g;
}
function unitUV(g, w, h) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function lum(c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, a = new Float32Array(c.width * c.height); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255; return a; }
function blur(a, w, h, r, passes = 2) {
  const t = new Float32Array(a.length), n = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x <= r; x++) s += a[y * w + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
  }
  return a;
}
/* Height field (row 0 at the top) to a tangent-space normal map. */
function normalTex(H, w, h, k, aniso = 4) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const l = H[y * w + Math.max(0, x - 1)], r = H[y * w + Math.min(w - 1, x + 1)], u = H[Math.max(0, y - 1) * w + x], dn = H[Math.min(h - 1, y + 1) * w + x];
    let nx = (l - r) * k, ny = (dn - u) * k, nz = 1; const m = 1 / Math.hypot(nx, ny, nz);
    const o = ((h - 1 - y) * w + x) * 4;
    d[o] = (nx * m * .5 + .5) * 255; d[o + 1] = (ny * m * .5 + .5) * 255; d[o + 2] = (nz * m * .5 + .5) * 255; d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}

/* The tiny mark pressed into each pan. */
function drawMark(g, kind, cx, cy, s) {
  g.lineWidth = s * .085; g.lineCap = 'round'; g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#fff';
  if (kind === 'm' || kind === 'hi') { g.font = `${F.mark} ${s * 1.6}px ${F.display}`; g.textAlign = 'center'; g.fillText(kind === 'm' ? 'm.' : 'hi.', cx, cy + s * .45); return; }
  if (kind === 'star') { g.beginPath(); for (let k = 0; k <= 4; k++) { const a = k * Math.PI / 2 - Math.PI / 2, r = k % 2 ? s * .62 : s * .95, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; k ? g.quadraticCurveTo(cx, cy, x, y) : g.moveTo(x, y); } g.fill(); return; }
  if (kind === 'wave') { for (let j = -1; j <= 1; j++) { g.beginPath(); for (let i = 0; i <= 40; i++) { const x = cx + (i / 40 - .5) * s * 2, y = cy + j * s * .42 + Math.sin(i / 40 * Math.PI * 3) * s * .15; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } return; }
  if (kind === 'ring') { g.beginPath(); g.arc(cx, cy + s * .2, s * .55, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx, cy - s * .95); g.lineTo(cx + s * .24, cy - s * .62); g.lineTo(cx, cy - s * .32); g.lineTo(cx - s * .24, cy - s * .62); g.closePath(); g.fill(); return; }
  if (kind === 'book') { for (const d of [-1, 1]) { g.beginPath(); g.moveTo(cx, cy - s * .38); g.quadraticCurveTo(cx + d * s * .45, cy - s * .7, cx + d * s * .95, cy - s * .42); g.lineTo(cx + d * s * .95, cy + s * .4); g.quadraticCurveTo(cx + d * s * .45, cy + s * .12, cx, cy + s * .46); g.stroke(); } g.beginPath(); g.moveTo(cx, cy - s * .38); g.lineTo(cx, cy + s * .46); g.stroke(); return; }
  if (kind === 'brush') { g.save(); g.translate(cx, cy); g.rotate(-.65); g.lineWidth = s * .13; g.beginPath(); g.moveTo(-s * .95, 0); g.lineTo(s * .05, 0); g.stroke(); g.fillRect(s * .02, -s * .13, s * .26, s * .26); g.beginPath(); g.moveTo(s * .3, -s * .16); g.quadraticCurveTo(s * .75, -s * .42, s * 1.0, 0); g.quadraticCurveTo(s * .75, s * .42, s * .3, s * .16); g.closePath(); g.fill(); g.restore(); }
}

/* Pressed powder: a height field with a linen press, the mark, and a dip where a brush has been. */
function panMaps(sh, pw, pd, seed, aniso) {
  const w = 400, h = Math.max(96, Math.round(400 * pd / pw)), R = rng(seed);
  const cream = sh.finish === 'cream', matte = sh.finish === 'matte';
  const mc = mk(w, h), g = mc.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  drawMark(g, sh.mark, w / 2, h / 2, Math.min(w, h) * (pw / pd > 1.25 ? .2 : .17));
  const E = blur(lum(mc), w, h, 2, 2), H = new Float32Array(w * h);
  const dx0 = w * (.22 + .5 * R()), dy0 = h * (.34 + .34 * R()), rx = w * (.2 + .08 * R()) * Math.min(1, 1.3 * pd / pw + .2), ry = h * (.26 + .08 * R()), rot = (R() - .5) * 1.6, cs = Math.cos(rot), sn = Math.sin(rot);
  const col = new THREE.Color(sh.hex), cr = col.r, cg = col.g, cb = col.b;         // linear
  const cc = mk(w, h), cx2 = cc.getContext('2d'), img = cx2.createImageData(w, h), toS = v => 255 * Math.pow(clamp(v), 1 / 2.2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, ex = x - dx0, ey = y - dy0, ux = (ex * cs + ey * sn) / rx, uy = (-ex * sn + ey * cs) / ry;
    const dip = Math.exp(-(ux * ux + uy * uy) * 1.5), n = R() - .5;
    const drag = Math.sin(uy * 15 + Math.sin(ux * 2.2) * 2.4 + n * .7) * dip;      // bristle tracks left in the dip
    const edge = Math.min(x, y, w - 1 - x, h - 1 - y), lip = clamp(1 - edge / 9);  // the pressed edge rolls down to the tin
    if (cream) H[i] = Math.sin(x * .021 + Math.sin(y * .028) * 2.2) * .9 + Math.sin(y * .05 + x * .013) * .35 - dip * 4.2 + drag * .5 - E[i] * .5 * (1 - dip) - lip * lip * 1.2;
    else H[i] = (Math.sin(x * 1.25) * Math.sin(y * 1.25) * .026 - E[i] * .62) * (1 - .93 * dip) - dip * 2.6 + drag * .09 + n * (matte ? .07 : .04) - lip * lip * .8;
    const f = 1 + .2 * dip * (.6 + .4 * drag) - .2 * E[i] * (1 - dip) + n * .05 - .16 * lip, chalk = .05 * dip;
    img.data[i * 4] = toS(cr * f + chalk); img.data[i * 4 + 1] = toS(cg * f + chalk); img.data[i * 4 + 2] = toS(cb * f + chalk); img.data[i * 4 + 3] = 255;
  }
  if (cream) blur(H, w, h, 3, 2);
  cx2.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = aniso;
  return { map, normal: normalTex(H, w, h, cream ? 2.2 : 5.5, aniso) };
}

/* ------------------------------------------------------------------ shaders shared by the swatch and the pigment */
const NOISE = /* glsl */`
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float n1(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 x){ vec2 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y); }
/* One pass of the brush. q.x runs along the sweep, q.y across it. Returns coverage, how far the pigment has thinned to a window, bristle tone, load. */
vec4 pass(vec2 q, float P, float sd, float vc0, float hw0, float u0, float u1){
  float uu = (q.x-u0)/(u1-u0);
  float vc = vc0 + (n1(uu*2.1+sd)-.5)*.07 + .03*sin(uu*3.1416+sd);
  float press = mix(.62,1.,smoothstep(0.,.2,uu)) * (1.-.38*smoothstep(.55,1.,uu));
  float hw = hw0*press*(.95+.08*n1(uu*3.7+sd*1.3));
  float dv = (q.y-vc)/hw, ad = abs(dv);
  float bc = dv*30.*hw0/.45;
  float s1 = n1(bc+sd*3.1);                    /* clumps of bristles */
  float s2 = n1(bc*4.7+sd*5.7);                /* single bristles */
  float s3 = n2(vec2(uu*11., bc*3.+sd));       /* skips along the stroke */
  float s4 = n2(vec2(uu*9., bc*7.+sd*2.));     /* the hairy fringe */
  float edge = 1.-smoothstep(.9,1.,ad+(s1-.5)*.07+(s2-.5)*.06+(s3-.5)*.06+(s4-.5)*.07);
  float st = .03+.085*dv*dv+s1*.05+s2*.02;     /* where the brush lands: a rounded, ragged start */
  float aS = smoothstep(st,st+.008,uu);
  float head = P*1.34-.06;
  float lead = head-s1*.1-s2*.05-.16*dv*dv;
  float aH = 1.-smoothstep(lead-.006,lead+.002,uu);
  float endU = .99-.1*dv*dv;                    /* the tail: pigment runs out bristle by bristle */
  float thin = smoothstep(endU-.27,endU,uu);
  float thr = clamp(.2+.6*s1+.26*(s2-.5)+.34*(s3-.5), .13, .94);
  float aT = 1.-smoothstep(thr-.14,thr+.08,thin);
  float c = edge*aS*aH*aT;
  c *= 1.-.8*smoothstep(.8,.96,s2)*smoothstep(.5,.85,s3)*smoothstep(.76,.92,uu);
  float load = 1.-.75*smoothstep(.1,1.,uu);     /* how much pigment is still on the brush */
  return vec4(c, c*smoothstep(.03,.3,head-uu)*smoothstep(.04,.17,uu), .58*s1+.42*s2, load);
}
/* The swatch: one broad pass, then a second, shorter one laid half over it, the way a shade is swatched. */
vec4 stroke(vec2 q, float P, float sd, float two){
  vec4 r = vec4(0.);
  if(two<.5) r = pass(q, P, sd, .5, .47, 0., 1.);
  else {
    q = (q-.5)*mat2(.9986,-.052,.052,.9986)+.5;
    vec4 a = pass(q, clamp(P/.64,0.,1.), sd, .40, .37, 0., 1.);
    vec4 b = pass(q, clamp((P-.42)/.58,0.,1.), sd+9.1, .68, .29, .07, .9);
    float k = b.x/(a.x+b.x+.0001);
    r = vec4(max(a.x,b.x), max(a.y,b.y), mix(a.z,b.z,k), mix(a.w,b.w,k));
  }
  return r;
}
/* The portrait: a soft block of pressed powder with a loose edge. g is a per-grain random. */
float pmask(vec2 p, float g, float sd){
  vec2 e = abs(p-.5)*2.;
  float r = pow(pow(e.x,2.25)+pow(e.y,2.25), 1./2.25);
  return 1.-smoothstep(.74, 1., r + (n2(p*4.+sd)-.5)*.3 + (n2(p*17.+sd)-.5)*.12 + (g-.5)*.2);
}
/* Which grain leaves first when the pigment goes: 0 tapped off (falls, no order), 1 blown (from one side), 2 swept away (round, like a hand of a clock) */
float order(vec2 p, float g, float leave){
  float r = .15+.6*(atan(p.x-.5, p.y-.5)/6.2832+.5)+.25*g;
  if(leave<.5) r = .25+.5*g+.25*(1.-p.y);
  else if(leave<1.5) r = .15+.6*p.x+.25*g;
  return r;
}`;

const STROKE_FRAG = /* glsl */`
uniform sampler2D tA, tB; uniform vec4 uCA, uCB; uniform vec3 uPig, uSpk;
uniform float uP, uP2, uOut, uLeave, uAxis, uSeed, uPhoto, uFinish, uTime, uTwo, uShape; uniform vec2 uPtr;
varying vec2 vUv;
${NOISE}
vec3 lay(vec4 a, vec3 photo, vec2 q, float gate){
  vec3 pig = uPig*(.74+.42*a.z)*(.9+.2*a.w);
  if(uFinish>.5 && uFinish<1.5){ vec2 g=floor(gl_FragCoord.xy/1.6); float r=h2(g+uSeed); pig += uSpk*step(.972,r)*(.35+.65*abs(sin(r*90.+uTime*1.3+uPtr.x*9.+uPtr.y*7.)))*1.1; pig *= 1.+.25*sin(q.y*9.+uPtr.x*3.); }
  if(uFinish>1.5){ pig += vec3(.5,.42,.4)*pow(a.z,5.)*.9 + vec3(.2)*(1.-smoothstep(0.,.4,abs(q.y-.36-.05*sin(q.x*5.))))*.35; }
  float win = a.y*smoothstep(.7,.97,a.x)*uPhoto*gate;
  return mix(pig, photo*(.9+.14*a.z)+pig*.035, win);
}
void main(){
  vec2 p = vUv;
  float grain = h2(floor(gl_FragCoord.xy/1.5));
  vec2 par = uPtr*.006;
  vec3 col; float al;
  if(uShape>.5){
    /* the photograph arrives grain by grain, the way powder builds coverage */
    vec3 c = texture2D(tA, uCA.xy+(p-.5)*uCA.zw+par).rgb;
    float g = grain*.6 + h2(floor(p*110.))*.4, lum = dot(c, vec3(.3,.59,.11));
    al = pmask(p, grain, uSeed) * smoothstep(0., .22, uP*1.5 - g*.75 - (1.-lum)*.25);
    col = c;
  } else {
    vec2 q = uAxis<.5 ? vec2(p.x, 1.-p.y) : vec2(1.-p.y, p.x);
    vec4 a = stroke(q, uP, uSeed, uTwo);
    /* changing the look: the first face goes back under pigment before the next one is uncovered */
    col = lay(a, texture2D(tA, uCA.xy+(p-.5)*uCA.zw+par).rgb, q, 1.-smoothstep(0.,.4,uP2));
    al = a.x;
    if(uP2>0.){ vec4 b = stroke(q, clamp(uP2/.72,0.,1.), uSeed+31., uTwo); col = mix(col, lay(b, texture2D(tB, uCB.xy+(p-.5)*uCB.zw+par).rgb, q, smoothstep(.72,1.,uP2)), b.x); al = max(al, b.x); }
  }
  /* leaving: it does not fade, it comes apart */
  al *= 1.-smoothstep(-.06, .06, uOut*1.25 - order(p, grain, uLeave));
  if(al<.004) discard;
  gl_FragColor = vec4(col, al);
  #include <colorspace_fragment>
}`;

/* Loose pigment. Every grain knows three places: at rest in its pan, in the object it gathers into (or a loose cloud),
   and where it lands (the stroke, or the portrait). All motion is here, in the vertex shader. */
const PIG_VERT = /* glsl */`
attribute vec4 aNor; attribute vec4 aCol; attribute vec4 aSeed;
uniform mat4 uVP; uniform vec3 uPanC, uPig, uLight; uniform vec2 uPanS, uObjC, uPtr; uniform vec4 uRect, uCA;
uniform float uG, uT, uX, uHasObj, uShow, uLeave, uAxis, uSeed, uTwo, uObjS, uAsp, uPx, uTime, uGone, uKeep, uSizeK, uFlat, uSpin; uniform vec3 uPush;
uniform sampler2D tA;
varying vec3 vCol; varying float vA;
${NOISE}
float ease(float t){ return t*t*t*(t*(t*6.-15.)+10.); }
float stag(float T, float d, float W){ return clamp(T*(1.+W)-d*W, 0., 1.); }
vec3 flow(vec3 p, float t){ return vec3(sin(p.y*2.3+t*.7)+.5*sin(p.z*3.1-t*.5+1.7), sin(p.z*2.1+t*.6+4.)+.5*sin(p.x*2.9+t*.4), sin(p.x*2.5-t*.8+2.)+.5*sin(p.y*3.3+t*.3+.5)); }
void main(){
  vec3 s3 = aSeed.xyz-.5;
  vec2 asp = vec2(1./uAsp, 1.);
  /* at rest: in the pan */
  vec3 w0 = uPanC + vec3(s3.x*uPanS.x*.78, .05, s3.y*uPanS.y*.78);
  vec4 c0 = uVP*vec4(w0, 1.); vec3 P0 = vec3(c0.xy/c0.w, 0.);
  if(uFlat>.5) P0 = vec3(uPanC.xy + s3.xy*uPanS, 0.);          /* in the still sections the pigment rests on the page, not in a pan */
  /* where it lands */
  vec2 q = aSeed.zw, pt = uRect.xy + q*uRect.zw;
  vec3 P2 = vec3(pt, 0.);
  float land = 1., dT = 0.; vec3 cT = uPig;
  if(uShow<.5){
    vec2 qs = uAxis<.5 ? vec2(q.x, 1.-q.y) : vec2(1.-q.y, q.x);
    land = stroke(qs, 1., uSeed, uTwo).x;
    dT = .75*qs.x + .25*aSeed.x;                                   /* swept on: it arrives along the stroke */
    if(land<.5){ P2.y -= (.03+.16*aSeed.x*aSeed.x)*(uAxis<.5?1.:.3); P2.x += s3.y*.03; }   /* fallout under the swatch */
  } else if(uShow<1.5){
    vec3 ph = texture2D(tA, uCA.xy+(q-.5)*uCA.zw).rgb; float lum = dot(ph, vec3(.3,.59,.11));
    land = pmask(q, aSeed.x, uSeed) * step(aSeed.y*.75, .12+lum);   /* more light, more powder */
    cT = mix(ph*1.5, uPig*(.6+lum), .2);
    dT = .7*clamp(length(q-.5)*1.5,0.,1.) + .3*aSeed.x;            /* pressed on: the centre first */
    if(land<.5){ P2.xy = pt + normalize(q-.5+.001)*(.02+.1*aSeed.x)*asp; }
  } else { dT = aSeed.x; }
  /* the object it gathers into, or a loose cloud on the way */
  vec3 P1 = vec3(0.); vec3 n = normalize(vec3(s3.xy*1.6, .8)); float gloss = .15; vec3 cO = uPig*(.8+.5*aSeed.y);
  if(uHasObj>.5){
    vec3 op = position, on = aNor.xyz; float cs = cos(uSpin), sn = sin(uSpin);       /* the object can turn slowly on its own axis */
    op.xz = mat2(cs,-sn,sn,cs)*op.xz; on.xz = mat2(cs,-sn,sn,cs)*on.xz;
    P1 = vec3(uObjC + op.xy*uObjS*asp, -op.z*.06);
    n = normalize(on + s3*.25); gloss = aCol.a;
    cO = pow(aCol.rgb, vec3(2.2)) * mix(vec3(1.), uPig*1.5+.02, aNor.w);
  } else {
    vec2 mid = mix(P0.xy, uRect.xy+uRect.zw*.5, .32+.3*aSeed.w);
    P1 = vec3(mid + (s3.xy*vec2(.5,.42)*(.35+.9*aSeed.z) + vec2(0., .12))*asp*(.6+.4*uRect.w), 0.);
  }
  float t1 = stag(uG, .65*aSeed.w + .35*aSeed.x, 1.3), e1 = ease(t1), a1 = sin(3.14159*t1);
  float t2 = stag(uT, dT, 1.2), e2 = ease(t2), a2 = sin(3.14159*t2);
  float t3 = stag(uX, order(q, aSeed.y, uLeave), 1.1);
  if(uShow>1.5){ t2 = 0.; e2 = 0.; a2 = 0.; }
  vec3 p = mix(P0, P1, e1);
  p.xy += (vec2(s3.x*.5, .16+.2*aSeed.z)*a1 + flow(vec3(p.xy*3., aSeed.w*6.), uTime*.4).xy*.022*(a1+.1*e1*(1.-uHasObj)))*asp;   /* lifted: up and out of the pan */
  p = mix(p, P2, e2);
  p.xy += (vec2(-.05, .05*s3.y)*a2*(1.-step(.5,uShow)) + flow(vec3(p.xy*2.4, aSeed.z*5.), uTime*.4).xy*.03*a2)*asp;
  p.xy += flow(vec3(p.xy*5., aSeed.x*9.), uTime*.25).xy*.0016*asp;                      /* at rest the powder still breathes */
  /* leaving */
  float g3 = t3*t3;
  if(uLeave<.5) p.xy += vec2(s3.x*.25*t3, -g3*(1.1+aSeed.z) + .06*sin(t3*3.14159))*asp;                 /* tapped off: it falls */
  else if(uLeave<1.5) p.xy += (vec2(g3*(1.6+1.2*aSeed.z), .3*s3.y*t3 + .08*sin(q.y*9.+t3*6.)*t3))*asp*vec2(1.,1.);   /* blown: off to one side */
  else { vec2 c = uRect.xy+uRect.zw*.5, d = (p.xy-c)/asp; float a = -g3*(1.6+aSeed.z); d = mat2(cos(a),-sin(a),sin(a),cos(a))*d*(1.+g3*1.6); p.xy = c + d*asp; }   /* swept round and away */

  /* is this grain to be seen */
  float keep = step(1.-uKeep, aSeed.y);                           /* a few grains never settle into the picture */
  float settled = uShow<.5 ? smoothstep(.72, 1., t2) : uGone;
  float vis = smoothstep(0., .1, t1);
  float atT = step(.5, land);
  float keepF = atT>.5 ? keep : step(uShow>.5 ? .93 : .84, aSeed.y)*.35;          /* fallout: what misses the picture mostly drops away */
  if(atT<.5 && uShow>.5) settled = 1.;
  float resting = uShow>1.5 ? 1. : mix(1., max(keepF, 1.-settled), e2);
  vis *= resting;
  vis = max(vis, smoothstep(0., .12, t3)*atT) * (1.-smoothstep(.75, 1., t3));

  /* light: a soft key from the upper left and the pointer as a second lamp */
  vec3 V = vec3(0., 0., 1.), Lk = normalize(vec3(-.45, .7, .6)), Lp = normalize(vec3(uPtr.x*1.2, uPtr.y*1.2+.3, .9));
  float objness = e1*(1.-e2)*uHasObj;
  n = normalize(mix(vec3(s3.xy*1.6, .8), n, objness));
  float facing = mix(1., smoothstep(-.25, .35, n.z), objness);
  float dif = .34 + .5*max(dot(n,Lk),0.) + .3*max(dot(n,Lp),0.);
  float spec = pow(max(dot(n, normalize(Lp+V)),0.), 34.)*gloss*objness + pow(max(dot(n, normalize(Lk+V)),0.), 60.)*gloss*objness*.7;
  float flake = step(.94, aSeed.x) * pow(max(dot(normalize(n+s3*1.8), normalize(Lp+V)),0.), 40.);
  vec3 col = mix(mix(uPig*(.75+.5*aSeed.y), cO, objness), cT, e2*step(.5,uShow)*(1.-step(1.5,uShow)));
  col = col*dif*mix(1., .5+.5*facing, objness) + vec3(1.,.92,.78)*(spec*1.3 + flake*.5);
  vCol = col; vA = vis;
  float sz = uPx*uSizeK*(.55+.9*aSeed.z*aSeed.z)*(1.+.5*a1+.9*a2*step(.5,uShow)+flake*.6);
  { vec2 dp = (p.xy-uPush.xy)/asp; float dl = dot(dp,dp); p.xy += normalize(dp+vec2(.0001))*uPush.z*.07*exp(-dl*26.)*asp; }      /* the pointer disturbs loose pigment */
  gl_PointSize = max(sz, 1.2);
  gl_Position = vec4(p.xy, p.z, 1.);
}`;
const PIG_FRAG = /* glsl */`
varying vec3 vCol; varying float vA;
void main(){
  float d = length(gl_PointCoord-.5)*2.;
  float a = (1.-smoothstep(.55, 1., d))*vA;
  if(a<.03) discard;
  gl_FragColor = vec4(vCol, a);
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------ the objects the pigment gathers into
   (the powder brush, the lipstick and the jhumka from the loose-pigment study, rebuilt for this light) */
function makeForms(N, seed) {
  const rnd = rng(seed), gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * .866;
  const GOLD = [.9, .7, .36], CHAMP = [.97, .86, .64], PEARL = [1, .95, .88], COCOA = [.34, .2, .13], BLAZ = [.36, .22, .14], WHITE = [.96, .96, .96];
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (c, s) => [c[0] * s, c[1] * s, c[2] * s];
  const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const ramp = (st, t) => { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mixc(st[i - 1][1], st[i][1], sm(st[i - 1][0], st[i][0], t)); return st[st.length - 1][1]; };
  const form = () => ({ i: 0, pos: new Float32Array(N * 3), nor: new Int8Array(N * 4), col: new Uint8Array(N * 4) });
  const emitter = (f, m) => { const e = m ? m.elements : null; return (x, y, z, nx, ny, nz, c, gloss = 0, tint = 0) => {
    if (f.i >= N) return;
    if (e) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14], NX = e[0] * nx + e[4] * ny + e[8] * nz, NY = e[1] * nx + e[5] * ny + e[9] * nz, NZ = e[2] * nx + e[6] * ny + e[10] * nz; x = X; y = Y; z = Z; nx = NX; ny = NY; nz = NZ; }
    const i = f.i++, l = Math.hypot(nx, ny, nz) || 1, g = .82 + rnd() * .3;
    f.pos[i * 3] = x; f.pos[i * 3 + 1] = y; f.pos[i * 3 + 2] = z;
    f.nor[i * 4] = nx / l * 127; f.nor[i * 4 + 1] = ny / l * 127; f.nor[i * 4 + 2] = nz / l * 127; f.nor[i * 4 + 3] = tint * 127;
    f.col[i * 4] = clamp(c[0] * g) * 255; f.col[i * 4 + 1] = clamp(c[1] * g) * 255; f.col[i * 4 + 2] = clamp(c[2] * g) * 255; f.col[i * 4 + 3] = gloss * 255; }; };
  const M = () => new THREE.Matrix4(), pose = (...ms) => ms.reduce((a, b) => a.multiply(b), M());
  const T = (x, y, z) => M().makeTranslation(x, y, z), RX = a => M().makeRotationX(a), RY = a => M().makeRotationY(a), RZ = a => M().makeRotationZ(a), S = s => M().makeScale(s, s, s);
  let pause = null;           // set by the caller to build in slices: a function that returns a promise for the next idle moment
  function build(parts) { return pause ? buildSliced(parts) : buildNow(parts); }
  async function buildSliced(parts) {
    const f = form(), sum = parts.reduce((a, p) => a + p.w, 0);
    for (let j = 0; j < parts.length; j++) { const p = parts[j], k = j === parts.length - 1 ? N - f.i : Math.min(N - f.i, Math.round(N * p.w / sum)), stop = f.i + k; p.fn(k, f); f.i = Math.min(f.i, stop);
      while (f.i < stop) { const s = (rnd() * f.i) | 0, i = f.i++; f.pos.copyWithin(i * 3, s * 3, s * 3 + 3); f.nor.copyWithin(i * 4, s * 4, s * 4 + 4); f.col.copyWithin(i * 4, s * 4, s * 4 + 4); }
      await pause(); }
    const out = form(), idx = new Uint32Array(N); for (let i = 0; i < N; i++) idx[i] = i;
    for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    await pause();
    for (let i = 0; i < N; i++) { const s = idx[i]; out.pos.set(f.pos.subarray(s * 3, s * 3 + 3), i * 3); out.nor.set(f.nor.subarray(s * 4, s * 4 + 4), i * 4); out.col.set(f.col.subarray(s * 4, s * 4 + 4), i * 4); }
    return out;
  }
  function buildNow(parts) {     // weighted parts, then shuffled so any prefix of the grains is a fair sample
    const f = form(), sum = parts.reduce((a, p) => a + p.w, 0);
    parts.forEach((p, j) => { const k = j === parts.length - 1 ? N - f.i : Math.min(N - f.i, Math.round(N * p.w / sum)), stop = f.i + k; p.fn(k, f); f.i = Math.min(f.i, stop);
      while (f.i < stop) { const s = (rnd() * f.i) | 0, i = f.i++; f.pos.copyWithin(i * 3, s * 3, s * 3 + 3); f.nor.copyWithin(i * 4, s * 4, s * 4 + 4); f.col.copyWithin(i * 4, s * 4, s * 4 + 4); } });
    const out = form(), idx = new Uint32Array(N); for (let i = 0; i < N; i++) idx[i] = i;
    for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
    for (let i = 0; i < N; i++) { const s = idx[i]; out.pos.set(f.pos.subarray(s * 3, s * 3 + 3), i * 3); out.nor.set(f.nor.subarray(s * 4, s * 4 + 4), i * 4); out.col.set(f.col.subarray(s * 4, s * 4 + 4), i * 4); }
    return out;
  }
  function lathe(E, k, prof, o = {}) {
    const segs = []; let tot = 0;
    for (let i = 1; i < prof.length; i++) { const [r1, y1] = prof[i - 1], [r2, y2] = prof[i], len = Math.hypot(r2 - r1, y2 - y1), a = (r1 + r2) * len; if (a > 1e-9) { tot += a; segs.push({ r1, y1, r2, y2, len, acc: tot }); } }
    const flip = o.flip ? -1 : 1;
    for (let n = 0; n < k; n++) {
      const pick = rnd() * tot; let s = segs[0]; for (let j = 0; j < segs.length; j++) if (pick <= segs[j].acc) { s = segs[j]; break; }
      let u = rnd(); const dr = s.r2 - s.r1; if (Math.abs(dr) > 1e-6) u = (-s.r1 + Math.sqrt(s.r1 * s.r1 + u * (s.r2 * s.r2 - s.r1 * s.r1))) / dr;
      const r = s.r1 + dr * u, y = s.y1 + (s.y2 - s.y1) * u, th = rnd() * 6.2832, c = Math.cos(th), si = Math.sin(th), nr = (s.y2 - s.y1) / s.len * flip, ny = -dr / s.len * flip;
      E(r * c, y, r * si, nr * c, ny, nr * si, typeof o.col === 'function' ? o.col(r, y, th) : o.col, o.gloss ?? 0, typeof o.tint === 'function' ? o.tint(r, y) : (o.tint ?? 0));
    }
  }
  function sphere(E, k, cx, cy, cz, r, o = {}) { const sx = o.sx ?? 1, sy = o.sy ?? 1, sz = o.sz ?? 1;
    for (let n = 0; n < k; n++) { const z = rnd() * 2 - 1, a = rnd() * 6.2832, q = Math.sqrt(1 - z * z), x = q * Math.cos(a), y = q * Math.sin(a); E(cx + x * r * sx, cy + y * r * sy, cz + z * r * sz, x / sx, y / sy, z / sz, typeof o.col === 'function' ? o.col(x, y, z) : o.col, o.gloss ?? 0, o.tint ?? 0); } }
  function torus(E, k, R, r, o = {}) { const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2, cy = o.cy ?? 0, flat = (o.plane ?? 'xz') === 'xz';
    for (let n = 0; n < k; n++) { const ph = a0 + rnd() * (a1 - a0), ps = rnd() * 6.2832, cp = Math.cos(ps), sp = Math.sin(ps), q = R + r * cp, c = Math.cos(ph), s = Math.sin(ph);
      if (flat) E(q * c, cy + r * sp, q * s, cp * c, sp, cp * s, o.col, o.gloss ?? 0, 0); else E(q * c, cy + q * s, r * sp, cp * c, cp * s, sp, o.col, o.gloss ?? 0, 0); } }
  const brushed = base => (r, y, th) => mul(base, .62 + .6 * Math.pow(Math.abs(Math.sin(th + .9)), 8) + .07 * Math.sin(th * 60));

  return {
    sliced(fn) { pause = fn; },
    // The powder brush: every bristle its own strand, the tips loaded with the pan's pigment.
    brush() {
      const m = pose(T(-.22, -.06, 0), RZ(-.56), RX(.2), S(1.16));
      const bristles = []; for (let j = 0; j < 1100; j++) { const q = Math.sqrt(rnd()), th = rnd() * 6.2832; bristles.push({ q, c: Math.cos(th + gauss() * .05), s: Math.sin(th), lum: .7 + rnd() * .6, L: 1 - .4 * q * q + gauss() * .025, wob: gauss() * .02 }); }
      return build([
        { w: .1, fn: (k, f) => lathe(emitter(f, m), k, [[0, -1.26], [.03, -1.26], [.046, -1.22], [.058, -1], [.07, -.72], [.074, -.52], [.07, -.34], [.062, -.17]], { col: (r, y) => mul(BLAZ, .8 + .5 * sm(-1.26, -.2, y)), gloss: .9 }) },
        { w: .1, fn: (k, f) => lathe(emitter(f, m), k, [[.062, -.17], [.068, -.165], [.07, -.02], [.082, .1], [.1, .2], [.108, .24], [.1, .245]], { col: (r, y, th) => mul(mixc(GOLD, CHAMP, .5 + .5 * Math.sin(th * 2 + 1)), .95), gloss: 1 }) },
        { w: .025, fn: (k, f) => { const E = emitter(f, m); torus(E, k >> 1, .071, .007, { cy: -.1, col: CHAMP, gloss: 1 }); torus(E, k - (k >> 1), .078, .007, { cy: .06, col: CHAMP, gloss: 1 }); } },
        { w: .78, fn: (k, f) => { const E = emitter(f, m);
          for (let i = 0; i < k; i++) { const b = bristles[(rnd() * bristles.length) | 0], t = 1 - Math.pow(rnd(), 1.5), u = 1 - t;
            const r = u * u * .1 * b.q + 2 * t * u * .62 * b.q + t * t * .43 * b.q + b.wob * t, y = .24 + 2 * t * u * b.L * .42 + t * t * b.L, tip = sm(.55, .95, t + gauss() * .05);
            E(r * b.c, y, r * b.s, b.c * (.35 + b.q), .25 + t * (1.2 - b.q), b.s * (.35 + b.q), mul(mixc(ramp([[0, mul(COCOA, .7)], [.5, mul(COCOA, 1.5)], [1, [.62, .44, .32]]], t), WHITE, tip), b.lum), .12, tip); } } }
      ]);
    },
    // The lipstick: bullet up out of its case in the pan's shade, cap standing beside it.
    lipstick() {
      const m = pose(T(.3, .04, 0), RX(.24), RZ(-.05), S(1.16)), tube = pose(m, RY(-.95)), cap = pose(m, T(-.86, 0, .3)), R = .19, cutY = x => .7 + .25 * (x / R);
      return build([
        { w: .2, fn: (k, f) => lathe(emitter(f, tube), k, [[0, -1.1], [.27, -1.1], [.285, -1.08], [.285, -.34], [.27, -.32], [.245, -.32]], { col: brushed(GOLD), gloss: 1 }) },
        { w: .03, fn: (k, f) => lathe(emitter(f, tube), k, [[.286, -.46], [.292, -.45], [.292, -.4], [.286, -.39]], { col: CHAMP, gloss: 1 }) },
        { w: .13, fn: (k, f) => lathe(emitter(f, tube), k, [[.245, -.32], [.24, -.3], [.24, .2], [.232, .215], [.2, .215]], { col: brushed(CHAMP), gloss: 1 }) },
        { w: .3, fn: (k, f) => { const E = emitter(f, tube); for (let i = 0; i < k; i++) { let th, y; do { th = rnd() * 6.2832; y = .2 + rnd() * .76; } while (y > cutY(R * Math.cos(th))); const c = Math.cos(th), s = Math.sin(th); E(R * c, y, R * s, c, 0, s, mul(WHITE, .86 + .1 * Math.sin(th * 2)), .75, 1); } } },
        { w: .12, fn: (k, f) => { const E = emitter(f, tube); for (let i = 0; i < k; i++) { const q = Math.sqrt(rnd()) * R, th = rnd() * 6.2832, x = q * Math.cos(th), z = q * Math.sin(th), d = 1 - (q * q) / (R * R); E(x, cutY(x) + .035 * d - .012, z, -.8 + x * 2, .62, z * 3, WHITE, .85, 1); } } },
        { w: .2, fn: (k, f) => lathe(emitter(f, cap), k, [[.3, -1.1], [.3, -.28], [.285, -.255], [0, -.255]], { col: brushed(GOLD), gloss: 1 }) },
        { w: .02, fn: (k, f) => lathe(emitter(f, cap), k, [[.262, -1.1], [.3, -1.1]], { col: CHAMP, gloss: 1, flip: true }) }
      ]);
    },
    // Her mark, "m.", as pressed pigment: what the loose sweep settles into when the sign-up is sent.
    mark() {
      const sz = 220, c = mk(sz, sz), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, sz, sz); g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = `${F.mark} 150px ${F.display}`; g.fillText('m.', sz / 2, sz * .68); const d = g.getImageData(0, 0, sz, sz).data;
      return build([{ w: 1, fn: (k, f) => { const E = emitter(f); let n = 0, guard = 0; while (n < k && guard++ < k * 40) { const x = rnd(), y = rnd(); if (d[(((y * sz) | 0) * sz + ((x * sz) | 0)) * 4] < 128) continue; E((x - .5) * 2.6, (.5 - y) * 2.6, gauss() * .02, gauss() * .3, gauss() * .3, 1, WHITE, .1, 1); n++; } } }]);
    },
    // The jhumka: stud, bell and a fringe of pearls, the stone in the pan's shade.
    jhumka() {
      const m = pose(T(0, -.28, 0), RX(.3), RZ(.05), S(1.3));
      const BELL = [[0, .43], [.06, .43], [.1, .415], [.17, .38], [.26, .31], [.35, .2], [.42, .07], [.47, -.07], [.5, -.2], [.515, -.32], [.52, -.42]];
      const P = [], add = (w, fn) => P.push({ w, fn: (k, f) => fn(emitter(f, m), k) });
      add(.02, (E, k) => torus(E, k, .17, .009, { plane: 'xy', cy: 1, a0: -.6, a1: 3.9, col: CHAMP, gloss: 1 }));
      add(.08, (E, k) => sphere(E, k, 0, .74, 0, .2, { sz: .38, col: (x, y) => mul(mixc(GOLD, CHAMP, .4), .7 + .3 * Math.pow(Math.abs(Math.sin(Math.atan2(y, x) * 4)), .6)), gloss: 1 }));
      add(.04, (E, k) => sphere(E, k, 0, .74, .07, .09, { sz: .7, col: WHITE, gloss: 1, tint: 1 }));
      add(.06, (E, k) => { const n = 14, each = Math.ceil(k / n); for (let j = 0; j < n; j++) { const a = j / n * 6.2832; sphere(E, each, Math.cos(a) * .222, .74 + Math.sin(a) * .222, .02, .034, { col: j % 2 ? PEARL : CHAMP, gloss: 1 }); } });
      add(.02, (E, k) => { sphere(E, k >> 1, 0, .49, 0, .04, { col: CHAMP, gloss: 1 }); torus(E, k - (k >> 1), .035, .008, { plane: 'xy', cy: .44, col: CHAMP, gloss: 1 }); });
      add(.36, (E, k) => lathe(E, k, BELL, { flip: true, gloss: .95, col: (r, y, th) => { const flute = Math.pow(Math.abs(Math.sin(th * 11)), .7), band = 1 - .55 * sm(.03, 0, Math.abs(y - .19)) - .55 * sm(.03, 0, Math.abs(y + .16)); return mul(mixc(mul(GOLD, .7), CHAMP, .25 + .75 * flute), (.6 + .5 * flute) * band); } }));
      add(.07, (E, k) => { [[.37, .19, 28, .02], [.508, -.16, 38, .021]].forEach(([R, y, n, br]) => { const each = Math.ceil(k / 56); for (let j = 0; j < n; j++) { const a = j / n * 6.2832; sphere(E, each, Math.cos(a) * R, y, Math.sin(a) * R, br, { col: j % 3 ? CHAMP : WHITE, gloss: 1, tint: j % 3 ? 0 : 1 }); } }); });
      add(.06, (E, k) => torus(E, k, .522, .024, { cy: -.43, col: mixc(GOLD, CHAMP, .5), gloss: 1 }));
      add(.29, (E, k) => { const n = 26, each = Math.ceil(k / n); for (let j = 0; j < n; j++) { const a = j / n * 6.2832, x = Math.cos(a) * .522, z = Math.sin(a) * .522, links = Math.round(each * .3), len = j % 2 ? .2 : .14;
        for (let i = 0; i < links; i++) { const t = rnd(); E(x + gauss() * .006, -.455 - t * len, z + gauss() * .006, Math.cos(a), 0, Math.sin(a), mul(GOLD, .85), 1); }
        sphere(E, each - links, x, -.455 - len - .04, z, .044, { sy: 1.25, col: j % 2 ? PEARL : mixc(GOLD, CHAMP, .6), gloss: 1 }); } });
      return build(P);
    }
  };
}

/* ------------------------------------------------------------------ init */
export async function init(api, canvas) {
  const { pans, scenes, portrait: phone } = api;
  { const css = getComputedStyle(document.documentElement), v = (n, d) => (css.getPropertyValue(n) || '').trim() || d, col = (n, d) => new THREE.Color(v(n, d));
    const kase = col('--case', '#3b2417'), ground = col('--ground', '#a8603c'), accent = col('--accent', '#d9b56c'), white = new THREE.Color(0xffffff);
    C.blazer = kase.getHex(); C.clay = ground.clone().multiplyScalar(1.14).getHex(); C.ground = ground;      /* the paper sweep itself, in the light */ C.ink = col('--ink', '#23130c').getHex();
    const metal = col('--metal', v('--accent', '#d9b56c'));
    C.gold = metal.clone().lerp(white, .14).getHex(); C.tin = metal.clone().lerp(white, .34).getHex(); C.kase = kase;
    C.insert = '#' + (kase.getHSL({}).l > .5 ? kase.clone().multiplyScalar(.8) : kase.clone().multiplyScalar(.46)).getHexString(); C.label = '#' + (kase.getHSL({}).l > .5 ? kase.clone().multiplyScalar(.45) : metal.clone().multiplyScalar(.82)).getHexString(); C.sheen = kase.clone().lerp(ground, ground.getHSL({}).l > .5 ? .16 : .6).getHex();      /* a dark case on a light ground keeps its depth */
    F.display = v('--display', 'sans-serif'); F.text = v('--sans', 'sans-serif'); F.mark = v('--dw-mark', '500'); F.strong = v('--tw-strong', '500'); }
  const still = api.reduced, reduced = still, snap = still || /[?&]snap(&|$)/.test(location.search);   // ?snap: no easing, for exact captures
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });      // alpha: the still sections' graphics are drawn here and copied out with their transparency
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.autoClear = false;
  const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const BG = new THREE.Color(C.ink);
  scene.fog = new THREE.Fog(BG, 70, 190);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);

  // Building and warming happen in small slices, one a frame, so the page never stops answering. The still of the
  // closed compact is on screen meanwhile. timings records what each slice cost (window.__stage.timings()).
  const timings = []; let sliceAt = performance.now();
  const tick = label => new Promise(r => { timings.push([label, Math.round(performance.now() - sliceAt)]); requestAnimationFrame(() => setTimeout(() => { sliceAt = performance.now(); r(); }, 0)); });
  await tick('renderer');

  /* ---- light: a studio built from code, used for reflections and seen in the mirror ---- */
  const env = new THREE.Scene();
  const glow = (() => { const c = mk(128, 128), g = c.getContext('2d'), d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const e = smooth(Math.min(x, 127 - x) / 30) * smooth(Math.min(y, 127 - y) / 30) * 255; d.data.set([e, e, e, 255], (y * 128 + x) * 4); } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
  const box = (w, h, x, y, z, r, g, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), map: glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); return m; };
  env.add(new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.MeshBasicMaterial({ color: C.ground.clone().multiplyScalar(.5).addScalar(.02), side: THREE.BackSide })));
  box(40, 26, -24, 30, 16, 8.5, 7.8, 6.9);        // key: a big softbox, up and to the left
  box(46, 30, 10, 34, 58, 1.7, 1.45, 1.2);         // a broad, quiet box behind the viewer: this is what the mirror catches
  box(70, 7, 0, 5, 70, 1.4, 1.1, .8);
  box(60, 16, 6, -14, 42, 3.4, 2.9, 2.2);         // a bounce card on the table in front: what the clasp and the gold band reflect               // low front strip, so the clasp and the tins have something to reflect
  box(60, 3.2, 4, 15, -40, 5.5, 4.6, 3.6);        // a long strip behind, for the edge of the lid and the hinge
  box(8, 34, 40, 14, 10, 1.7, 1.3, 1.0);          // warm fill from the right
  box(50, 50, 0, 46, 0, .5, .46, .42);            // a soft ceiling
  box(160, 160, 0, -30, 0, C.ground.r * 3 + .1, C.ground.g * 3 + .08, C.ground.b * 3 + .06);        // clay bounce from the floor
  const pm = new THREE.PMREMGenerator(renderer);
  const envTex = pm.fromScene(env, .02).texture;
  scene.environment = envTex;

  const key = new THREE.SpotLight(0xfff0e0, 3.2, 0, .5, 1, 0);
  key.position.set(-15, 32, 17); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 18; key.shadow.camera.far = 70; key.shadow.bias = -.0002; key.shadow.normalBias = .02; key.shadow.radius = 9; key.shadow.blurSamples = 14;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xffd9b0, .5); rim.position.set(10, 12, -30); scene.add(rim);

  await tick('studio light');
  /* ---- the backdrop: clay paper, flat under the compact and curving up behind ---- */
  {
    const g = new THREE.PlaneGeometry(500, 330, 1, 80), p = g.attributes.position, RAD = 46, FLOOR = 150;
    for (let i = 0; i < p.count; i++) {
      const s = p.getY(i) + 165, x = p.getX(i); let y = 0, z;
      if (s < FLOOR) z = 90 - s; else if (s < FLOOR + RAD * Math.PI / 2) { const a = (s - FLOOR) / RAD; z = 90 - FLOOR - Math.sin(a) * RAD; y = RAD - Math.cos(a) * RAD; } else { z = 90 - FLOOR - RAD; y = RAD + s - FLOOR - RAD * Math.PI / 2; }
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const n = 256, H = new Float32Array(n * n), R = rng(11); for (let i = 0; i < H.length; i++) H[i] = R(); blur(H, n, n, 1, 1);
    const nt = normalTex(H, n, n, 1.6, ANISO); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(110, 72);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: C.clay, roughness: .93, metalness: 0, normalMap: nt, normalScale: new THREE.Vector2(.35, .35), envMapIntensity: .55 }));
    m.receiveShadow = true; scene.add(m);
  }

  /* ---- layout: landscape on wide screens, portrait on phones ---- */
  const LAY = phone
    ? { W: 10.4, D: 15.6, pans: [[0, -5.2, 8.2, 3.0], [-1.8, -1.75, 4.6, 2.6], [2.475, -1.75, 3.25, 2.6], [-2.3, 1.5, 3.6, 2.6], [1.975, 1.5, 4.25, 2.6], [-1.8, 4.75, 4.6, 2.6], [2.475, 4.75, 3.25, 2.6]] }
    : { W: 15.6, D: 10.4, pans: [[-4.2, -2.25, 5.0, 3.3], [0.575, -2.25, 3.85, 3.3], [4.775, -2.25, 3.85, 3.3], [-4.6, 1.85, 4.2, 3.3], [-0.65, 1.85, 3.0, 3.3], [2.7, 1.85, 3.0, 3.3], [5.625, 1.85, 2.15, 3.3]] };
  const { W, D } = LAY, Wi = W - 1.4, Di = D - 1.4, BV = .11, RAD = 1.05, HB = .95, SEAM = 1.14, HL = .72, HC = (SEAM + HL) / 2;

  /* ---- materials ---- */
  const grain = (() => { const n = 256, H = new Float32Array(n * n), R = rng(5); for (let i = 0; i < H.length; i++) H[i] = R(); const t = normalTex(H, n, n, 1.1, ANISO); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const soft = o => new THREE.MeshPhysicalMaterial(Object.assign({ color: C.blazer, roughness: .56, metalness: 0, sheen: 1, sheenColor: new THREE.Color(C.sheen), sheenRoughness: .42, envMapIntensity: 1.05 }, o));
  grain.repeat.set(5, 5);
  const caseSide = soft({ normalMap: grain, normalScale: new THREE.Vector2(.16, .16) });
  const gold = new THREE.MeshStandardMaterial({ color: C.gold, metalness: 1, roughness: .27, envMapIntensity: 1.3, emissive: 0x2e1f08 });
  const tin = new THREE.MeshStandardMaterial({ color: C.tin, metalness: 1, roughness: .34, envMapIntensity: 1.1 });

  await tick('backdrop');
  // the lid: "m." pressed into the soft-touch surface
  const capW = W - 2 * BV, capD = D - 2 * BV;
  const lidTex = (() => {
    const w = Math.round(1024 * Math.min(1, capW / capD)), h = Math.round(w * capD / capW), c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });      // 1024 on the long side
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center';
    const fs = Math.min(w, h) * (phone ? .34 : .4); g.font = `${F.mark} ${fs}px ${F.display}`; g.fillText('m.', w / 2, h / 2 + fs * .2);
    const E = blur(lum(c), w, h, 6, 2), H = new Float32Array(w * h), R = rng(3);
    const cc = mk(w, h), g2 = cc.getContext('2d'), img = g2.createImageData(w, h);
    for (let i = 0; i < H.length; i++) { const n = R(); H[i] = -E[i] * 2.4 + n * .07; const v = 255 * (1 - .34 * E[i]); img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
    g2.putImageData(img, 0, 0);
    const map = new THREE.CanvasTexture(cc); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = ANISO;
    const rg = mk(w, h), g3 = rg.getContext('2d'), im3 = g3.createImageData(w, h);
    for (let i = 0; i < H.length; i++) { im3.data[i * 4] = 0; im3.data[i * 4 + 1] = 255 * (1 - .3 * E[i]); im3.data[i * 4 + 2] = 0; im3.data[i * 4 + 3] = 255; }
    g3.putImageData(im3, 0, 0); const rough = new THREE.CanvasTexture(rg); rough.anisotropy = ANISO;
    const normal = normalTex(H, w, h, 3.2, ANISO);
    for (const t of [map, normal, rough]) { t.repeat.set(1 / capW, 1 / capD); t.offset.set(.5, .5); }
    return { map, normal, rough };
  })();
  const lidCap = soft({ map: lidTex.map, normalMap: lidTex.normal, roughnessMap: lidTex.rough, roughness: .6 });

  await tick('lid');
  // the insert: the names printed under the pans
  const insW = Wi - .04, insD = Di - .04;
  const insertCap = (() => {
    const ppc = 112, w = Math.round(insW * ppc), h = Math.round(insD * ppc), c = mk(w, h), g = c.getContext('2d');
    g.fillStyle = C.insert; g.fillRect(0, 0, w, h); g.fillStyle = C.label; g.textBaseline = 'middle';
    g.font = `${F.strong} ${Math.round(.2 * ppc)}px ${F.text}`; try { g.letterSpacing = '1.2px'; } catch (e) {}
    LAY.pans.forEach(([px, pz, pw, pd], i) => g.fillText(pans[i].id === 'about' ? 'muznah' : pans[i].name, (px - pw / 2 + insW / 2 + .04) * ppc, (pz + pd / 2 + .31 + insD / 2) * ppc));
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = ANISO; map.repeat.set(1 / insW, 1 / insD); map.offset.set(.5, .5);
    return new THREE.MeshStandardMaterial({ map, roughness: .5, metalness: 0, envMapIntensity: .9 });
  })();
  const insertSide = new THREE.MeshStandardMaterial({ color: C.insert, roughness: .5 });

  /* ---- the compact ---- */
  const sparkL = { value: new THREE.Vector3() }, sparkL2 = { value: new THREE.Vector3() };
  const flip = new THREE.Group(); flip.position.y = HC; scene.add(flip);
  const body = new THREE.Group(); body.position.y = -HC; flip.add(body);
  const add = (parent, geo, mat, y = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

  add(body, slab(rr(capW, capD, RAD - BV), HB, BV), caseSide, 0);
  { const s = rr(W - .08, D - .08, RAD - .04); s.holes.push(rr(Wi, Di, .42, 0, 0, new THREE.Path())); add(body, slab(s, SEAM - .01 - HB, .04, 3), caseSide, HB); }
  { const s = rr(W - .012, D - .012, RAD - .006); s.holes.push(rr(W - .3, D - .3, RAD - .15, 0, 0, new THREE.Path())); add(body, slab(s, .07, .02, 3), gold, SEAM - .1); }   // a fine gold band where the lid meets the base
  const ins = rr(insW - .04, insD - .04, .4), powders = [];
  for (const [i, [px, pz, pw, pd]] of LAY.pans.entries()) {
    const r = Math.min(.34, pw * .12);
    ins.holes.push(rr(pw + .03, pd + .03, r + .015, px, -pz, new THREE.Path()));
    const t = rr(pw - .03, pd - .03, r - .015, px, -pz); t.holes.push(rr(pw - .15, pd - .15, r - .075, px, -pz, new THREE.Path()));
    add(body, slab(t, .1, .015, 2, 14), tin, HB + .003, false);
    const sh = pans[i], maps = panMaps(sh, pw, pd, 101 + i * 7, ANISO);
    const fin = sh.finish, o = { map: maps.map, normalMap: maps.normal, envMapIntensity: .9 };
    let mat;
    if (fin === 'cream') mat = new THREE.MeshPhysicalMaterial(Object.assign(o, { roughness: .3, clearcoat: 1, clearcoatRoughness: .07, clearcoatNormalMap: maps.normal, clearcoatNormalScale: new THREE.Vector2(.5, .5), normalScale: new THREE.Vector2(.8, .8), envMapIntensity: 1.2 }));
    else if (fin === 'shimmer') mat = new THREE.MeshPhysicalMaterial(Object.assign(o, { roughness: .42, metalness: .55, envMapIntensity: 1.1 }));
    else if (fin === 'matte') mat = new THREE.MeshPhysicalMaterial(Object.assign(o, { roughness: .96, sheen: .22, sheenColor: new THREE.Color(sh.hex).lerp(new THREE.Color(0xffffff), .35), sheenRoughness: .7, envMapIntensity: .5 }));
    else mat = new THREE.MeshPhysicalMaterial(Object.assign(o, { roughness: .52, metalness: .1, sheen: .18, sheenColor: new THREE.Color(sh.hex).lerp(new THREE.Color(0xffffff), .4), sheenRoughness: .4, envMapIntensity: .75 }));
    if (fin !== 'cream' && fin !== 'matte') {       // sparkle: tiny flakes, each with its own tilt, that flash as the light and the eye move
      const gain = fin === 'shimmer' ? 2.3 : .5, dens = fin === 'shimmer' ? .45 : .9;
      mat.onBeforeCompile = s => {
        s.uniforms.uSpkL = sparkL; s.uniforms.uSpkL2 = sparkL2;
        s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uSpkL; uniform vec3 uSpkL2;\nvoid main() {').replace('#include <opaque_fragment>', `
          { vec3 V = normalize(vViewPosition); float spk = 0.;
            for (int k = 0; k < 2; k++) { vec2 gq = vMapUv * vec2(${(pw * 60).toFixed(1)}, ${(pd * 60).toFixed(1)}) * (k == 0 ? 1. : 2.37); vec2 id = floor(gq), f = fract(gq) - .5;
              vec3 r = vec3(rand(id), rand(id + 17.3), rand(id + 41.7));
              vec3 mn = normalize(normal + (r - .5) * 1.25);
              float a = pow(max(dot(mn, normalize(V + uSpkL)), 0.), 260.) + .7 * pow(max(dot(mn, normalize(V + uSpkL2)), 0.), 180.);
              spk += a * smoothstep(.26, .04, length(f + (r.xy - .5) * .5)) * step(${dens.toFixed(2)}, r.z); }
            outgoingLight += mix(vec3(1., .86, .6), diffuseColor.rgb * 3., .35) * spk * ${gain.toFixed(1)}; }
          #include <opaque_fragment>`);
      };
    }
    const pg = unitUV(new THREE.ShapeGeometry(rr(pw - .14, pd - .14, r - .07), 10), pw - .14, pd - .14); pg.rotateX(-Math.PI / 2);
    const pm2 = new THREE.Mesh(pg, mat); pm2.position.set(px, HB + .083, pz); pm2.receiveShadow = true; pm2.userData.pan = i; body.add(pm2); powders.push(pm2);
    await tick('pan');
  }
  add(body, slab(ins, .1, .02, 2, 14), [insertCap, insertSide], HB, false);

  // the hinge: one long gold barrel in seven knuckles
  const hingeZ = -D / 2 - .1;
  { const span = phone ? 6 : 8.6, n = 7, len = span / n;
    for (let i = 0; i < n; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.155, .155, len - .035, 28, 1), gold); c.rotation.z = Math.PI / 2; c.position.set(-span / 2 + len * (i + .5), SEAM - .03, hingeZ); c.castShadow = true; body.add(c); }
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.105, 20, 12), gold); e.position.set(s * (span / 2 + .01), SEAM - .03, hingeZ); body.add(e); } }

  const lid = new THREE.Group(); lid.position.set(0, SEAM, hingeZ); body.add(lid);
  { const m = add(lid, slab(rr(capW, capD, RAD - BV), HL, BV), [lidCap, caseSide], 0); m.position.z = D / 2 + .1; }
  { const f = rr(Wi + .1, Di + .1, .47); f.holes.push(rr(Wi - .16, Di - .16, .36, 0, 0, new THREE.Path())); const m = add(lid, slab(f, .035, .012, 2, 14), gold, -.03, false); m.position.z = D / 2 + .1; }
  { const g = new THREE.ExtrudeGeometry(rr(phone ? 1.5 : 1.8, .78, .13), { depth: .05, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 4, curveSegments: 12 });
    const m = add(lid, g, gold, .12); m.position.z = D + .1 - .005; }

  await tick('case');
  /* ---- the mirror: a true reflection that can also hold a photograph ---- */
  const mW = Wi - .16, mD = Di - .16;
  const blank = new THREE.DataTexture(new Uint8Array([40, 24, 16, 255]), 1, 1); blank.needsUpdate = true;
  const mirror = new Reflector(unitUV(new THREE.ShapeGeometry(rr(mW, mD, .36), 10), mW, mD), {
    textureWidth: phone ? 640 : 1280, textureHeight: phone ? 640 : 1280, clipBias: .002, multisample: 4,
    shader: {
      name: 'PaletteMirror',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tPhoto: { value: blank }, tPhoto2: { value: blank }, uC1: { value: new THREE.Vector4(.5, .5, 1, 1) }, uC2: { value: new THREE.Vector4(.5, .5, 1, 1) }, uMir: { value: 0 }, uCross: { value: 0 } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vP; void main(){ vP = uv; vUv = textureMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform sampler2D tDiffuse, tPhoto, tPhoto2; uniform vec4 uC1, uC2; uniform float uMir, uCross; varying vec4 vUv; varying vec2 vP;
        void main(){
          vec3 refl = texture2DProj(tDiffuse, vUv).rgb * vec3(.96, .95, .93);
          vec3 ph = mix(texture2D(tPhoto, uC1.xy + (vP - .5) * uC1.zw).rgb, texture2D(tPhoto2, uC2.xy + (vP - .5) * uC2.zw).rgb, uCross);
          float vg = smoothstep(0., .16, vP.x) * smoothstep(1., .84, vP.x) * smoothstep(0., .16, vP.y) * smoothstep(1., .84, vP.y);
          vec3 col = mix(refl, ph * 1.32 * (.8 + .2 * vg) + refl * .16, uMir * (.9 + .1 * vg));
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }
  });
  mirror.rotation.x = Math.PI / 2; mirror.position.set(0, -.022, D / 2 + .1); lid.add(mirror);
  const MU = mirror.material.uniforms;
  { const inner = mirror.onBeforeRender;      // the mirror sees the studio; the camera sees only the backdrop
    mirror.onBeforeRender = function (r, s, c) { s.background = envTex; s.backgroundBlurriness = .12; inner.call(this, r, s, c); s.background = null; }; }

  // the back of the pack: what is printed underneath, seen when the compact is turned over
  { const ppc = 100, w = Math.round(Wi * ppc), h = Math.round(Di * ppc), c = mk(w, h), g = c.getContext('2d');
    g.fillStyle = C.label; g.textAlign = 'center';
    g.font = `300 ${Math.round(h * (phone ? .075 : .13))}px ${F.display}`; g.fillText('muses by muz', w / 2, h * .46);
    g.font = `${F.strong} ${Math.round(.2 * ppc)}px ${F.text}`; try { g.letterSpacing = '1.6px'; } catch (e) {}
    const lines = phone ? ['soft glam, bridal and hair', 'lessons and classes', 'Houston, Texas', 'since 2023'] : ['soft glam, bridal, hair, lessons and classes', 'Houston, Texas. Since 2023.'];
    lines.forEach((t, i) => g.fillText(t, w / 2, h * .46 + ppc * (.6 + i * .36)));
    g.fillText('@makeupbymuznah', w / 2, h - ppc * .55);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = ANISO;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Wi, Di), new THREE.MeshStandardMaterial({ map, transparent: true, metalness: .9, roughness: .32, envMapIntensity: 1.3, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.set(Math.PI / 2, 0, Math.PI); m.position.y = -.002; body.add(m); }

  // contact shadow: soft, dark, close under the case
  const blob = (() => { const c = mk(256, 256), g = c.getContext('2d'), a = phone ? [70, 30, 116, 196] : [30, 70, 196, 116]; g.filter = 'blur(16px)'; g.fillStyle = '#000'; g.fillRect(a[0], a[1], a[2], a[3]);
    if (!('filter' in g)) { g.clearRect(0, 0, 256, 256); const r = g.createRadialGradient(128, 128, 30, 128, 128, 120); r.addColorStop(0, '#000'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
    const s = Math.max(W, D) * 256 / 196;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: .62, depthWrite: false, color: 0x1a0c06 }));
    m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 1; scene.add(m); return m; })();

  await tick('mirror');
  /* ---- the touch: a powder brush that comes down to the pan, turns once in it, and leaves ---- */
  const touch = (() => {
    const g = new THREE.Group();
    const lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 44), mat); m.castShadow = true; g.add(m); return m; };
    const n = 256, H = new Float32Array(n * n), R = rng(21); for (let x = 0; x < n; x++) { let v = R(); for (let y = 0; y < n; y++) { v += (R() - .5) * .06; H[y * n + x] = v; } }
    const strands = normalTex(H, n, n, 5, ANISO); strands.wrapS = strands.wrapT = THREE.RepeatWrapping; strands.repeat.set(5, 1);
    // origin at the tip of the bristles, the brush runs up +y, in centimetres
    const head = lathe([[0, 0], [.5, .06], [1.05, .36], [1.42, .9], [1.56, 1.6], [1.42, 2.5], [1.05, 3.3], [.72, 3.72]],
      new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .85, sheen: .45, sheenColor: new THREE.Color(0xb98a66), sheenRoughness: .6, normalMap: strands, normalScale: new THREE.Vector2(.9, .9), side: THREE.DoubleSide, envMapIntensity: .6 }));
    { const p = head.geometry.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = Math.pow(1 - clamp(p.getY(i) / 3.7), 1.6); c[i * 3] = lerp(.07, .3, t); c[i * 3 + 1] = lerp(.038, .17, t); c[i * 3 + 2] = lerp(.024, .1, t); } head.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    lathe([[.72, 3.66], [.77, 3.72], [.72, 5.2], [.57, 5.62], [.5, 5.68]], gold);
    lathe([[.5, 5.62], [.53, 6.5], [.5, 9], [.42, 12.4], [.3, 15.1], [.2, 15.5], [0, 15.56]], new THREE.MeshPhysicalMaterial({ color: C.ink, roughness: .32, clearcoat: 1, clearcoatRoughness: .12, side: THREE.DoubleSide, envMapIntensity: 1.1 }));
    g.visible = false; scene.add(g); return g;
  })();
  const UPY = new THREE.Vector3(0, 1, 0), tDir = new THREE.Vector3(), tPos = new THREE.Vector3();
  function placeTouch(panI, local) {
    const tb = (local - .08) / .64;
    touch.visible = !still && tb > 0 && tb < 1;
    if (!touch.visible) return;
    const [px, pz] = LAY.pans[panI], a = smoother(tb / .4), u = clamp((tb - .4) / .22), b = smoother((tb - .62) / .38);
    tDir.set(.5, .64 + .16 * Math.sin(u * Math.PI), -.42).normalize();
    const r = .42 * Math.sin(u * Math.PI), th = u * Math.PI * 2.6;
    tPos.set(px + Math.cos(th) * r, 1.02 - .05 * Math.sin(u * Math.PI), pz + Math.sin(th) * r * .7);
    tPos.addScaledVector(tDir, (1 - a) * 4).add(tmpV.set(8 * (1 - a), (short ? 1.5 : 5) * (1 - a), (short ? 6 : 3.5) * (1 - a)));
    tPos.add(tmpV.set(phone ? 2 * b : 7 * b, 8 * b, phone ? 5 * b : -1.5 * b));
    touch.position.copy(tPos); touch.quaternion.setFromUnitVectors(UPY, tDir);
  }

  /* ---- photographs: each is asked for when its chapter is near ---- */
  const TL = new THREE.TextureLoader(), texes = {}, idle = window.requestIdleCallback || (f => setTimeout(f, 600));
  let hot = 60, shown = -9;
  // decoded off the main thread (createImageBitmap) and uploaded when ready, so a photograph never stalls a frame
  const bitmaps = window.createImageBitmap ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' }) : null;
  const tex = src => texes[src] || (texes[src] = (() => {
    const done = t => { hot = Math.max(hot, 30); t._ok = true; try { renderer.initTexture(t); } catch (e) {} };
    if (!bitmaps) { const t = TL.load(src, () => done(t)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t; }
    const t = new THREE.Texture(); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    bitmaps.load(src, bmp => { t.image = bmp; t.needsUpdate = true; done(t); }, undefined, () => { t._ok = true; });
    return t; })());
  const vid = { el: null, tex: null };
  const lookTex = (k, j) => { const lk = scenes[k].looks[j]; return lk[7] ? (vid.tex || tex(lk[7])) : tex(api.photo(lk[0])); };
  // cover-fit: (centre x, centre y, width, height) of the part of the image that fills a patch of the given aspect
  function cover(out, t, lk, aspect) {
    const im = t.image, ia = im && (im.videoWidth || im.width) ? (im.videoWidth || im.width) / (im.videoHeight || im.height) : .68;
    let sx = 1, sy = 1; if (aspect > ia) sy = ia / aspect; else sx = aspect / ia;
    const z = lk[7] && t === vid.tex ? 1 : lk[3]; sx /= z; sy /= z;
    const fx = lk[7] ? .5 : lk[1] / 100, fy = lk[7] ? .5 : 1 - lk[2] / 100;
    return out.set(clamp(fx, sx / 2, 1 - sx / 2), clamp(fy, sy / 2, 1 - sy / 2), sx, sy);
  }
  // the class clip: a real two-second loop, shown inside the green swatch
  const clipK = scenes.findIndex(s => s.looks.some(l => l[6]));
  function wantVideo(on) {
    if (reduced || clipK < 0) return;
    if (on && !vid.el) { const v = vid.el = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = scenes[clipK].looks.find(l => l[6])[6];
      v.addEventListener('playing', () => { if (!vid.tex && v.videoWidth) { vid.tex = new THREE.VideoTexture(v); vid.tex.colorSpace = THREE.SRGBColorSpace; shown = -9; } }); }
    if (vid.el) { if (on) { const pr = vid.el.play(); pr && pr.catch(() => {}); } else vid.el.pause(); }
  }

  await tick('brush');
  /* ---- drawn over the stage: the light gathering, the swatch or portrait, and the loose pigment ---- */
  const ortho = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), over = new THREE.Scene();
  const quadV = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const SU = { tA: { value: blank }, tB: { value: blank }, uCA: { value: new THREE.Vector4(.5, .5, 1, 1) }, uCB: { value: new THREE.Vector4(.5, .5, 1, 1) }, uPig: { value: new THREE.Color() }, uSpk: { value: new THREE.Color(1, .88, .66) },
    uP: { value: 0 }, uP2: { value: 0 }, uOut: { value: 0 }, uLeave: { value: 0 }, uAxis: { value: 0 }, uSeed: { value: 1 }, uPhoto: { value: 1 }, uFinish: { value: 0 }, uTime: { value: 0 }, uTwo: { value: 1 }, uShape: { value: 0 }, uPtr: { value: new THREE.Vector2() } };
  const swatch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: SU, transparent: true, depthTest: false, depthWrite: false, vertexShader: quadV, fragmentShader: STROKE_FRAG }));
  swatch.frustumCulled = false; swatch.renderOrder = 2; over.add(swatch);
  // when a pan is touched the light gathers on it; the rest of the stage, and the ground under the type, fall quiet
  const DU = { uDim: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uR: { value: new THREE.Vector2(.2, .2) }, uCap: { value: new THREE.Vector4(0, 0, .44, .6) }, uInk: { value: (c => new THREE.Vector3(c.r * .62, c.g * .55, c.b * .5))(new THREE.Color(C.ink).convertLinearToSRGB()) } };
  const dim = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: DU, transparent: true, depthTest: false, depthWrite: false, vertexShader: quadV,
    fragmentShader: `uniform float uDim; uniform vec2 uC, uR; uniform vec4 uCap; uniform vec3 uInk; varying vec2 vUv;
      void main(){ float l = length((vUv - uC) / uR); float a = .1 + .82 * smoothstep(.7, 1.9, l);
        float cap = (1. - smoothstep(uCap.z - .06, uCap.z + .1, vUv.x)) * (1. - smoothstep(uCap.w - .08, uCap.w + .12, vUv.y)) * smoothstep(uCap.x - .08, uCap.x + .02, vUv.x);
        gl_FragColor = vec4(uInk, uDim * max(a, cap * .985)); }` }));
  dim.position.set(.5, .5, 0); dim.frustumCulled = false; dim.renderOrder = 1; over.add(dim);

  let N = phone ? 46000 : 110000; const NMIN = phone ? 26000 : 56000;
  const forms = makeForms(N, 11), built = {};
  const BA = (a, n, norm) => new THREE.BufferAttribute(a, n, !!norm);
  const zero = { pos: BA(new Float32Array(N * 3), 3), nor: BA(new Int8Array(N * 4), 4, true), col: BA(new Uint8Array(N * 4), 4, true) };
  const asAttrs = f => ({ pos: BA(f.pos, 3), nor: BA(f.nor, 4, true), col: BA(f.col, 4, true) });
  const needForm = name => built[name] || (built[name] = (() => { forms.sliced(null); return asAttrs(forms[name]()); })());      // at once, if a pan needs it this frame
  // ahead of time: one object after another, a part at a time, between frames
  let formQueue = Promise.resolve();
  const warmForm = name => { formQueue = formQueue.then(async () => { if (built[name]) return; forms.sliced(() => new Promise(r => idle(() => r()))); const f = await forms[name](); forms.sliced(null); if (!built[name]) built[name] = asAttrs(f); }).catch(() => { forms.sliced(null); }); };
  const pgeo = new THREE.BufferGeometry();
  { const sd = new Float32Array(N * 4), R = rng(31); for (let i = 0; i < sd.length; i++) sd[i] = R(); pgeo.setAttribute('aSeed', BA(sd, 4)); }
  function useForm(name) { const a = name ? needForm(name) : zero; pgeo.setAttribute('position', a.pos); pgeo.setAttribute('aNor', a.nor); pgeo.setAttribute('aCol', a.col); }
  useForm(null);
  const PU = { uVP: { value: new THREE.Matrix4() }, uPanC: { value: new THREE.Vector3() }, uPanS: { value: new THREE.Vector2() }, uPig: { value: new THREE.Color() }, uLight: { value: new THREE.Vector3() }, uObjC: { value: new THREE.Vector2() }, uPtr: { value: new THREE.Vector2() },
    uRect: { value: new THREE.Vector4() }, uCA: SU.uCA, tA: SU.tA, uG: { value: 0 }, uT: { value: 0 }, uX: { value: 0 }, uHasObj: { value: 0 }, uShow: { value: 0 }, uLeave: { value: 0 }, uAxis: { value: 0 }, uSeed: { value: 1 }, uTwo: { value: 1 },
    uObjS: { value: 1 }, uAsp: { value: 1 }, uPx: { value: 2 }, uTime: { value: 0 }, uGone: { value: 0 }, uKeep: { value: .06 }, uSizeK: { value: 1 }, uFlat: { value: 0 }, uSpin: { value: 0 }, uPush: { value: new THREE.Vector3(9, 9, 0) } };
  const grains = new THREE.Points(pgeo, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: PIG_VERT, fragmentShader: PIG_FRAG, transparent: true, depthTest: true, depthWrite: true }));
  grains.frustumCulled = false; grains.renderOrder = 3; grains.visible = false; over.add(grains);

  await tick('pigment');
  /* ---- the still sections' own graphics ----
     Each is a small 2D canvas in the page (so it scrolls with the page, natively). Its picture is drawn here, with the
     same pigment and swatch programs the stage uses, into a corner of this canvas that the still section is covering,
     and copied across with its transparency. Two slots (a swatch and a cloud of grains each) are enough: one section at a time. */
  const over2 = new THREE.Scene();
  const cloneU = U => { const o = {}; for (const key in U) { const v = U[key].value; o[key] = { value: v && (v.isVector2 || v.isVector3 || v.isVector4 || v.isColor || v.isMatrix4) ? v.clone() : v }; } return o; };
  const slots = [0, 1].map(() => {
    const su = cloneU(SU), pu = cloneU(PU); pu.uCA = su.uCA; pu.tA = su.tA; pu.uFlat.value = 1;
    const sw = new THREE.Mesh(swatch.geometry, new THREE.ShaderMaterial({ uniforms: su, transparent: true, depthTest: false, depthWrite: false, vertexShader: quadV, fragmentShader: STROKE_FRAG }));
    const g = new THREE.BufferGeometry(); g.setAttribute('aSeed', pgeo.attributes.aSeed);
    const gr = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: pu, vertexShader: PIG_VERT, fragmentShader: PIG_FRAG, transparent: true, depthTest: true, depthWrite: true }));
    sw.frustumCulled = gr.frustumCulled = false; sw.renderOrder = 2; gr.renderOrder = 3; over2.add(sw, gr);
    return { su, pu, sw, gr, g, form: 0 };
  });
  const slotForm = (sl, name, count) => { if (sl.form !== name) { const a = name ? needForm(name) : zero; sl.g.setAttribute('position', a.pos); sl.g.setAttribute('aNor', a.nor); sl.g.setAttribute('aCol', a.col); sl.form = name; } sl.g.setDrawRange(0, Math.min(N, count)); };
  const wins = (api.windows || []).map(el => ({ el, kind: el.dataset.gfx, ctx: el.getContext('2d'), t: 0, t2: 0, seen: false, drawn: false, sent: false, vidTex: null }));
  const endEl = api.end || null, firstStill = api.stills && api.stills[0];
  const winPig = { portrait: 7, clip: 5, jhumka: 4, mark: 1 }, pigOf = n => (getComputedStyle(document.documentElement).getPropertyValue('--pan-' + n) || '').trim() || '#c78468';
  const winCol = {}; for (const key in winPig) winCol[key] = new THREE.Color(key === 'mark' ? C.kase.getHSL({}).l > .5 ? C.ink : C.blazer : pigOf(winPig[key]));
  let lastPtr = 0;
  function drawWindows(dt, stageCovered) {
    if (!wins.length) return;
    const pr = renderer.getPixelRatio(), moved = Math.abs(ptr.x - lastPtr) > .0005; lastPtr = ptr.x;
    for (const w of wins) {
      const r = w.el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh || r.width < 8) continue;
      if (r.top < vh * .8) w.seen = true; if (!w.seen) continue;                       // it plays once it is properly in view
      const vd = w.kind === 'clip' ? api.clip : null, playing = vd && !vd.paused && vd.readyState > 2;
      const hold = w.kind === 'portrait' ? 2.5 : w.kind === 'clip' ? 2 : 1.4;
      const busy = w.t < hold || w.kind === 'jhumka' || playing || (w.kind === 'mark' && (moved || w.sent && w.t2 < 1.6 || w.t < 6));
      if (!busy && w.drawn) continue;
      let sx, sy2; if (stageCovered) { sx = 0; sy2 = 0; } else if (r.left >= 0 && r.top >= 0 && r.right <= vw && r.bottom <= vh) { sx = Math.round(r.left); sy2 = Math.round(r.top); } else continue;
      w.t = still ? 99 : w.t + dt; if (w.sent) w.t2 = still ? 99 : w.t2 + dt;
      const t = w.t, fx = sx / vw, fy = sy2 / vh, fw = r.width / vw, fh = r.height / vh, asp = r.width / r.height;
      slots.forEach(sl => { sl.sw.visible = sl.gr.visible = false; const pu = sl.pu, su = sl.su;
        pu.uAsp.value = vw / vh; pu.uPx.value = PU.uPx.value; pu.uTime.value = still ? 0 : time; pu.uPtr.value.set(ptr.sx, -ptr.sy); su.uPtr.value.set(ptr.sx, -ptr.sy); su.uTime.value = time;
        pu.uRect.value.set(fx * 2 - 1, 1 - (fy + fh) * 2, fw * 2, fh * 2); pu.uX.value = 0; pu.uT.value = 0; pu.uGone.value = 0; pu.uSpin.value = 0; pu.uPush.value.set(9, 9, 0); pu.uLeave.value = 0; su.uOut.value = 0; su.uP2.value = 0;
        sl.sw.position.set(fx + fw / 2, 1 - fy - fh / 2, 0); sl.sw.scale.set(fw, fh, 1); pu.uPig.value.copy(winCol[w.kind]); su.uPig.value.copy(winCol[w.kind]); });
      const A = slots[0], B = slots[1], cx = (fx + fw / 2) * 2 - 1, cy = 1 - (fy + fh / 2) * 2;
      if (w.kind === 'portrait') {
        const tx = tex(api.photo(w.el.dataset.src)), P = clamp((t - 1.5) / .8);
        A.su.tA.value = tx; cover(A.su.uCA.value, tx, [w.el.dataset.src, 50, 30, 1.0], asp); A.su.uShape.value = 1; A.su.uP.value = P; A.su.uSeed.value = 12.5;
        slotForm(A, null, 70000); A.pu.uShow.value = 1; A.pu.uHasObj.value = 0; A.pu.uSeed.value = 12.5; A.pu.uG.value = clamp(t / .7); A.pu.uT.value = clamp((t - .5) / .85); A.pu.uGone.value = smooth(P * 1.3 - .15);
        A.pu.uPanC.value.set(cx, cy - fh * .9, 0); A.pu.uPanS.value.set(fw * 2.2, fh * .25); A.pu.uSizeK.value = 1.4; A.pu.uKeep.value = .015;
        A.sw.visible = P > 0; A.gr.visible = true;
      } else if (w.kind === 'clip') {
        if (vd && !w.vidTex && vd.readyState > 1 && vd.videoWidth) { w.vidTex = new THREE.VideoTexture(vd); w.vidTex.colorSpace = THREE.SRGBColorSpace; }
        const tx = w.vidTex || tex(vd ? vd.poster : ''), st = (t - .4) / .7, P = st < .93 ? Math.max(0, ((st - .45) / .48 + .06) / 1.34) : .79 + .21 * clamp((st - .93) / .4);
        A.su.tA.value = tx; cover(A.su.uCA.value, tx, ['', 50, 50, 1, 0, 0, 0, 1], asp); A.su.uShape.value = 0; A.su.uP.value = P; A.su.uSeed.value = 5.3; A.su.uAxis.value = 0; A.su.uTwo.value = 1; A.su.uPhoto.value = 1; A.su.uFinish.value = 0;
        slotForm(A, null, 50000); A.pu.uShow.value = 0; A.pu.uHasObj.value = 0; A.pu.uSeed.value = 5.3; A.pu.uAxis.value = 0; A.pu.uTwo.value = 1; A.pu.uG.value = clamp(t / .55); A.pu.uT.value = clamp((t - .4) / .7);
        A.pu.uPanC.value.set(cx - fw * 1.1, cy - fh * .6, 0); A.pu.uPanS.value.set(fw * .3, fh * .8); A.pu.uSizeK.value = 1; A.pu.uKeep.value = 0;
        A.sw.visible = P > 0; A.gr.visible = t < 2.2;
      } else if (w.kind === 'jhumka') {
        [A, B].forEach((sl, n) => { slotForm(sl, 'jhumka', phone ? 30000 : 52000); const pu = sl.pu; pu.uShow.value = 2; pu.uHasObj.value = 1; pu.uG.value = clamp((t - n * .25) / 1.2); pu.uSpin.value = still ? .5 - n : time * .42 + n * 2.2 + ptr.sx * .8;
          pu.uObjC.value.set(cx + (n ? .56 : -.3) * fw, cy + (n ? .2 : -.05) * fh); pu.uObjS.value = fh * 2 / (n ? 4.3 : 3.1); pu.uPanC.value.set(cx, cy - fh * .95, 0); pu.uPanS.value.set(fw * 1.6, fh * .2); pu.uSizeK.value = n ? .8 : 1; sl.gr.visible = true; });
      } else if (w.kind === 'mark') {
        slotForm(A, 'mark', phone ? 22000 : 34000); const pu = A.pu, e = w.sent ? smoother(w.t2 / 1.4) : 0;
        pu.uShow.value = 2; pu.uHasObj.value = 1; pu.uG.value = lerp(.3 * smooth(t / 1.2) + .06, 1, e); pu.uObjC.value.set(cx, cy); pu.uObjS.value = fh * 2 / 2.5; pu.uPanC.value.set(cx, cy, 0); pu.uPanS.value.set(fw * 2.1, fh * 1.5); pu.uSizeK.value = .95;
        const px = ptr.x, py = -ptr.y, inside = !phone && Math.abs(px - cx) < fw * 1.3 && Math.abs(py - cy) < fh * 1.6; pu.uPush.value.set(inside ? px : 9, inside ? py : 9, 1 - e);
        A.gr.visible = true;
      }
      renderer.setScissorTest(true); renderer.setScissor(sx, vh - sy2 - Math.round(r.height), Math.round(r.width), Math.round(r.height));
      renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(over2, ortho); renderer.setScissorTest(false);
      const cw = Math.round(r.width * pr), ch = Math.round(r.height * pr); if (w.el.width !== cw || w.el.height !== ch) { w.el.width = cw; w.el.height = ch; }
      w.ctx.clearRect(0, 0, cw, ch); try { w.ctx.drawImage(canvas, Math.round(sx * pr), Math.round(sy2 * pr), cw, ch, 0, 0, cw, ch); } catch (e) {}
      if (!w.drawn) { w.drawn = true; w.el.classList.add('is-live'); }
    }
  }

  /* ---- camera marks: where the camera stands for each part of the story ---- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const mirrorCentre = V(0, SEAM + (D / 2 + .1) * Math.sin(OPEN), hingeZ + (D / 2 + .1) * Math.cos(OPEN));
  const K0 = phone ? { pos: V(8, 28, 41), tgt: V(0, .8, 0), ax: .53, ay: .34, fov: 36, lid: 0, flip: 0, mir: 0 } : { pos: V(10, 17.5, 31), tgt: V(0, .9, 0), ax: .66, ay: .53, fov: 30, lid: 0, flip: 0, mir: 0 };
  const short = !phone && window.innerHeight < 700;      // a window that is not full height: stand further back, so the open mirror clears the header
  const K1 = phone ? { pos: V(0, 41, 33), tgt: V(0, 3.4, -3.6), ax: .5, ay: .42, fov: 36, lid: 1, flip: 0, mir: 0 } : short ? { pos: V(0, 33, 37), tgt: V(0, 3.3, -2.6), ax: .5, ay: .5, fov: 30, lid: 1, flip: 0, mir: 0 } : { pos: V(0, 27, 30), tgt: V(0, 3.3, -2.6), ax: .5, ay: .41, fov: 30, lid: 1, flip: 0, mir: 0 };
  scenes.forEach((sc, k) => {
    const [px, pz] = LAY.pans[sc.pan], t = V(px, 1.05, pz);
    if (sc.mirror) sc.K = phone ? { pos: mirrorCentre.clone().add(V(0, 8, 35)), tgt: mirrorCentre.clone().add(V(0, -2.2, 0)), ax: .5, ay: .34, fov: 36, lid: 1, flip: 0, mir: 1 }
      : short ? { pos: mirrorCentre.clone().add(V(2.2, 9.5, 37)), tgt: mirrorCentre.clone().add(V(0, -.6, 0)), ax: .655, ay: .43, fov: 30, lid: 1, flip: 0, mir: 1 }
      : { pos: mirrorCentre.clone().add(V(2.2, 8, 30)), tgt: mirrorCentre.clone().add(V(0, -.6, 0)), ax: .655, ay: .385, fov: 30, lid: 1, flip: 0, mir: 1 };
    else sc.K = phone ? { pos: t.clone().add(V(k % 2 ? -1.2 : 1.2, 19, 11.5)), tgt: t, ax: .5, ay: .135, fov: 36, lid: 1, flip: 0, mir: 0 }
      : { pos: t.clone().add(V(k % 2 ? 1.6 : -2, 15.5, 13)), tgt: t, ax: .2, ay: .3, fov: 30, lid: 1, flip: 0, mir: 0 };
    // One sequence for every pan, in seconds from the touch: the brush, the pigment (g), the name, the picture (t, r), the fine print (more).
    sc.tl = sc.mirror ? { g0: .3, g1: 1.2, t0: 99, t1: 100, name: .35, pic: .85, more: 1.35, hold: 1.6 } : sc.show === 'portrait' ? { g0: .3, g1: .85, t0: .8, t1: 1.4, r0: 1.7, r1: 2.3, name: .35, more: 1.45, hold: 2.4 }
      : sc.obj ? { g0: .3, g1: 1.0, t0: 1.15, t1: 1.8, name: .35, more: 1.9, hold: 2.3 } : { g0: .3, g1: .9, t0: .75, t1: 1.4, name: .35, more: 1.5, hold: 1.9 };
  });
  const KE = phone ? { pos: V(8, 30, 46), tgt: V(0, .8, 0), ax: .5, ay: .38, fov: 36, lid: 0, flip: 0, mir: 0 } : { pos: V(7, 13, 30), tgt: V(0, .9, 0), ax: .5, ay: .42, fov: 30, lid: 0, flip: 0, mir: 0 };      // the last screen: the compact, closed again
  const KB = phone ? { pos: V(0, 58, 9), tgt: V(0, 0, 0), ax: .5, ay: .235, fov: 36, lid: 0, flip: 1, mir: 0 } : { pos: V(-3, 37, 17), tgt: V(0, 0, 0), ax: .31, ay: .5, fov: 30, lid: 0, flip: 1, mir: 0 };
  const S = { pos: V(0, 0, 0), tgt: V(0, 0, 0), ax: .5, ay: .5, fov: 30, lid: 0, flip: 0, mir: 0 };
  function mix(a, b, t, arc = 0) {
    S.pos.lerpVectors(a.pos, b.pos, t); S.tgt.lerpVectors(a.tgt, b.tgt, t); S.pos.y += Math.sin(Math.PI * t) * arc;
    for (const k of ['ax', 'ay', 'fov', 'lid', 'flip', 'mir']) S[k] = lerp(a[k], b[k], t);
  }
  // the lid: the clasp lets go with a small pop, then the lid swings and settles
  const lidCurve = t => { t = clamp(t); const pop = smooth(t / .07) * .045, sw = smoother((t - .05) / .95); return pop * (1 - sw) + sw + .018 * Math.sin(clamp((t - .8) / .2) * Math.PI); };

  /* ---- sizes ---- */
  let vw = 1, vh = 1, openSpan = 1;
  function size() {
    vw = window.innerWidth; vh = window.innerHeight;
    renderer.setSize(vw, vh, false);
    openSpan = Math.max(40, (api.section.offsetHeight - vh) * .8);       // the short scroll that opens the compact
    PU.uPx.value = renderer.getPixelRatio() * Math.max(vh, 560) * (phone ? .0026 : .0023); PU.uAsp.value = vw / vh;
    hot = Math.max(hot, 30); shown = -9;
  }
  window.addEventListener('resize', size);

  /* ---- what is on the stage. Scroll only opens the compact; after that a pan is chosen by touch and plays in place, on a clock. ---- */
  const BOOK = scenes.length, BOOK_T = 1.9, OUT_T = .5, holdOf = k => k === BOOK ? BOOK_T : scenes[k].tl.hold;
  const snapK = () => ({ pos: S.pos.clone(), tgt: S.tgt.clone(), ax: S.ax, ay: S.ay, fov: S.fov, lid: S.lid, flip: S.flip, mir: S.mir });
  const dimC = new THREE.Vector2(.5, .5), dimR = new THREE.Vector2(.3, .3); let dimStr = 1, dimWas = false;
  let dimFrom = 0;                 // going pan to pan the stage stays quiet; the light just moves
  let out = 0;                     // 0..1: the pigment of the pan being left is on its way out
  let cur = -1, L = 0, pending = null, from = K1, pre = 0, open = 0, auto = 0, autoRun = false, latched = false, beat = 0, frozen = false, acted = false, curReady = false, resting = false;
  function wake() { hot = Math.max(hot, 30); }
  function select(k) { if (k === 'book') k = BOOK; acted = true; latched = true; autoRun = true; wake(); if (k === cur && pending == null) return; pending = k === cur ? null : k; }
  function openNow() { acted = true; autoRun = true; wake(); }
  function preload(k) { if (k < 0 || k >= scenes.length || scenes[k]._pre) return; scenes[k]._pre = true; lookTex(k, 0); const o = scenes[k].obj; if (o) warmForm(o); }
  let autoAt = Infinity;           // when the compact may open by itself: set once everything is warm

  /* ---- pointer: the light and the eye follow it a little; pans and the mirror can be touched ---- */
  const ptr = { x: 0, y: 0, sx: 0, sy: 0, down: null };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let hover = -1, lidOpen = 0;
  const curPan = () => cur >= 0 && cur < BOOK ? scenes[cur].pan : -1;
  const onMirror = () => cur >= 0 && cur < BOOK && scenes[cur].mirror;
  function pick(cx, cy) {
    if (lidOpen < .9) return { pan: -1, mirror: false };
    ndc.set(cx / vw * 2 - 1, -(cy / vh) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hm = ray.intersectObject(mirror, false).length > 0, h = ray.intersectObjects(powders, false)[0];
    return { pan: h ? h.object.userData.pan : -1, mirror: hm && !h };
  }
  const overUI = e => e.target.closest && e.target.closest('a,button,label,form,input,select,textarea,summary,dialog,[data-still]');
  window.addEventListener('pointermove', e => {
    if (resting) return;
    if (e.pointerType !== 'touch') { ptr.x = e.clientX / vw * 2 - 1; ptr.y = e.clientY / vh * 2 - 1; hot = Math.max(hot, 40); }
    if (e.pointerType === 'touch' || overUI(e)) { if (hover !== -1) { hover = -1; api.onHover(-1); } document.body.style.cursor = ''; return; }
    const h = pick(e.clientX, e.clientY), hp = h.pan !== curPan() ? h.pan : -1;
    if (hp !== hover) { hover = hp; api.onHover(hover); }
    document.body.style.cursor = hover >= 0 || (h.mirror && onMirror()) || (cur < 0 && open < 1) ? 'pointer' : '';
  }, { passive: true });
  window.addEventListener('pointerdown', e => { ptr.down = { x: e.clientX, y: e.clientY, t: performance.now() }; }, { passive: true });
  window.addEventListener('pointerup', e => {
    const d = ptr.down; ptr.down = null;
    if (resting || !d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600 || overUI(e)) return;
    if (cur < 0 && open < 1) { openNow(); return; }                 // a touch on the closed compact opens it
    const h = pick(e.clientX, e.clientY);
    if (h.pan >= 0 && h.pan !== curPan()) { acted = true; api.go(h.pan); }
    else if (h.mirror && onMirror()) api.next(cur);
  }, { passive: true });

  /* ---- changing the look: a second sweep over the first, or a slow change in the mirror ---- */
  const re = { on: false, t: 0, k: -1, j: 0 };
  let shownJ = 0;
  function show(k, j) { if (k !== cur) return; re.on = true; re.t = 0; re.k = k; re.j = j; hot = 240;
    if (scenes[k].mirror) MU.tPhoto2.value = lookTex(k, j); else SU.tB.value = lookTex(k, j); }
  function finishRe() { const sc = scenes[re.k]; re.on = false;
    if (sc.mirror) { MU.tPhoto.value = MU.tPhoto2.value; MU.uCross.value = 0; } else { SU.tA.value = SU.tB.value; SU.uP2.value = 0; SU.uSeed.value += 31; PU.uSeed.value = SU.uSeed.value; } shownJ = re.j; }

  /* ---- quality: measured, and stepped down before smoothness is lost. Never below a floor that still looks right. ---- */
  const steps = phone
    ? [() => setN(.72), () => setDpr(1.5), () => mirrorSize(512), () => shadowSize(512), () => setDpr(1.25), () => setN(.72)]
    : [() => setDpr(1.5), () => setN(.72), () => mirrorSize(896), () => setDpr(1.25), () => shadowSize(512), () => setN(.72), () => setDpr(1)];
  function setDpr(v) { if (renderer.getPixelRatio() > v) { renderer.setPixelRatio(v); size(); } }
  function setN(f) { N = Math.max(NMIN, Math.round(N * f)); pgeo.setDrawRange(0, N); }
  function mirrorSize(v) { mirror.getRenderTarget().setSize(v, v); }
  function shadowSize(v) { key.shadow.mapSize.set(v, v); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
  let slow = .016, slowN = 0, level = 0;
  function measure(dt) {
    if (dt > .1) return;                                             // a single hitch (a compile, a tab switch) is not a slow machine
    slow = slow * .93 + dt * .07;
    if (++slowN > 70 && slow > .0195 && level < steps.length) { steps[level++](); slowN = 0; slow = .012; }      // cannot hold 60 a second: give something up
  }

  /* ---- the frame ---- */
  const WHITE = new THREE.Color(0xffffff), tmpV = V(0, 0, 0), tmpV2 = V(0, 0, 0), lightDir = V(0, 0, 0), right = V(0, 0, 0), up = V(0, 0, 0);
  let sy = window.scrollY, last = performance.now(), time = 0, lastT = -1, first = true, shownScene = -9;
  size();
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now;
    if (document.hidden) return;                                       // the tab is away: draw nothing
    if (resting) { if (!still) time += dt; drawWindows(dt, true); return; }      // a still covers the stage: only its own graphics are drawn
    const target = window.scrollY;
    if (snap || Math.abs(target - sy) > vh * 2) sy = target; else { sy += (target - sy) * (1 - Math.exp(-dt * 7.5)); if (Math.abs(target - sy) < .3) sy = target; }
    ptr.sx += (ptr.x - ptr.sx) * (1 - Math.exp(-dt * 5)); ptr.sy += (ptr.y - ptr.sy) * (1 - Math.exp(-dt * 5));
    if (target !== lastT) { lastT = target; hot = Math.max(hot, 6); if (target > 4) acted = true; }
    const moving = sy !== target || Math.abs(ptr.x - ptr.sx) + Math.abs(ptr.y - ptr.sy) > .002;
    const playing = vid.tex && vid.el && !vid.el.paused && cur === clipK;
    const running = !frozen && ((autoRun && open < 1) || pending != null || (cur >= 0 && L < holdOf(cur)) || (!latched && open >= 1 && cur < 0 && !still) || (!latched && !acted && !still && target < 4 && !autoRun));
    if (moving || re.on || playing || running || (grains.visible && !still)) hot = Math.max(hot, 3);
    if (hot <= 0) return; hot--;
    time += dt;
    if ((moving || running) && raw < .2 && !snap && !frozen) measure(raw);

    // the compact opens with the first short scroll, or by itself, or at a touch
    if (!frozen) {
      const p = clamp(sy / openSpan);
      if (still) open = latched || autoRun || p > .02 ? 1 : 0;
      else {
        if (!autoRun && !acted && !latched && warmed && now > autoAt && target < 4) autoRun = true;      // left alone, it opens by itself
        if (autoRun) auto = Math.min(1, auto + dt / (latched ? 1.1 : 1.6));
        open = latched ? Math.max(open, auto, p) : Math.max(p, auto);
        if (open >= 1 && !latched && cur < 0) { beat += dt; if (beat > .15) { latched = true; pending = 0; } } else if (open < 1) beat = 0;     // then the first pan plays, once, by itself
      }
      // the pan that has been chosen plays on a clock: touched, lifted, laid down, and held
      if (pending != null && open >= 1) {
        if (cur < 0 || cur === BOOK || out >= 1 || still) { from = snapK(); pre = cur === BOOK ? .5 : 0; dimFrom = cur >= 0 && cur < BOOK && pending < BOOK ? 1 : 0; cur = pending; pending = null; out = 0; L = still ? holdOf(cur) : -pre; }
        else out = Math.min(1, out + dt / OUT_T);                      // the pigment leaves first, from wherever it had got to
      } else if (cur >= 0) { const hold = holdOf(cur); if (L < hold) L = Math.min(hold, L + dt); }
    }

    let k = -1, local = 0, G = 0, T = 0, X = 0, P = 0, dimT = 0, ready = false, capOn = false, nameOn = false, mirAmt = 0;
    // the end of the page: the compact comes back and closes as the last section arrives
    const endP = endEl ? clamp((vh - endEl.getBoundingClientRect().top) / (vh * .7)) : 0;
    if (endP > 0) hot = Math.max(hot, 2);
    if (endP > 0) { mix(K1, KE, smoother(endP), 2); S.lid = 1 - lidCurve(clamp((endP - .15) / .75)); S.flip = 0; }
    else if (cur < 0) { mix(K0, K1, smoother((open - .04) / .96), phone ? 3 : 2); S.lid = lidCurve(open); }
    else if (cur === BOOK) { const e = clamp(L / BOOK_T); mix(from, KB, smoother(e / .8), 3); S.lid = lerp(from.lid, 0, smoother((e - .05) / .42)); S.flip = lerp(from.flip, 1, smoother((e - .4) / .5)); capOn = nameOn = e > .5; }
    else {
      k = cur; local = Math.max(0, L); const sc = scenes[k], tl = sc.tl, t = local;
      mix(from, sc.K, smoother((L + pre) / (.62 + pre)), from.flip > .5 ? 3 : from === K1 ? 0 : 1.6);
      S.pos.lerp(S.tgt, .03 * smooth(t / tl.hold));                      // a slow push in while it plays
      G = clamp((t - tl.g0) / (tl.g1 - tl.g0)); T = clamp((t - tl.t0) / (tl.t1 - tl.t0)); X = out;
      if (sc.show === 'stroke') { const st = (t - tl.t0) / (tl.t1 - tl.t0); P = st < .93 ? Math.max(0, ((st - .45) / .48 + .06) / 1.34) : .79 + .21 * clamp((st - .93) / .4); ready = P >= .97; }
      else if (sc.show === 'portrait') { P = clamp((t - tl.r0) / (tl.r1 - tl.r0)); ready = P >= .9; }
      else ready = t > 1;
      ready = ready && X <= 0;
      dimT = lerp(dimFrom, 1, smooth((t - .05) / .8)) * (pending != null && pending < BOOK ? 1 : 1 - smooth(out * 1.15));
      mirAmt = sc.mirror ? smooth((t - tl.pic) / .6) * (1 - smooth(out * 1.3)) : 0;      // the bride comes into the mirror after the brush has gone
      nameOn = t > tl.name && out <= 0; capOn = t > tl.more && out <= 0;
    }

    // the compact
    lid.rotation.x = -S.lid * OPEN; lidOpen = S.lid;
    mirror.visible = S.lid > .02;
    flip.rotation.z = Math.PI * S.flip; flip.rotation.y = Math.sin(Math.PI * S.flip) * -.35; flip.position.y = HC + Math.sin(Math.PI * S.flip) * (Math.max(W, D) * .42);
    blob.material.opacity = .62 * (1 - .75 * Math.sin(Math.PI * S.flip)); blob.scale.setScalar(1 + .25 * Math.sin(Math.PI * S.flip));
    MU.uMir.value = mirAmt;

    // the camera, with the subject placed off-centre by shifting the frame, not by turning the lens
    camera.fov = S.fov; camera.aspect = vw / vh;
    camera.position.copy(S.pos); camera.lookAt(S.tgt); camera.updateMatrixWorld();
    if (!reduced) { right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1); const d = S.pos.distanceTo(S.tgt) * .022;
      camera.position.addScaledVector(right, ptr.sx * d).addScaledVector(up, -ptr.sy * d * .7); camera.lookAt(S.tgt); }
    camera.setViewOffset(vw, vh, -(S.ax - .5) * vw, -(S.ay - .5) * vh, vw, vh);
    camera.updateMatrixWorld();
    key.position.set(-15 + ptr.sx * 7, 32, 17 + ptr.sy * 5);
    lightDir.copy(key.position).normalize().transformDirection(camera.matrixWorldInverse); sparkL.value.copy(lightDir);
    tmpV.set(.35 - ptr.sx * .4, .8, -.5).normalize().transformDirection(camera.matrixWorldInverse); sparkL2.value.copy(tmpV);

    // the pan that is being touched
    if (cur !== shownScene) { if (re.on) finishRe(); shownScene = cur; shown = -9; wantVideo(cur === clipK); preload(k); preload(k + 1); if (pending != null && pending < BOOK) preload(pending); }
    curReady = ready;
    if (endP > 0) k = -1;
    if (k >= 0) {
      const sc = scenes[k], r = api.rectFor(k), j = api.lookIdx[k], [px, pz, pw, pd] = LAY.pans[sc.pan];
      if (shown !== k) {
        shown = k; shownJ = re.on ? shownJ : j;
        swatch.position.set(r.x + r.w / 2, 1 - r.y - r.h / 2, 0); swatch.scale.set(r.w, r.h, 1);
        SU.uAxis.value = r.axis; SU.uSeed.value = 3 + k * 7.3; SU.uPig.value.set(sc.hex); SU.uPhoto.value = 1; SU.uTwo.value = 1; SU.uShape.value = sc.show === 'portrait' ? 1 : 0;
        SU.uFinish.value = sc.finish === 'shimmer' ? 1 : sc.finish === 'cream' ? 2 : 0; SU.uLeave.value = sc.leave === 'blown' ? 1 : sc.leave === 'swept' ? 2 : 0;
        if (sc.mirror) MU.tPhoto.value = lookTex(k, shownJ); else SU.tA.value = lookTex(k, shownJ);
        useForm(sc.obj);
        PU.uHasObj.value = sc.obj ? 1 : 0; PU.uShow.value = sc.mirror ? 2 : sc.show === 'portrait' ? 1 : 0; PU.uLeave.value = SU.uLeave.value; PU.uAxis.value = r.axis; PU.uSeed.value = SU.uSeed.value; PU.uTwo.value = 1;
        PU.uPig.value.set(sc.hex); if (sc.pan === 2) PU.uPig.value.lerp(WHITE, .12);
        PU.uRect.value.set(r.x * 2 - 1, 1 - (r.y + r.h) * 2, r.w * 2, r.h * 2); PU.uObjC.value.set((r.x + r.w / 2) * 2 - 1, 1 - (r.y + r.h / 2) * 2);
        PU.uObjS.value = Math.min(r.h * 2 / 2.9, r.w * 2 * (vw / vh) / (sc.obj === 'lipstick' ? 2.5 : 1.9)); PU.uPanC.value.set(px, 1.06, pz); PU.uPanS.value.set(pw, pd);
        PU.uSizeK.value = sc.show === 'portrait' ? 1.5 : 1; PU.uKeep.value = sc.show === 'portrait' ? .015 : 0;
        DU.uCap.value.set(-1, 0, phone ? 2 : .43, phone ? .3 : .62);
      }
      const asp = sc.mirror ? mW / mD : (r.w * vw) / (r.h * vh);
      if (sc.mirror) { cover(MU.uC1.value, MU.tPhoto.value, sc.looks[shownJ], asp); if (re.on) cover(MU.uC2.value, MU.tPhoto2.value, sc.looks[re.j], asp); }
      else { cover(SU.uCA.value, SU.tA.value, sc.looks[shownJ], asp); if (re.on) cover(SU.uCB.value, SU.tB.value, sc.looks[re.j], asp); }
      if (re.on) { re.t += dt / (sc.mirror ? .9 : 1.7); const e = reduced ? 1 : re.t; if (sc.mirror) MU.uCross.value = smooth(e); else SU.uP2.value = Math.max(.0001, e); if (e >= 1) finishRe(); }
      SU.uP.value = P; SU.uOut.value = X; SU.uTime.value = time; SU.uPtr.value.set(ptr.sx, -ptr.sy);
      PU.uG.value = G; PU.uT.value = T; PU.uX.value = X; PU.uTime.value = still ? 0 : time; PU.uPtr.value.set(ptr.sx, -ptr.sy); PU.uGone.value = sc.show === 'portrait' ? smooth(P * 1.3 - .15) : 0;
      PU.uVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      placeTouch(sc.pan, local);
      // where the light gathers
      if (sc.mirror) { tmpV.copy(mirrorCentre).project(camera); tmpV2.copy(mirrorCentre).add(right.set(mW / 2, 0, 0)).project(camera); }
      else { tmpV.set(px, 1.05, pz).project(camera); tmpV2.set(px + pw / 2, 1.05, pz + pd / 2).project(camera); }
      // the pool of light moves and changes strength smoothly; it never jumps, not even into or out of the mirror
      const rx = Math.abs(tmpV2.x - tmpV.x) * .5 + .02, ry = sc.mirror ? rx * .92 * vw / vh * (mD / mW) : rx * 1.1 * vw / vh * (pd / pw) * .9 + .02, rxx = sc.mirror ? rx * .92 : rx * 1.1;
      const kk = dimWas ? 1 - Math.exp(-dt * 5) : 1, strength = sc.mirror ? (phone ? .9 : .55) : 1;
      dimC.x += (tmpV.x * .5 + .5 - dimC.x) * kk; dimC.y += (tmpV.y * .5 + .5 - dimC.y) * kk; dimR.x += (rxx - dimR.x) * kk; dimR.y += (ry - dimR.y) * kk; dimStr += (strength - dimStr) * kk;
      DU.uC.value.copy(dimC); DU.uR.value.copy(dimR); DU.uDim.value = dimT * dimStr;
      swatch.visible = !sc.mirror && P > 0 && X < 1;
      grains.visible = G > 0 && X < 1;
    } else { swatch.visible = false; grains.visible = false; touch.visible = false; }
    dim.visible = k >= 0 && dimT > .002; dimWas = dim.visible;

    renderer.setClearColor(BG, 1); renderer.clear();
    renderer.render(scene, camera);
    if (swatch.visible || dim.visible || grains.visible) { renderer.clearDepth(); renderer.render(over, ortho); }
    if (endP > 0) api.onState({ intro: false, open: false, scene: 'end', on: endP > .55, detail: false, ready: false, next: -1, end: true });
    else api.onState({ intro: cur < 0 && pending == null && open < (phone ? .16 : short ? 2 : .5),      /* the headline stays while there is room beside the compact */ open: still && cur < 0 && open >= 1 && pending == null, scene: cur === BOOK ? 'book' : cur, on: nameOn, detail: capOn, ready,
      next: pending != null && pending < BOOK && cur >= 0 && cur < BOOK && out > .55 ? pending : -1, end: false });
    drawWindows(dt, false);
    if (first) { first = false; api.ready(); autoAt = Math.max(now + 400, 2000); }
  }
  renderer.setClearColor(BG, 1);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); resting = true; document.documentElement.classList.remove('gl-ready'); });
  canvas.addEventListener('webglcontextrestored', () => { resting = false; hot = 60; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = performance.now(); hot = Math.max(hot, 10); } else if (vid.el) vid.el.pause(); });
  // Warming, a slice a frame so the page always answers. Before the first live frame: the programs the closed compact needs
  // (handed to the driver one object a frame, compiled off the main thread where the browser can, then waited for together),
  // each texture, and one hidden draw for the shadows. After it, behind the live closed compact: the programs the mirror pass
  // and the pigment need. The lid does not open by itself until all of that has finished.
  const parts = [mirror, touch, swatch, dim, grains], showAll = () => { const keep = parts.map(o => o.visible); parts.forEach(o => { o.visible = true; }); return keep; }, putBack = keep => parts.forEach((o, n) => { o.visible = keep[n]; });
  const warmRT = new THREE.WebGLRenderTarget(64, 64);
  const compileAll = async (root, cam, lights, target, label) => {
    const list = [], waits = []; root.traverse(o => { if (o.material && (o.isMesh || o.isPoints)) list.push(o); });
    for (const o of list) { const keep = showAll(); try { if (target) renderer.setRenderTarget(warmRT); waits.push(renderer.compileAsync ? renderer.compileAsync(o, cam, lights) : (renderer.compile(o, cam, lights), null)); } catch (e) {} renderer.setRenderTarget(null); putBack(keep); await tick(label); }
    try { await Promise.all(waits); } catch (e) {}
    await tick(label + ', ready');
  };
  const hiddenDraw = async (label, draw, onScreen) => { const keep = showAll(), lx = lid.rotation.x; lid.rotation.x = -OPEN; touch.position.set(0, 3, 0); if (!onScreen) renderer.setRenderTarget(warmRT); try { draw(); } catch (e) {} renderer.setRenderTarget(null); putBack(keep); lid.rotation.x = lx; hot = Math.max(hot, 3); await tick(label); };
  let warmed = false;
  await tick('marks');
  await compileAll(scene, camera, scene, false, 'program');
  { const seen = new Set(); scene.traverse(o => [].concat(o.material || []).forEach(m => ['map', 'normalMap', 'roughnessMap', 'clearcoatNormalMap', 'alphaMap'].forEach(key => { if (m[key] && m[key].image) seen.add(m[key]); })));
    for (const t of seen) { try { renderer.initTexture(t); } catch (e) {} await tick('texture'); } }
  camera.aspect = vw / vh; camera.position.copy(K0.pos); camera.lookAt(K0.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  { const keep = parts.map(o => o.visible); try { renderer.clear(); renderer.render(scene, camera); } catch (e) {} putBack(keep); await tick('draw, closed'); }      // on the hidden canvas: shadows and anything left
  preload(0);
  (async () => {          // behind the live, closed compact
    await compileAll(over, ortho, over, false, 'program, pigment');
    await compileAll(scene, camera, scene, true, 'program, mirror');
    await hiddenDraw('draw, mirror', () => { renderer.clear(); renderer.render(scene, camera); });
    // the still sections' pictures: one draw of their two slots into a corner, and one copy out to a 2D canvas, so neither is new on the first scroll
    { const keep = slots.map(sl => [sl.sw.visible, sl.gr.visible]); slots.forEach(sl => { sl.sw.visible = sl.gr.visible = true; }); renderer.setScissorTest(true); renderer.setScissor(0, 0, 4, 4);
      try { renderer.render(over2, ortho); } catch (e) {} renderer.setScissorTest(false); slots.forEach((sl, n) => { sl.sw.visible = keep[n][0]; sl.gr.visible = keep[n][1]; }); hot = Math.max(hot, 3); await tick('draw, windows'); }
    if (wins[0]) { try { wins[0].el.width = wins[0].el.height = 2; wins[0].ctx.drawImage(canvas, 0, 0, 2, 2, 0, 0, 2, 2); } catch (e) {} hot = Math.max(hot, 3); await tick('copy'); }
    for (let n = 0; n < 60 && !lookTex(0, 0)._ok; n++) await new Promise(r => setTimeout(r, 50));
    warmRT.dispose(); warmed = true; hot = Math.max(hot, 3); timings.push(['warm at', Math.round(performance.now())]);
  })();
  // the rest waits until it is asked for or the stage is idle: the pigment objects and the other pans' photographs
  { const jobs = scenes.map((_, k) => () => preload(k));
    // and what the sections further down will draw with, so the first scroll into them does not wait for it
    wins.forEach(w => { if (w.kind === 'portrait') jobs.unshift(() => tex(api.photo(w.el.dataset.src))); if (w.kind === 'jhumka') jobs.push(() => warmForm('jhumka')); if (w.kind === 'mark') jobs.push(() => warmForm('mark')); });
    (function next() { const j = jobs.shift(); if (!j) return; idle(() => { if (cur >= 0 && L < holdOf(cur)) { jobs.unshift(j); setTimeout(next, 400); return; } try { j(); } catch (e) {} setTimeout(next, 500); }); })(); }
  requestAnimationFrame(frame);

  return {
    timings: () => timings,
    select, open: openNow, show,
    canShow: k => k === cur && curReady && !re.on && scenes[k].show !== 'portrait',
    act: (kind, what) => { wins.forEach(w => { if (w.kind === kind) { w[what] = true; w.t2 = 0; } }); },
    rest: on => { if (on === resting) return; resting = on; if (!on) { last = performance.now(); hot = Math.max(hot, 20); wantVideo(cur === clipK); } else if (vid.el) vid.el.pause(); },
    quality: () => ({ level, dpr: renderer.getPixelRatio(), grains: N }),
    state: () => ({ scene: cur === BOOK ? 'book' : cur, at: +L.toFixed(3), out: +out.toFixed(2), open: +open.toFixed(3), pending }),
    // for captures and tests: put the stage in an exact state and hold it there
    debug: (k, l, o, x) => { frozen = true; acted = true; latched = true; open = o == null ? 1 : o; pending = null; if (k === 'book') k = BOOK; if (k !== cur) { from = k === BOOK && cur >= 0 ? scenes[cur].K : k > 0 ? scenes[k - 1].K : K1; pre = 0; cur = k; } L = k < 0 ? 0 : l * holdOf(k); out = x || 0; hot = 30; }
  };
}
