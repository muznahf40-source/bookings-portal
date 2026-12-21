/* The lipstick in the hero: built from code, lit like a product shot, drawn on a transparent canvas that covers
   the hero, so it lies straight on the page with its own soft shadow. The camera looks straight down at the page
   and one unit of the scene is one CSS pixel, so the page (next.js) can say exactly where the tip touches.
   This file only makes the object and poses it. The stroke it leaves, the title and the timing are the page's. */
import * as THREE from 'three';

const DEG = Math.PI / 180;
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const slice = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

/* Proportions, in units of the case radius. The page reads LEN to fit the lipstick into the room it has. */
const R_CASE = 1, Y_FOOT = .2, Y_BODY = 3.3, Y_COLLAR = 3.6, R_TUBE = .84, Y_TUBE = 5.7, R_BULLET = .67, SLANT = .78;
const Y_FACE = Y_TUBE + 1.0 + SLANT * R_BULLET;      // the middle of the slanted face
export const LEN = Y_FACE + SLANT * R_BULLET;        // foot to the very tip
export const REACH = Y_FACE;                         // foot to where the face touches the page

/* a lathe profile with its corners eased, so an edge catches a line of light instead of being razor sharp */
function eased(pts, r) {
  const out = [], V = (x, y) => out.push(new THREE.Vector2(Math.max(0, x), y));
  pts.forEach((p, i) => {
    const a = pts[i - 1], c = pts[i + 1];
    if (!a || !c) { V(p[0], p[1]); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lc = Math.hypot(c[0] - p[0], c[1] - p[1]), k = Math.min(p[2] || r, la * .42, lc * .42), e = Math.min(k * .25, .012);
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], uc = [(c[0] - p[0]) / lc, (c[1] - p[1]) / lc];
    const A = [p[0] + ua[0] * k, p[1] + ua[1] * k], C = [p[0] + uc[0] * k, p[1] + uc[1] * k];
    V(A[0] + ua[0] * e, A[1] + ua[1] * e);      // a point just before the corner keeps the flat beside it flat
    for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; V(u * u * A[0] + 2 * u * t * p[0] + t * t * C[0], u * u * A[1] + 2 * u * t * p[1] + t * t * C[1]); }
    V(C[0] + uc[0] * e, C[1] + uc[1] * e);
  });
  return out;
}

/* the bullet: a cylinder whose top is cut on a slant, with a softened rim and the slightest dome on the face */
function bulletGeometry(R, y0, yFace, k) {
  const seg = 96, fil = R * .16, zone = 2.3 * k * R, prof = [];
  const wallTop = yFace - fil, nWall = 26;
  for (let i = 0; i <= nWall; i++) { const t = i / nWall; prof.push([R, y0 + (wallTop - y0) * (t * t * (3 - 2 * t) * .35 + t * .65)]); }
  for (let j = 1; j <= 8; j++) { const a = j / 8 * Math.PI / 2; prof.push([R - fil + fil * Math.cos(a), wallTop + fil * Math.sin(a)]); }
  for (let j = 1; j <= 10; j++) prof.push([(R - fil) * (1 - j / 10), yFace]);
  const pos = [], idx = [], n = prof.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) {
    const th = j / seg * Math.PI * 2, r = prof[i][0], x = r * Math.cos(th), z = r * Math.sin(th);
    const w = smooth((prof[i][1] - (yFace - zone)) / zone), dome = i > nWall ? .05 * R * (1 - (r / R) * (r / R)) : 0;
    pos.push(x, prof[i][1] + k * x * w + dome, z);
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export async function init(o) {
  const canvas = o.canvas, css = getComputedStyle(document.documentElement);
  const col = (n, d) => new THREE.Color((css.getPropertyValue(n) || '').trim() || d), white = new THREE.Color(0xffffff);
  const cAccent = col('--m-accent', '#ab3a55'), cCase = col('--m-case', '#3a221c'), cMetal = col('--m-shimmer', '#d9a48f'), cGround = col('--m-ground', '#f6e2da');

  // the context is asked for here, quietly: if there is none the page shows its still instead
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
  if (!context) throw new Error('no WebGL 2 context');
  await slice();
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 6000);
  camera.position.set(0, 0, 3000);
  await slice();

  /* ---- the studio: only ever seen as reflections. Above the page it is dim, with one broad softbox and two thin
     strip lights that run the length of the lipstick; below is the bright blush page itself. ---- */
  const env = new THREE.Scene(), rig = new THREE.Group(); env.add(rig);
  { const g = new THREE.SphereGeometry(200, 48, 24), p = g.attributes.position, c = [], lo = cGround.clone().multiplyScalar(1.0), hi = cGround.clone().multiplyScalar(.16), mid = cGround.clone().multiplyScalar(.36);
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i) / 200, t = smooth((z + .06) / .22), v = lo.clone().lerp(mid.clone().lerp(hi, smooth(z / .6)), t); c.push(v.r, v.g, v.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    env.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }))); }
  const glow = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const e = smooth(Math.min(x, 127 - x) / 22) * smooth(Math.min(y, 127 - y) / 22) * 255; d.data.set([e, e, e, 255], (y * 128 + x) * 4); }
    g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
  /* a light panel at a distance, at an angle from straight above (alpha, toward +side or -side of the lipstick), its long side along the lipstick */
  const panel = (parent, alphaDeg, along, wide, long, r, g, b) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(long, wide), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), map: glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const a = alphaDeg * DEG; m.position.set(along, Math.sin(a) * 120, Math.cos(a) * 120); m.rotation.x = -a; parent.add(m); return m;
  };
  // in the rig's own frame the lipstick lies along x; +y is its upper side on screen
  const softbox = panel(rig, 30, 0, 44, 330, 11, 10.1, 9.2);          // the broad softbox, upper side
  panel(rig, -52, 10, 9, 360, 7, 6.2, 5.4);         // a thin strip on the other side: one clean line down the metal
  panel(rig, 76, 0, 12, 300, 2.2, 1.9, 1.7);        // a low one behind, for the edge
  const overhead = panel(env, 0, 0, 40, 40, 1.2, 1.1, 1.0);          // a little straight above, so flat faces are never dead
  const hairline = panel(rig, 22, 0, 5, 340, 20, 18.5, 17);      // for the lacquer only: one hard, narrow light in place of the softbox, so it shows a sharp line on deep espresso
  const pm = new THREE.PMREMGenerator(renderer);
  let envTarget = null, envLacquer = null, rigAt = null, lacquer = null;
  function aimStudio(headDeg) {      // the strips follow the direction the lipstick lies in. Two studios are kept: one for the metal and the bullet, a harder one for the lacquer.
    if (rigAt != null && Math.abs(rigAt - headDeg) < 6) return;
    rigAt = headDeg; rig.rotation.z = -headDeg * DEG + (headDeg > 90 ? Math.PI : 0);
    studioSoft(); studioHard();
  }
  function studioSoft() { softbox.visible = overhead.visible = true; hairline.visible = false; const next = pm.fromScene(env, .012, .1, 1000); scene.environment = next.texture; if (envTarget) envTarget.dispose(); envTarget = next; }
  function studioHard() { softbox.visible = overhead.visible = false; hairline.visible = true; const hard = pm.fromScene(env, .004, .1, 1000); if (lacquer) lacquer.envMap = hard.texture; if (envLacquer) envLacquer.dispose(); envLacquer = hard; }
  await slice();

  /* ---- the light that casts the shadow, from the upper left, and the page that catches it ---- */
  const key = new THREE.DirectionalLight(0xfff1e6, 1.7);
  key.castShadow = true; key.shadow.mapSize.set(o.small ? 512 : 1024, o.small ? 512 : 1024); key.shadow.radius = 5; key.shadow.blurSamples = 16; key.shadow.bias = -.0004;
  scene.add(key, key.target);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ color: cCase.clone().lerp(cAccent, .25), opacity: .27 }));
  page.receiveShadow = true; scene.add(page);

  /* ---- materials ---- */
  const gold = cMetal.clone().lerp(new THREE.Color('#e9a273'), .55);
  const metal = new THREE.MeshStandardMaterial({ color: gold, metalness: 1, roughness: .17, envMapIntensity: 1.25 });
  const polished = new THREE.MeshStandardMaterial({ color: gold.clone().lerp(white, .12), metalness: 1, roughness: .07, envMapIntensity: 1.3 });
  const cream = new THREE.MeshPhysicalMaterial({ color: cAccent.clone().multiplyScalar(.8), roughness: .46, sheen: .22, sheenColor: cAccent.clone().lerp(white, .35), sheenRoughness: .5, clearcoat: .3, clearcoatRoughness: .28, envMapIntensity: .62 });
  // the lacquered base carries her mark in foil, set along its length
  const MW = 1024, MH = 512, mapC = document.createElement('canvas'), ormC = document.createElement('canvas'); mapC.width = ormC.width = MW; mapC.height = ormC.height = MH;
  const mapT = new THREE.CanvasTexture(mapC), ormT = new THREE.CanvasTexture(ormC); mapT.colorSpace = THREE.SRGBColorSpace; mapT.wrapS = ormT.wrapS = THREE.RepeatWrapping;
  mapT.anisotropy = ormT.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let markFlip = null;
  function mark(flip) {
    if (flip === markFlip) return; markFlip = flip;
    [[mapC, '#' + cCase.clone().multiplyScalar(.34).getHexString(), '#' + gold.getHexString()], [ormC, 'rgb(0,170,0)', 'rgb(0,52,255)']].forEach(([c, bg, fg]) => {
      const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = bg; g.fillRect(0, 0, MW, MH);
      g.translate(MW * .5, MH * .5); g.rotate(flip ? -Math.PI / 2 : Math.PI / 2);
      g.fillStyle = fg; g.font = '600 150px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('m.', 0, 42);
    });
    mapT.needsUpdate = ormT.needsUpdate = true;
  }
  mark(false);
  lacquer = new THREE.MeshPhysicalMaterial({ map: mapT, roughnessMap: ormT, metalnessMap: ormT, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.15 });
  { const h = o.head == null ? 60 : o.head; rigAt = h; rig.rotation.z = -h * DEG + (h > 90 ? Math.PI : 0); studioSoft(); await slice(); studioHard(); }

  /* ---- the lipstick. Its own frame: the foot at y = 0, the tip up the y axis. ---- */
  const stick = new THREE.Group(), lathe = (pts, r, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(eased(pts, r), 112), mat); m.castShadow = true; stick.add(m); return m; };
  lathe([[0, .05], [.56, .05, .02], [.6, 0, .02], [R_CASE - .02, 0, .07], [R_CASE + .02, .1, .03], [R_CASE + .02, Y_FOOT, .02], [R_CASE - .03, Y_FOOT]], .04, metal);                                   // the foot ring
  lathe([[R_CASE - .012, Y_FOOT - .01], [R_CASE - .012, Y_BODY + .01]], 0, lacquer);                                                                                    // the lacquered body
  lathe([[R_CASE - .03, Y_BODY], [R_CASE + .02, Y_BODY, .02], [R_CASE + .02, Y_BODY + .1, .02], [R_CASE - .02, Y_BODY + .13, .02], [R_CASE - .02, Y_COLLAR, .05], [R_TUBE - .02, Y_COLLAR]], .03, metal);      // the collar
  lathe([[R_TUBE, Y_COLLAR - .02], [R_TUBE, Y_TUBE - .2, .02], [R_TUBE + .03, Y_TUBE - .17, .015], [R_TUBE + .03, Y_TUBE, .035], [R_BULLET + .035, Y_TUBE, .01], [R_BULLET + .035, Y_TUBE - .2]], .02, polished);      // the inner tube and its rolled lip
  { const m = new THREE.Mesh(bulletGeometry(R_BULLET, Y_TUBE - .3, Y_FACE, SLANT), cream); m.castShadow = true; stick.add(m); }
  scene.add(stick);
  mapT.repeat.set(1, 1);
  await slice();

  /* ---- posing ---- */
  const zUp = new THREE.Vector3(0, 0, 1), yAxis = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), tip = new THREE.Vector3(), off = new THREE.Vector3(), mid = new THREE.Vector3();
  const ELEV = 44 * DEG;                  // how steeply it is held while it draws: seen mostly from the side, a little from its foot
  const REST_ROLL = 128 * DEG;            // lying down, turned so the face shows three-quarters on
  /* head: the screen angle, clockwise from "to the right", of the direction from the tip to the foot */
  function aim(q, headDeg, elev, roll) {
    const h = headDeg * DEG;
    Y.set(-Math.cos(h) * Math.cos(elev), Math.sin(h) * Math.cos(elev), -Math.sin(elev));
    X.copy(zUp).addScaledVector(Y, -zUp.dot(Y)).normalize(); Z.crossVectors(X, Y);
    M.makeBasis(X, Y, Z); q.setFromRotationMatrix(M); q.multiply(qr.setFromAxisAngle(yAxis, roll));
  }
  let W = 1, H = 1, S = 40, last = null;
  function size(w, h) {
    W = Math.max(1, w); H = Math.max(1, h); renderer.setSize(W, H, false);
    camera.left = 0; camera.right = W; camera.top = 0; camera.bottom = -H; camera.updateProjectionMatrix();
    page.scale.set(W * 3, H * 3, 1); page.position.set(W / 2, -H / 2, 0);
  }
  /* p: { S, ax, ay, ah: the tip on the page while drawing and the way the body leans; bx, by, bh: where it lies at rest;
          k: 0 drawing .. 1 at rest; lift: px off the page; turn: a little roll (radians); lx, ly: -1..1, leans the key light } */
  function pose(p) {
    last = p; S = p.S; stick.scale.setScalar(S);
    const k = smooth(p.k), flip = p.bh > 90;
    // it is laid down by swinging round and lowering together (the heading, the tilt and the turn each go their own way), so it never stands on end
    aim(stick.quaternion, p.ah + (p.bh - p.ah) * k, ELEV * (1 - k) * (1 - k), ((flip ? -REST_ROLL : REST_ROLL) + (p.turn || 0)) * k);
    tip.set(p.ax + (p.bx - p.ax) * k, -(p.ay + (p.by - p.ay) * k), S * (.04 + (R_CASE + .02 - .04) * k) + (p.lift || 0) + Math.sin(Math.PI * k) * S * 1.1);
    off.set(0, REACH, 0).multiplyScalar(S).applyQuaternion(stick.quaternion);
    stick.position.copy(tip).sub(off);
    mid.set(0, REACH * .5, 0).multiplyScalar(S).applyQuaternion(stick.quaternion).add(stick.position);
    const span = LEN * S * .95; key.shadow.camera.left = -span; key.shadow.camera.right = span; key.shadow.camera.top = span; key.shadow.camera.bottom = -span; key.shadow.camera.near = 10; key.shadow.camera.far = span * 6; key.shadow.camera.updateProjectionMatrix();
    key.target.position.copy(mid); key.target.updateMatrixWorld();
    off.set(-.3 + (p.lx || 0) * .16, .36 - (p.ly || 0) * .12, .88).normalize().multiplyScalar(span * 3); key.position.copy(mid).add(off);
    mark(flip); mapT.offset.x = ormT.offset.x = .25 + (flip ? -REST_ROLL : REST_ROLL) / (Math.PI * 2);      // the mark faces up when it lies at rest
    aimStudio(p.bh);
  }
  function render() { renderer.render(scene, camera); }

  // everything is compiled before the first frame is asked for, off the main thread where the browser can
  size(o.host.clientWidth, o.host.clientHeight);
  pose({ S: 40, ax: W / 2, ay: H / 2, ah: 60, bx: W / 2, by: H / 2, bh: o.head == null ? 60 : o.head, k: 1 });
  if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
  await slice();
  renderer.setScissorTest(true); renderer.setScissor(0, 0, 2, 2); render(); renderer.setScissorTest(false);      // the shadow pass and the textures are made ready on a frame nobody sees
  renderer.clear();
  await slice();

  let lost = false;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (o.lost) o.lost(); });

  return {
    LEN, REACH, size, pose, render: () => { if (!lost) render(); },
    /* where the lipstick is on the page just now: its tip and its foot, in the host's pixels (for the pointer) */
    ends() { off.set(0, LEN, 0).multiplyScalar(S).applyQuaternion(stick.quaternion).add(stick.position); return { tx: off.x, ty: -off.y, fx: stick.position.x, fy: -stick.position.y, r: S }; },
    /* a square picture of the lipstick lying at rest, with its shadow, for the page to show where there is no WebGL (this is how media/lipstick-*.webp were made) */
    still(headDeg, px) {
      const keep = last, w0 = W, h0 = H, s = px / (LEN * 1.5), c = px / 2, h = headDeg * DEG, half = REACH * s / 2;
      renderer.setPixelRatio(1); size(px, px);
      pose({ S: s, ax: 0, ay: 0, ah: headDeg, bx: c - Math.cos(h) * half, by: c - Math.sin(h) * half, bh: headDeg, k: 1 }); render();
      const url = canvas.toDataURL('image/png');
      renderer.setPixelRatio(DPR); size(w0, h0); if (keep) { pose(keep); render(); }
      return url;
    }
  };
}
