// Mioza · Time to Make. A self-contained mobile camp with three robotic arms.
// Drag or use the range control to travel from repair to cooking to printmaking.
// Distance units are metres. The camper faces +X and its cutaway faces +Z.
const LEFT = { az: -0.95, el: 0.27, d: 13, at: [0.15, 1.3, -1.15] };      // from behind, the servers beyond
const NEAR = { az: 0.06, el: 0.14, d: 5.9, at: [-1.28, 1.5, -0.2] };        // the dip: bed, bathroom, kitchen and desk
const RIGHT = { az: 1.2, el: 0.27, d: 14.1, at: [0.15, 1.36, -1.37] };         // from the front, the farm and the workshop beyond
const FIRST = 0.655;                                                        // the angle it starts at: the whole van, its front and its open side together
const WIDE = 0.36;                                                          // how wide the bell is, where the slider goes from -1 to 1
const C = { pink: 0xF2A9BE, rose: 0xDE8FA6, sage: 0x477774, mint: 0xCFE0DE, dark: 0x3B3942, wood: 0xD9B98C, oak: 0xB98F5E, white: 0xFCFCFD, amber: 0xFFD98A, grass: 0xE1EFDF, leaf: 0x8DB596, red: 0xC65B45 };
let T, gl, cam, scene, raf = 0, last = 0;

// ------------------------------------------------------------------------------------------------ small makers
const mats = {};
function mat(color, o) {
  const k = color + JSON.stringify(o || 0);
  return mats[k] || (mats[k] = new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.8 }, o)));
}
const glow = (color) => mats['g' + color] || (mats['g' + color] = new T.MeshBasicMaterial({ color }));
const asMat = (m) => (typeof m === 'number' ? mat(m) : m);
function add(p, geo, m, x, y, z) {
  const o = new T.Mesh(geo, asMat(m)); o.position.set(x || 0, y || 0, z || 0);
  o.castShadow = o.receiveShadow = !o.material.transparent; p.add(o); return o;
}
const group = (p, x, y, z, ry) => { const g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); g.rotation.y = ry || 0; p.add(g); return g; };
const box = (p, w, h, d, m, x, y, z) => add(p, new T.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (p, r1, r2, h, m, x, y, z, n) => add(p, new T.CylinderGeometry(r1, r2, h, n || 18), m, x, y, z);
const ball = (p, r, m, x, y, z) => add(p, new T.SphereGeometry(r, 14, 9), m, x, y, z);
// a box with soft edges; (x, y, z) is its middle
function soft(p, w, h, d, r, m, x, y, z) {
  r = Math.min(r, Math.min(w, h, d) * 0.49); const e = 0.00001, q = r - e, s = new T.Shape();
  s.absarc(e, e, e, -Math.PI / 2, -Math.PI, true); s.absarc(e, h - q * 2, e, Math.PI, Math.PI / 2, true);
  s.absarc(w - q * 2, h - q * 2, e, Math.PI / 2, 0, true); s.absarc(w - q * 2, e, e, 0, -Math.PI / 2, true);
  const g = new T.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: q, bevelThickness: r, curveSegments: 2 });
  g.center(); return add(p, g, m, x, y, z);
}
// a rounded rectangle as a shape or a hole: from (x0, y0) to (x1, y1)
function pane(x0, y0, x1, y1, r, Kind) {
  const s = new (Kind || T.Path)();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
}

// ------------------------------------------------------------------------------------------------ the van's body
const W = 2.1, FLOOR = 0.8, WHEELS = [-2.3, 2.1];
function body(g, enamel = "#ED88A2", belt = "#AC4961") {
  // two colours by height: pink below, a darker line, white above
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 300;
  const c = cv.getContext('2d'); c.fillStyle = '#FFF5DD'; c.fillRect(0, 0, 4, 300); c.fillStyle = enamel; c.fillRect(0, 180, 4, 120); c.fillStyle = belt; c.fillRect(0, 174, 4, 7);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
  const paint = new T.MeshStandardMaterial({ map: tx, roughness: 0.45, side: T.DoubleSide });
  const glass = new T.MeshStandardMaterial({ color: 0xA9CBDA, roughness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, side: T.DoubleSide });
  const painted = (geo, z) => {
    const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, p.getY(i) / 3);
    return add(g, geo, paint, 0, 0, z);
  };
  // the outline from the back bumper, up, along the roof, down the windscreen and the nose; corners are [x, y, roundness]
  const K = [[-3.6, 0.45, 0], [-3.55, 2.6, 0.3], [1.35, 2.66, 0.4], [2.35, 1.55, 0.12], [3.0, 1.28, 0.25], [3.08, 0.45, 0]].map((k) => ({ p: new T.Vector2(k[0], k[1]), r: k[2] }));
  const out = []; let g0 = 0, g1 = 0;
  K.forEach((k, i) => {
    if (!k.r) out.push(k.p.clone());
    else {
      const a = K[i - 1].p.clone().sub(k.p).setLength(k.r).add(k.p), b = K[i + 1].p.clone().sub(k.p).setLength(k.r).add(k.p);
      for (let j = 0; j <= 8; j++) { const t = j / 8, u = 1 - t; out.push(new T.Vector2(u * u * a.x + 2 * u * t * k.p.x + t * t * b.x, u * u * a.y + 2 * u * t * k.p.y + t * t * b.y)); }
    }
    if (i === 2) { out.push(k.p.clone().lerp(K[3].p, 0.32)); g0 = out.length - 1; out.push(k.p.clone().lerp(K[3].p, 0.9)); g1 = out.length - 1; }
  });
  const inner = (t) => out.map((p, i) => {            // the same line, `t` further in
    const n = new T.Vector2();
    if (i > 0) { const d = p.clone().sub(out[i - 1]).normalize(); n.add(new T.Vector2(d.y, -d.x)); }
    if (i < out.length - 1) { const d = out[i + 1].clone().sub(p).normalize(); n.add(new T.Vector2(d.y, -d.x)); }
    return n.normalize().multiplyScalar(t).add(p);
  });
  const strip = (i, j, t) => { const s = new T.Shape(out.slice(i, j + 1).concat(inner(t).slice(i, j + 1).reverse())); return new T.ExtrudeGeometry(s, { depth: W - 0.1, bevelEnabled: false }); };
  painted(strip(0, g0, 0.06), -(W - 0.1) / 2); painted(strip(g1, out.length - 1, 0.06), -(W - 0.1) / 2);
  add(g, strip(g0, g1, 0.02), glass, 0, 0, -(W - 0.1) / 2);
  // the two sides, with round wheel arches, the cab windows, and on the near side the big opening
  const cab = [[1.0, 1.62], [2.04, 1.62], [1.42, 2.36], [1.0, 2.36]].map((a) => new T.Vector2(a[0], a[1]));
  const side = (holes) => {
    const s = new T.Shape(out); const R = 0.43, dy = 0.09, a = Math.asin(dy / R), dx = Math.cos(a) * R;
    [WHEELS[1], WHEELS[0]].forEach((x) => { s.lineTo(x + dx, 0.45); s.absarc(x, 0.36, R, a, Math.PI - a, false); });
    s.closePath(); s.holes = holes;
    return new T.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 3, curveSegments: 20 });
  };
  const far = [[-3.2, 1.62, -2.2, 2.15], [-0.95, 1.62, 0.75, 2.15]];
  painted(side([new T.Path(cab), pane(-3.32, 0.88, 0.72, 2.4, 0.2)]), W / 2 - 0.07);
  painted(side([new T.Path(cab), ...far.map((f) => pane(f[0], f[1], f[2], f[3], 0.1))]), -W / 2 + 0.03);
  [W / 2 - 0.05, -W / 2 + 0.05].forEach((z) => add(g, new T.ShapeGeometry(new T.Shape(cab)), glass, 0, 0, z));
  far.forEach((f) => add(g, new T.ShapeGeometry(pane(f[0], f[1], f[2], f[3], 0.1, T.Shape)), glass, 0, 0, -W / 2 + 0.05));

  // under, wheels, lamps, bumpers, mirrors
  box(g, 6.2, 0.26, 1.3, C.dark, -0.25, 0.56, 0);
  WHEELS.forEach((x) => [-1, 1].forEach((s) => {
    const w = group(g, x, 0.36, s * (W / 2 - 0.15)); w.rotation.x = Math.PI / 2;
    cyl(w, 0.36, 0.36, 0.24, C.dark, 0, 0, 0, 40); cyl(w, 0.21, 0.21, 0.26, C.white, 0, 0, 0, 32); cyl(w, 0.07, 0.07, 0.29, C.rose, 0, 0, 0);
  }));
  soft(g, 0.2, 0.22, W + 0.06, 0.08, C.sage, 3.08, 0.5, 0); soft(g, 0.2, 0.22, W + 0.06, 0.08, C.sage, -3.6, 0.5, 0);
  [-1, 1].forEach((s) => {
    const l = cyl(g, 0.15, 0.15, 0.08, C.white, 3.05, 0.95, s * 0.72); l.rotation.z = Math.PI / 2;
    const b = cyl(g, 0.115, 0.115, 0.1, glow(0xFFEDB8), 3.055, 0.95, s * 0.72); b.rotation.z = Math.PI / 2;
    soft(g, 0.06, 0.34, 0.14, 0.03, C.red, -3.6, 1.0, s * 0.86);
    soft(g, 0.1, 0.3, 0.18, 0.04, C.dark, 1.98, 1.72, s * (W / 2 + 0.2)); box(g, 0.04, 0.04, 0.2, C.dark, 1.98, 1.64, s * (W / 2 + 0.08));
  });
  soft(g, 0.06, 0.16, 0.8, 0.03, C.dark, 3.05, 0.95, 0);
  // on the roof: solar panels, and the round sensor that lets it drive itself
  [-2.45, -0.95].forEach((x) => { soft(g, 1.36, 0.05, 1.5, 0.02, 0x2F4058, x, 2.71, 0); for (let i = -1; i <= 1; i++) { box(g, 0.015, 0.012, 1.44, 0x6F86A3, x + i * 0.34, 2.737, 0); box(g, 1.3, 0.012, 0.015, 0x6F86A3, x, 2.737, i * 0.37); } });
  cyl(g, 0.17, 0.2, 0.1, C.white, 0.85, 2.7, 0); cyl(g, 0.14, 0.14, 0.11, C.dark, 0.85, 2.8, 0); cyl(g, 0.145, 0.145, 0.025, glow(C.pink), 0.85, 2.8, 0); cyl(g, 0.15, 0.15, 0.03, C.white, 0.85, 2.87, 0);
  soft(g, 0.9, 0.16, 0.42, 0.05, C.sage, -0.1, 0.22, W / 2 + 0.25);
  for(const x of [-.39,.19])strut(g,[x,.55,.93],[x,.221,1.28],.035,C.dark);
}

// ------------------------------------------------------------------------------------------------ inside the van
function inside(g) {
  const y = FLOOR, B = -0.95;                          // the floor, and the far wall
  box(g, 4.55, 0.06, W - 0.14, C.wood, -1.24, y - 0.03, 0);
  for (let i = 0; i < 6; i++) box(g, 4.5, 0.004, 0.012, C.oak, -1.24, y + 0.002, -0.75 + i * 0.3);
  box(g, 1.35, 0.06, W - 0.14, C.dark, 1.7, y - 0.03, 0);
  // the bed, across the back
  soft(g, 1.5, 0.36, 1.84, 0.03, C.oak, -2.74, y + 0.18, -0.02);
  [-3.08, -2.4].forEach((x) => { soft(g, 0.62, 0.26, 0.03, 0.01, C.wood, x, y + 0.18, 0.905); ball(g, 0.022, C.dark, x, y + 0.2, 0.93); });
  soft(g, 1.48, 0.2, 1.8, 0.08, C.white, -2.74, y + 0.46, -0.02);
  soft(g, 1.02, 0.15, 1.86, 0.07, C.pink, -2.5, y + 0.54, -0.02); soft(g, 0.24, 0.17, 1.87, 0.07, C.white, -2.92, y + 0.545, -0.02);
  [-0.46, 0.42].forEach((z) => { const p = soft(g, 0.34, 0.16, 0.66, 0.075, C.white, -3.24, y + 0.66, z); p.rotation.z = 0.35; });
  // the bathroom: tiled, with a shower and a toilet
  soft(g, 0.05, 1.68, 0.86, 0.02, C.white, -1.92, y + 0.85, B + 0.43); soft(g, 0.05, 1.68, 0.86, 0.02, C.white, -1.1, y + 0.85, B + 0.43);
  box(g, 0.78, 1.66, 0.03, C.mint, -1.51, y + 0.84, B + 0.02); box(g, 0.78, 0.05, 0.84, C.mint, -1.51, y + 0.03, B + 0.42);
  for (let i = 1; i < 8; i++) box(g, 0.78, 0.008, 0.006, C.white, -1.51, y + i * 0.21, B + 0.038);
  for (let i = 1; i < 4; i++) box(g, 0.008, 1.66, 0.006, C.white, -1.9 + i * 0.195, y + 0.84, B + 0.038);
  cyl(g, 0.014, 0.014, 1.0, C.sage, -1.72, y + 1.05, B + 0.08); const pipe = cyl(g, 0.014, 0.014, 0.24, C.sage, -1.72, y + 1.55, B + 0.2); pipe.rotation.x = Math.PI / 2;
  cyl(g, 0.09, 0.075, 0.03, C.sage, -1.72, y + 1.53, B + 0.32);
  soft(g, 0.3, 0.3, 0.14, 0.04, C.white, -1.38, y + 0.5, B + 0.12); soft(g, 0.22, 0.3, 0.28, 0.06, C.white, -1.38, y + 0.2, B + 0.3);
  const seat = cyl(g, 0.16, 0.13, 0.08, C.white, -1.38, y + 0.38, B + 0.4); seat.scale.z = 1.25; const lid = cyl(g, 0.11, 0.11, 0.085, C.mint, -1.38, y + 0.382, B + 0.4); lid.scale.z = 1.25;
  // the kitchen: cupboards, a stove with a pot, a sink, a shelf, and the robot hand that cooks
  soft(g, 1.06, 0.58, 0.54, 0.03, C.sage, -0.53, y + 0.3, B + 0.29); soft(g, 1.1, 0.05, 0.58, 0.02, C.wood, -0.53, y + 0.615, B + 0.3);
  [-0.87, -0.53, -0.19].forEach((x) => { soft(g, 0.31, 0.46, 0.03, 0.012, 0xA4B8B6, x, y + 0.32, B + 0.565); box(g, 0.12, 0.016, 0.02, C.white, x, y + 0.48, B + 0.59); });
  soft(g, 0.34, 0.015, 0.4, 0.007, C.dark, -0.85, y + 0.648, B + 0.3); cyl(g, 0.11, 0.1, 0.13, C.red, -0.85, y + 0.72, B + 0.3); cyl(g, 0.1, 0.1, 0.01, C.amber, -0.85, y + 0.782, B + 0.3);
  soft(g, 0.28, 0.02, 0.34, 0.01, 0x9AA3A8, -0.44, y + 0.64, B + 0.3); cyl(g, 0.012, 0.012, 0.2, C.dark, -0.44, y + 0.74, B + 0.08); box(g, 0.022, 0.02, 0.14, C.dark, -0.44, y + 0.84, B + 0.14);
  cook(g);
  soft(g, 1.02, 0.035, 0.2, 0.012, C.wood, -0.5, y + 1.43, B + 0.13);
  [[-0.86, C.rose], [-0.68, C.white], [-0.5, C.amber]].forEach((b) => cyl(g, 0.07, 0.04, 0.07, b[1], b[0], y + 1.485, B + 0.13));
  [-0.3, -0.18, -0.06].forEach((x, i) => { cyl(g, 0.04, 0.04, 0.11, [C.red, C.leaf, C.oak][i], x, y + 1.503, B + 0.13); cyl(g, 0.042, 0.042, 0.02, C.white, x, y + 1.565, B + 0.13); });
  // the desk: a laptop, a mug, a lamp, books, and a stool
  soft(g, 0.84, 0.045, 0.52, 0.018, C.wood, 0.5, y + 0.58, B + 0.28); [0.13, 0.87].forEach((x) => [0.08, 0.48].forEach((z) => cyl(g, 0.018, 0.014, 0.57, C.dark, x, y + 0.285, B + z)));
  soft(g, 0.36, 0.016, 0.24, 0.007, C.dark, 0.46, y + 0.612, B + 0.34);
  const scr = group(g, 0.46, y + 0.62, B + 0.22); scr.rotation.x = -0.25; soft(scr, 0.36, 0.24, 0.014, 0.006, C.dark, 0, 0.12, 0); box(scr, 0.33, 0.205, 0.002, glow(0xEAF6FF), 0, 0.122, 0.0085);
  [[0.02, 0.2, C.rose], [-0.02, 0.15, C.sage], [0.04, 0.1, C.amber], [-0.03, 0.06, C.rose]].forEach((l, i) => box(scr, 0.2 + (i % 2) * 0.06, 0.018, 0.002, glow(l[2]), l[0], l[1], 0.011));
  cyl(g, 0.036, 0.032, 0.085, C.pink, 0.76, y + 0.645, B + 0.38);
  cyl(g, 0.055, 0.06, 0.015, C.dark, 0.2, y + 0.61, B + 0.14); cyl(g, 0.008, 0.008, 0.3, C.dark, 0.2, y + 0.76, B + 0.14); add(g, new T.ConeGeometry(0.08, 0.11, 24, 1, true), mat(C.amber, { side: T.DoubleSide, emissive: 0xFFC860, emissiveIntensity: 0.5 }), 0.2, y + 0.93, B + 0.14);
  soft(g, 0.8, 0.035, 0.2, 0.012, C.wood, 0.52, y + 1.43, B + 0.13);
  [C.rose, C.sage, C.amber, C.dark, C.leaf, C.red, C.pink, C.sage].forEach((c, i) => { const h = 0.17 + ((i * 7) % 5) * 0.012, b = box(g, 0.045, h, 0.13, c, 0.2 + i * 0.052, y + 1.448 + h / 2, B + 0.13); if (i === 7) { b.rotation.z = -0.22; b.position.x += 0.025; } });
  cyl(g, 0.06, 0.045, 0.09, C.white, 0.82, y + 1.49, B + 0.13); [0, 1, 2, 3, 4].forEach((i) => { const l = ball(g, 0.045, C.leaf, 0.82 + Math.sin(i * 1.26) * 0.04, y + 1.585 + (i % 2) * 0.03, B + 0.13 + Math.cos(i * 1.26) * 0.04); l.scale.y = 1.5; });
  cyl(g, 0.16, 0.16, 0.06, C.rose, 0.46, y + 0.4, B + 0.78); cyl(g, 0.02, 0.02, 0.36, C.dark, 0.46, y + 0.2, B + 0.78); cyl(g, 0.13, 0.14, 0.02, C.dark, 0.46, y + 0.012, B + 0.78);
  const rug = cyl(g, 0.5, 0.5, 0.012, C.pink, -0.75, y + 0.008, 0.25, 40); rug.scale.x = 1.35; const rug2 = cyl(g, 0.36, 0.36, 0.014, C.white, -0.75, y + 0.009, 0.25, 40); rug2.scale.x = 1.4;
  // the cab: two seats, a dashboard, a wheel nobody has to hold
  [-0.48, 0.48].forEach((z) => { soft(g, 0.5, 0.18, 0.54, 0.07, C.sage, 1.35, y + 0.32, z); const b = soft(g, 0.16, 0.72, 0.52, 0.07, C.sage, 1.1, y + 0.72, z); b.rotation.z = 0.12; soft(g, 0.12, 0.2, 0.3, 0.05, C.sage, 1.04, y + 1.17, z); box(g, 0.34, 0.24, 0.4, C.dark, 1.35, y + 0.12, z); });
  soft(g, 0.5, 0.3, W - 0.2, 0.1, C.dark, 2.08, 1.28, 0);
  const st = add(g, new T.TorusGeometry(0.17, 0.018, 10, 32), C.white, 1.76, 1.5, -0.48); st.rotation.y = Math.PI / 2;
  // a string of small warm lamps along the opening
  for (let i = 0; i <= 14; i++) { const x = -3.2 + i * 0.275, d = 0.07 * Math.sin((i % 5) / 5 * Math.PI); ball(g, 0.024, glow(0xFFD27A), x, 2.36 - d, 0.9); }
  const lamp = new T.PointLight(0xFFD9A8, 3.2, 5, 2); lamp.position.set(-0.6, 2.2, 0.35); g.add(lamp);
  const lamp2 = new T.PointLight(0xFFD9A8, 2.2, 4, 2); lamp2.position.set(-2.6, 2.2, 0.35); g.add(lamp2);
}

// ------------------------------------------------------------------------------------------------ the places behind the van
function tree(p, x, z, s, round) {
  const g = group(p,x,0,z);
  g.scale.setScalar(s);
  let seed = Math.round(9000+x*173+z*311);
  const rand = () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const bark=0x674343;
  cyl(g,.045,.126,1.68,bark,0,.84,0,10);
  const snow = 0xfff5ff;
  if(round){
    // Little boughs show through the spaces between snow pillows.
    for(let i=0;i<8;i++){
      const a=i*2.4, r=i===7?0:.46+rand()*.12;
      const X=r*Math.cos(a), Z=r*Math.sin(a), y=i===7?2:1.27+.47*rand();
      const b=new T.Vector3(X,y-.73,Z);
      const twig=cyl(g,.035,.072,b.length(),bark,X/2,.73+b.y/2,Z/2,7);
      twig.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.normalize());
      const R=.35+rand()*.16;
      ball(g,R,[0x38635e,0x467568,0x305665][i%3],X,y,Z).scale.y=.93;
      const dome=add(g,new T.SphereGeometry(R*1.04,15,8,0,Math.PI*2,0,1.45),snow,X,y+R*.13,Z);
      dome.rotation.z=(rand()-.5)*.45;
      ball(g,R*.986,0xe4deef,X,y+R*.27,Z).scale.y=.36;
    }
    return;
  }
  // Each skirt is a continuous folded surface. Snow follows the ribs,
  // laps over the branch tips and curls back underneath the edge.
  const verts=[], colors=[], indices=[];
  for(let level=0;level<7;level++){
    const radius=.97-level*.108, bottom=.51+level*.344;
    const count=14-level, n=count*6, offset=rand()*6.28;
    const strength=Array.from({length:count},()=>.8+rand()*.24);
    const tint=[0x1f4548,0x245753,0x31685c,0x397568][Math.floor(level/2)];
    for(const ice of [false,true]){
      const rings=ice?[[0,.90],[.34,.62],[.67,.33],[.79,.22],[.78,.164],[.59,.15]]:[[0,.84],[.56,.42],[1,0],[.72,.035],[0,.19]];
      const start=verts.length/3;
      rings.forEach(([width,height],k)=>{
        const color=new T.Color(ice?[0xfff9ee,0xfff8ff,snow,0xe5ddf5,0xbab9df,0x9798bd][k]:tint);
        for(let i=0;i<n;i++){
          const a=offset+Math.PI*2*i/n;
          const rib=(1+Math.cos(i*Math.PI/3))*.5;
          const t=rib*strength[Math.round(i/6)%count];
          const d=radius*width*(.73+.31*t+.04*Math.sin(3*a));
          const y=bottom+height-width*(.14*t+.04*Math.sin(5*a))*(.46+radius*.54);
          verts.push(d*Math.cos(a),y,d*Math.sin(a));
          const light=.83+.17*t;
          colors.push(color.r*light,color.g*light,color.b*light);
          if(k){
            const j=start+(k-1)*n+i,q=start+(k-1)*n+(i+1)%n;
            indices.push(j,q,j+n,q,q+n,j+n);
          }
        }
      });
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  add(g,geo,mat(0xffffff,{vertexColors:true,side:T.DoubleSide}),0,0,0);
}

function eveningSky(){
  // A fixed western horizon, painted once. Cylindrical mapping keeps
  // the solar disc round and lets the clouds move naturally with the pan.
  const canvas=document.createElement('canvas');
  const w=canvas.width=4096,h=canvas.height=640;
  const ctx=canvas.getContext('2d'), unit=w/(Math.PI*2);
  const horizon=405, sx=w/2-.42*unit, sy=horizon-.06*unit;
  const gradient=ctx.createLinearGradient(0,horizon-168,0,horizon+74);
  [[0,'#302057'],[.29,'#573493'],[.47,'#8a50b9'],[.59,'#be71bb'],[.68,'#f8919c'],[.77,'#ffc561'],[.85,'#ffe493'],[1,'#f49f93']].forEach(([t,c])=>gradient.addColorStop(t,c));
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  function glowAt(r,opacity){
    const light=ctx.createRadialGradient(sx,sy,0,sx,sy,r);
    light.addColorStop(0,'rgba(255,255,181,'+opacity+')');
    light.addColorStop(.4,'rgba(255,199,65,'+opacity*.68+')');
    light.addColorStop(1,'rgba(255,165,55,0)');
    ctx.fillStyle=light;ctx.fillRect(sx-r,sy-r,r*2,r*2);
  }
  glowAt(180,.86);glowAt(62,.96);
  ctx.fillStyle='#fffcd4';ctx.beginPath();ctx.arc(sx,sy,17,0,Math.PI*2);ctx.fill();
  let state=412;
  const rand=()=> (state=state*16807%2147483647)/2147483647;
  for(let i=0;i<100;i++){
    const x=w*.19+rand()*w*.62,y=horizon-144+rand()*160;
    if(Math.abs(x-sx)<95 && Math.abs(y-sy)<26)continue;
    const L=14+rand()*83,H=1+rand()*7;
    const wash=ctx.createLinearGradient(0,y-H*2,0,y+H);
    wash.addColorStop(0,'#52297000');wash.addColorStop(.68,'#79357e88');wash.addColorStop(.9,'#ffac9499');wash.addColorStop(1,'#ffdf8499');
    ctx.fillStyle=wash;ctx.beginPath();ctx.moveTo(x-L,y);
    ctx.bezierCurveTo(x-L*.4,y-H,x-L*.3,y-H*2,x,y-H);
    ctx.bezierCurveTo(x+L*.32,y-H*1.7,x+L*.65,y,x+L,y);
    ctx.quadraticCurveTo(x,y+H*.7,x-L,y);ctx.fill();
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const geo=new T.CylinderGeometry(47,47,47*h/unit,128,1,true);
  const pos=geo.attributes.position, uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++){
    const a=Math.PI*2*uv.getX(i)-Math.PI;
    pos.setXYZ(i,47*Math.sin(a),47*(horizon-h*(1-uv.getY(i)))/unit,-47*Math.cos(a));
  }
  const sky=new T.Mesh(geo,new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false,depthWrite:false}));
  sky.renderOrder=-100;scene.add(sky);scene.userData.sky=sky;
}
// Mobile hydroponic shelves. Leaf blades and stems share one geometry per bank.
function farm(p,x,z,ry,w){
  const g=group(p,x,0,z,ry),rows=5,gap=.495,h=rows*gap+.29;
  const rand=seeded(Math.round(w*111)), frame=0x356865;
  box(g,w-.1,h-.2,.066,0x42686b,0,h*.5,-.27);
  for(const sign of [-1,1]){
    const x=sign*(w/2-.052);
    box(g,.11,h,.59,frame,x,h/2+.06,0);
    cyl(g,.036,.036,h-.19,0xe7dfbe,x,h/2,.327,10);
    for(const y of [.26,1.41,h-.12])cyl(g,.052,.052,.07,0xb56a43,x,y,.327,12);
  }
  box(g,w+.096,.145,.756,frame,0,.127,0);
  box(g,w+.096,.123,.756,frame,0,h+.055,0);
  box(g,w,.032,.036,0xf4bb63,0,h+.058,.39);
  const xyz=[],rgb=[],faces=[];
  const num=Math.floor((w-.28)/.255);
  const berries=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mat(0xffffff),num*rows*3);
  let fruit=0;
  const M=new T.Matrix4();
  for(let r=0;r<rows;r++){
    const y=.28+r*gap;
    box(g,w-.2,.085,.54,0xe2dcc3,0,y,.064);
    box(g,w-.25,.028,.49,0x59493a,0,y+.056,.064);
    box(g,w-.25,.016,.045,glow(0xffe6a0),0,y+gap-.078,.281);
    for(let j=0;j<num;j++){
      const px=(j+.5-num/2)*(w-.26)/num,pz=.105+.056*rand();
      const H=(.21+.125*rand()),base=new T.Color([0x467d42,0x258358,0x739530,0x40835a,0x77a934][r]);
      for(let k=0;k<10;k++){
        const a=k*2.4+j,dx=Math.cos(a),dz=Math.sin(a),R=.085+.112*rand();
        const len=H*(.42+.57*rand()),size=.034+.031*rand();
        const i=xyz.length/3;
        for(const [t,b,d] of [[0,0,0],[.65,-1,.78],[.5,0,.95],[.65,1,.8],[1,0,.54+rand()*.7]]){
          xyz.push(px+t*dx*R-dz*b*size,y+.06+d*len,pz+t*dz*R+dx*b*size);
          const c=base.clone().lerp(new T.Color(0xc3ed6b),d*.39*rand()).multiplyScalar(.52+.89*d);
          rgb.push(c.r,c.g,c.b);
        }
        faces.push(i,i+1,i+2,i,i+2,i+3,i+1,i+4,i+2,i+2,i+4,i+3);
      }
      if(r%2||r===4)for(let f=0;f<3;f++){
        const size=.036+.031*rand();
        M.makeScale(size,size*(r===3?1.29:.94),size);
        M.setPosition(px+(f-1)*.076,y+.113+.095*rand(),.325+.033*rand());
        berries.setMatrixAt(fruit,M);
        berries.setColorAt(fruit++,new T.Color((r===1?[0xef3324,0xff7054]:r===3?[0xffbb2c,0xff8121]:[0xce2251,0xeb4c87])[f%2]));
      }
    }
  }
  berries.count=fruit;g.add(berries);
  coloredMesh(g,xyz,rgb,faces,{side:T.DoubleSide,flatShading:true,emissive:0x122c09});
  contact(g,0,.14,w*.56,.64,0,.39);
}

// A PILE OF FIVE STONES (the owner, 2026-12-14, in the place of the camp fire): it was the logo until the van became the logo on 2026-12-16
function cairn(p, x, z, ry) {
  const g=group(p,x,0,z,ry);
  g.name='Trail cairn';
  // The five stones are balanced on worn, slightly flattened contact surfaces.
  const layers=[
    [ .00, .00,.83,.60,.44,0x6a858c,.18],
    [-.06, .02,.66,.51,.39,0xb89179,-.29],
    [ .03,-.03,.51,.39,.32,0xcdac80,.13],
    [-.03, .01,.37,.30,.27,0x987888,-.26],
    [ .01, .00,.235,.18,.215,0xdf8b82,.49]
  ];
  let y=-.02;
  layers.forEach(([x,z,w,d,h,tone,a],i)=>{
    const slab=stone(g,x,y+h/2,z,w,h,d,tone,214+i*89,true);
    slab.rotation.y=a;
    y+=h*.946;
  });
}

function seeded(seed) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function coloredMesh(g,xyz,rgb,faces,options={}){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  return add(g,geo,mat(0xffffff,{vertexColors:true,...options}),0,0,0);
}
function stone(g,x,y,z,rx,h,rz,tone,seed,hero=false) {
  const rand=seeded(seed), n=hero?24:11, phase=rand()*6.28;
  const xyz=[],rgb=[],faces=[],base=new T.Color(tone);
  const rough=Array.from({length:n},()=>rand()*.106);
  // Worn granite, a fine seam of pale quartz and darker mineral deposits below it.
  const seam=hero?.06+.34*rand():0;
  const bands=hero?[[0,-.5,.42],[.46,-.495,.53],[.78,-.38,.71],[.95,-.22,.9],
    [1,-.07,.94],[1,.025,.97],[.99,.062,1],[.984,.077,1.11],[.98,.102,1.24],[.974,.117,1],
    [.92,.245,1.06],[.74,.416,1.1],[.46,.49,1.14],[0,.5,1.04]]:
    [[0,-.5,.45],[.7,-.42,.73],[1,-.03,.97],[.81,.33,1.08],[.39,.49,1.16],[0,.52,1.1]];
  for(let k=0;k<bands.length;k++){
    const [r,v,l]=bands[k];
    for(let j=0;j<n;j++){
      const a=2*Math.PI*j/n,b=a+phase;
      const f=r*(.94+rough[j]+.083*Math.sin(3*b)+.039*Math.sin(5*b+phase)+.016*Math.cos(b*8+v*4));
      const shift=.12*Math.cos(b)+.044*Math.sin(b*3+phase)+rough[j]*.25;
      const dy=r*(hero?(.51-Math.abs(v))*(shift+(k>4&&k<10?seam-.2:0)):.17*Math.sin(a*2+phase));
      xyz.push(rx*(f*Math.cos(a)+.055*v),h*(v+dy),rz*(f*Math.sin(a)-.058*v));
      const c=base.clone().multiplyScalar(l*(.77+.41*rand()));
      if(hero&&((k===7||k===8)&&Math.sin(b*2+phase)>.05))c.lerp(new T.Color(0xffe9cf),.18+.15*Math.cos(b*3));
      rgb.push(c.r,c.g,c.b);
      if(k){
        const i=(k-1)*n+j,q=(k-1)*n+(j+1)%n;
        faces.push(i,i+n,q,q,i+n,q+n);
      }
    }
  }
  const rock=coloredMesh(g,xyz,rgb,faces,{roughness:1,flatShading:!hero});
  rock.position.set(x,y,z);
  return rock;
}

// High meadow. Paths, grass, rock clusters and distant forest use the same
// clearing mask so that the different layers meet at the verge.
const clamp01 = x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x){const t=clamp01((x-a)/(b-a));return t*t*(3-2*t)}
const lattice=Float32Array.from({length:65536},seeded(5041));
function noise(x,z){
  const a=Math.floor(x),b=Math.floor(z);
  let u=x-a,v=z-b;u*=u*(3-2*u);v*=v*(3-2*v);
  const idx=(a+b*257)&65535;
  return (lattice[idx]*(1-u)+lattice[(idx+1)&65535]*u)*(1-v)+
    (lattice[(idx+257)&65535]*(1-u)+lattice[(idx+258)&65535]*u)*v;
}
function lane(x){return .76*(1-Math.cos(.64*x))-.28+.19*Math.sin(x*.88)}
function field(x,z) {
  const road = Math.abs(z-lane(x)) - 1.74;
  const yard = Math.hypot((x+.85)*.78,(z+3.3)*1.02)-5.36;
  const loop = Math.abs(Math.hypot(x*.87,z+.65)-5.85)-.94;
  return Math.min(road,yard,z<0?loop:8,
    Math.hypot(x+8.5,(z+2.6)*.8)-2.34,
    Math.hypot(x+4.95,(z+7.9)*1.46)-3.52,
    Math.hypot(x-3.38,(z+7.75)*1.38)-3.46);
}
const greenAt=(x,z)=>field(x,z)+1.55*(noise(x*.73,z*.73)-.5)+.39*(noise(x*3.2,z*3.2)-.5);
function heightAt(x,z){
  const d=Math.hypot(x,z);
  return smooth(.08,2.2,greenAt(x,z))*(.04+.12*noise(x*.8,z*.8))
    +smooth(10.5,21,d)*(.46+1.04*noise(x*.13,z*.13));
}
function gravelMap(){
  const n=1536, buf=new Uint8Array(n*n*4), rand=seeded(1459);
  const track=new Float32Array(n);
  for(let i=0;i<n;i++)track[i]=lane((i+.5)*36/n-18);
  for(let j=0,k=0;j<n;j++){
    const z=18-(j+.5)*36/n;
    for(let i=0;i<n;i++){
      const x=(i+.5)*36/n-18;
      const grain=rand()-.5, broad=noise(x*.45,z*.45)-.5, fine=noise(x*5.8,z*5.8)-.5;
      const green=greenAt(x,z);
      const grass=smooth(-.55,.48,green+.28*fine+.24*grain);
      const t=Math.abs(z-track[i]),rut=Math.abs(t-.88);
      const tyre=(1-smooth(.035,.23,rut+.05*fine))*(1-smooth(1.5,4,Math.abs(x)-4));
      const grit=24*(noise(x*19,z*19)-.5)+20*grain+19*fine+34*broad;
      const scuff=tyre*(18+4*Math.sin(x*39))+(1-grass)*Math.max(0,grain-.425)*238;
      const frost=smooth(.4,1.2,green)*smooth(.4,.525,broad+.19*fine+.11*grain+smooth(7,15,Math.hypot(x,z))*.32);
      let r=222-74*grass,g=191-15*grass,b=158-58*grass;
      const light=grit-scuff;
      r+=(229-r)*frost;g+=(226-g)*frost;b+=(243-b)*frost;
      buf[k++]=Math.max(0,Math.min(255,r+light));buf[k++]=Math.max(0,Math.min(255,g+light));buf[k++]=Math.max(0,Math.min(255,b+light));buf[k++]=255;
    }
  }
  const map=new T.DataTexture(buf,n,n,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=4;map.needsUpdate=true;return map;
}
function contact(p,x,z,w,d,angle,strength){
  // A soft occlusion footprint keeps parked wheels and small boulders grounded.
  const geo=new T.PlaneGeometry(2*w,2*d);
  const shade=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:{alpha:{value:strength}},
    vertexShader:'varying vec2 q; void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 q; uniform float alpha; void main(){vec2 s=q*q;gl_FragColor=vec4(.125,.059,.17,alpha*(1.-smoothstep(.15,1.,dot(s,s))));}',
    transparent:true,depthWrite:false}));
  shade.rotation.order='YXZ';shade.rotation.set(-Math.PI/2,angle,0);shade.position.set(x,.009,z);
  p.add(shade);
}
function landscape(p){
  const floor=new T.PlaneGeometry(36,36,165,165);
  floor.rotateX(-Math.PI/2);
  const pos=floor.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,heightAt(pos.getX(i),pos.getZ(i)));
  floor.computeVertexNormals();
  const ground=new T.Mesh(floor,new T.MeshStandardMaterial({map:gravelMap(),roughness:1}));
  ground.name='Trails in the clearing';ground.receiveShadow=true;p.add(ground);
  contact(p,-.24,0,3.97,1.58,0,.43);
  for(const x of WHEELS) for(const z of [-.9,.9])contact(p,x,z,.51,.32,0,.56);
  contact(p,-5.18,.88,1.05,.8,.15,.5);
  contact(p,-.1,1.32,.58,.34,0,.32);
  slopes(p);
  meadow(p);
  woods(p);
}
function slopes(p){
  // Overlapping, irregular ridges. Face colours hold the last streaks of sunlight.
  const rand=seeded(429),n=240;
  for(let layer=0;layer<3;layer++){
    const xyz=[],rgb=[],faces=[];
    const ridge=[0x6e64a0,0x604f8e,0x454776][layer];
    for(let i=0;i<=n;i++){
      const a=(i/n-.5)*Math.PI*1.64;
      const valley=Math.exp(-Math.pow((a+.38)/.25,2));
      const peak=1-Math.abs(Math.sin(a*6.1+layer*2.2+.37*Math.sin(a*13.9)));
      const h=[4.1,3.25,1.7][layer]+[3.2,2.35,1.3][layer]*peak+
        1.3*(noise(a*10,layer)-.5)+rand()*.4-[3.2,2.2,1.1][layer]*valley;
      const dist=[33,26,21][layer]+1.8*Math.sin(a*7+layer)+rand()*.76;
      for(let k=0;k<6;k++){
        const f=[-.18,.26,.51,.73,.87,1][k];
        const r=dist-(5-k)*(1.16+.34*Math.sin(a*22))+(rand()-.5)*.35;
        const color=new T.Color(ridge);
        const light=.64+.62*noise(i*.7,layer);
        color.multiplyScalar(light);
        if(k===1)color.lerp(new T.Color(0xe8938f),.2);
        if(k>2&&layer<2){
          const ice=smooth(3.6,6.5,h)*(k===5?.93:k===4?.69:.04)*(.35+.8*rand());
          color.lerp(new T.Color(i%5===0?0xcbbada:0xffdfcd),Math.min(1,ice));
        }
        xyz.push(r*Math.sin(a),k===0?-3:h*f+(k===5?0:rand()*.28),-r*Math.cos(a));
        rgb.push(color.r,color.g,color.b);
        if(i&&k){const q=i*6+k;faces.push(q-7,q-1,q,q-7,q,q-6)}
      }
    }
    const obj=coloredMesh(p,xyz,rgb,faces,{side:T.DoubleSide,flatShading:true});
    obj.castShadow=obj.receiveShadow=false;
  }
}
function woods(p){
  const rand=seeded(8438);
  const edge=group(p);
  [[-14.35,.85,1.1],[-14.45,-3.75,1.33],[-13.7,-7.6,1.15,1],[-11,-8.1,1.31],
   [-8.55,-10.5,1.24],[-7.1,-13.2,1.65],[-5,-13.2,1.15,1],
   [-1.15,-12.9,.93,1],[1.8,-13.7,1.41],[5.5,-12,1.64],[6.9,-10.65,1.19,1],
   [8.2,-8.6,1.44],[10.5,-6.4,1.68],[12.1,-3.7,1.3],[14.5,-2.85,1.28],[-15,-1.75,1.09]].forEach(([x,z,s,r])=>{
    tree(edge,x,z,s,r);edge.children.at(-1).position.y=heightAt(x,z)-.08;
   });
  // The treeline is one mesh, well behind the detailed nearest pines.
  const xyz=[],rgb=[],faces=[];
  for(let i=0;i<420;i++){
    const a=rand()*4.9-2.45, d=14.8+rand()*6.4;
    const x=d*Math.sin(a),z=-d*Math.cos(a);
    if(z>1.4)continue;
    const h=(.55+rand()*2.28)*(.6+.42*noise(a*10,17));
    const base=heightAt(x,z)-.38;
    const c=new T.Color([0x35515b,0x405363,0x355755,0x4a616d][i%4]);
    for(let f=0;f<3;f++){
      const s=xyz.length/3,R=h*(.214-.044*f);
      for(let j=0;j<6;j++){
        const b=j*1.047198+a;
        xyz.push(x+R*Math.cos(b),base+h*(.12+.223*f)+.08*rand(),z+R*Math.sin(b));
        rgb.push(c.r,c.g,c.b);faces.push(s+j,s+6,s+(j+1)%6);
      }
      const t=c.clone().lerp(new T.Color(0xded4ef),f===2?.52:.07);
      xyz.push(x,base+h*(.68+.19*f),z);rgb.push(t.r,t.g,t.b);
    }
  }
  const distant=coloredMesh(p,xyz,rgb,faces,{flatShading:true});
  distant.castShadow=false;distant.receiveShadow=false;
}
function meadow(p){
  const rand=seeded(788),mesh=group(p);
  const colors=[0x797b7d,0x988382,0xa89987,0xb8998b,0x666b79,0xb7a59d];
  const clusters=[[-5.23,.87,1.04],[-4.8,2.7,.53],[-6.3,2.3,.78],
    [4.5,2.18,.54],[6.8,2.55,.83],[8.9,-3.8,1.13],[-9,2.6,.92],
    [-7.5,-5.7,.69],[-1.1,-6.15,.87],[6.1,-4.4,.64],[-2.7,3.55,.44],[2.15,3.9,.5]];
  for(const [x,z,s] of clusters){
    for(let j=0;j<9;j++){
      const a=rand()*Math.PI*2,d=(x===-5.23?.75:0)+rand()*s*.89;
      const px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;
      const size=s*(.08+rand()*.32)*(x===-5.23?.54:1);
      stone(mesh,px,heightAt(px,pz)+size*.13,pz,size,size*(.7+.45*rand()),size*.8,colors[j%6],rand()*65535).rotation.y=a;
    }
  }
  const matrix=new T.Matrix4(),c=new T.Color();
  const gravel=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat(0xffffff,{roughness:1,flatShading:true}),2500);
  const xyz=[],rgb=[],faces=[];
  let idx=0;
  for(let i=0;i<2450;i++){
    const x=rand()*24-12,z=rand()*15-9,h=heightAt(x,z),m=greenAt(x,z);
    if(m<-.7&&rand()<.46)continue;
    const size=(.008+rand()**3*.047)*(m>-.35?1.35:.8);
    matrix.makeRotationY(rand()*6.28).scale(new T.Vector3(size*1.32,size*.48,size*.85)).setPosition(x,h+.002,z);
    gravel.setMatrixAt(idx,matrix);
    c.set([0xf1ddbd,0xa7876d,0xcead93,0x897a78,0xf3d4af][i%5]);
    gravel.setColorAt(idx++,c);
  }
  gravel.count=idx;gravel.receiveShadow=true;p.add(gravel);
  // Tufts in the verge, gathered in patches with clear walking routes between.
  for(let i=0;i<5400;i++){
    const x=rand()*26-13,z=rand()*17-11;
    const m=greenAt(x,z);
    if(m<-.26||noise(x*1.8,z*1.8)<.28)continue;
    const y=heightAt(x,z)-.02;
    const s=(.052+.135*rand())*Math.min(1,m+ .78);
    const base=new T.Color([0x687a45,0x74894e,0x506b4c,0x917542][i%4]);
    const tip=new T.Color([0xe3c374,0xcacf72,0x97b56e,0xedc598][i%4]);
    for(let j=0;j<6;j++){
      const a=j*2.4+i,dx=Math.cos(a),dz=Math.sin(a),w=s*(.069+rand()*.09);
      const f=xyz.length/3;
      const h=s*(.57+rand()*.62);
      xyz.push(x+dx*.028-dz*w,y,z+dz*.028+dx*w,x+dx*.028+dz*w,y,z+dz*.028-dx*w,x+dx*h*.62,y+h,z+dz*h*.62);
      rgb.push(base.r,base.g,base.b,base.r,base.g,base.b,tip.r,tip.g,tip.b);
      faces.push(f,f+1,f+2);
    }
  }
  const blades=coloredMesh(p,xyz,rgb,faces,{side:T.DoubleSide});
  blades.castShadow=false;
}

function camp(p){
  farm(p,-10.26,-1.1,1.18,4.4);
  farm(p,-9.07,-4.315,1.10,2.24);
  cairn(p,-5.18,.88,.15);
  const t=group(p,-7.26,0,-1.45,1.09);
  contact(t,0,0,1.66,1.18,0,.22);
  for(let j=-2;j<=2;j++)box(t,2.66,.087,.165,0xddab72,0,.745,j*.173);
  for(const x of [-1,1]){
    for(const s of [-1,1])strut(t,[x,.033,s*.77],[x,.745,s*.196],.064,0x805134);
    box(t,.107,.082,1.84,C.oak,x,.39,0);
  }
  box(t,2.22,.093,.091,0xa16c49,0,.358,0);
  for(const s of [-1,1]){
    box(t,2.67,.079,.334,C.wood,0,.465,s*.752);
    for(let i=0;i<4;i++){
      const x=-1+i*.665;
      cyl(t,.136,.09,.025,0xffedd0,x,.805,s*.237,22);
      cyl(t,.04,.036,.093,i%2?0x387b75:0xbf5837,x+.185,.835,s*.22,12);
      for(let j=0;j<3;j++)ball(t,.047,[0xe64d29,0xf3a92b,0x799636][(i+j)%3],x+(j-1)*.06,.846,s*.219+(j%2)*.058);
    }
  }
  cyl(t,.111,.08,.203,0x317b7a,0,.887,0,18);
  for(let i=0;i<7;i++){
    const a=i*2.399,x=.154*Math.sin(a),z=.103*Math.cos(a),y=1.15+.082*Math.sin(i*4);
    strut(t,[0,.94,0],[x,y,z],.007,C.leaf,6);
    ball(t,.046,[C.amber,C.rose,C.red][i%3],x,y,z);
  }
}

function workshop(p,again){
  const g=serviceVan(p,-5.06,-8.22,.67,'Print studio',0xf17969);
  // The hand-pulled swallow prints in Time to Make, hung up to dry.
  const ink=[0x234582,0x078383,0xc74d46];
  const cream=0xfff1ce;
  box(g,3.9,1.63,.055,0x706177,-1.32,1.58,-.36);
  let stamp;
  for(let i=0;i<3;i++){
    const x=-2.62+i*.91;
    const sheet=group(g,x,1.84+.08*Math.abs(1-i),.26,0);
    sheet.rotation.z=[.052,-.03,-.065][i];
    box(sheet,.77,.8,.016,cream,0,0,0);
    const disc=cyl(sheet,.158,.158,.006,0xffb845,.056,.069,.013,32);
    disc.rotation.x=Math.PI*.5;
    const wing=new T.Shape();
    wing.moveTo(-.31,.245);wing.quadraticCurveTo(-.13,.216,.008,.04);
    wing.quadraticCurveTo(.13,.102,.175,.03);wing.lineTo(.25,.008);
    wing.lineTo(.161,-.014);wing.quadraticCurveTo(.084,-.084,.013,-.064);
    wing.quadraticCurveTo(.12,-.17,.24,-.18);wing.quadraticCurveTo(.053,-.24,-.07,-.081);
    wing.lineTo(-.294,-.18);wing.lineTo(-.153,-.052);wing.lineTo(-.34,-.064);
    wing.lineTo(-.089,.004);wing.quadraticCurveTo(-.19,.184,-.31,.245);
    const imprint=add(sheet,new T.ShapeGeometry(wing),mat(ink[i],{side:T.DoubleSide}),0,-.012,.021);
    stamp=imprint.geometry;
    imprint.rotation.z=[.21,-.04,.34][i];
    for (const s of [-1,1])box(sheet,.046,.1,.05,0xd58653,.255*s,.39,.035);
  }
  line(g,[[-3.2,2.39,.23],[-1.72,2.23,.23],[-.18,2.38,.23]],.012,0x553638);
  // Trays, bound sketchbooks, ink rollers and a pot of brushes.
  box(g,3.52,.32,.58,0xab6452,-1.39,1.02,.59);
  box(g,3.57,.065,.72,C.wood,-1.39,1.21,.66);
  for(let i=0;i<4;i++){
    box(g,.82,.26,.04,0xe5a679,-2.7+i*.87,1.03,.91);
    box(g,.18,.032,.05,0x634447,-2.7+i*.87,1.07,.945);
  }
  for(let i=0;i<6;i++){
    const x=-2.96+i*.19;
    cyl(g,.077,.074,.124,[...ink,0xf0951d,C.pink,0x315244][i],x,1.31,.8,14);
    cyl(g,.08,.08,.028,cream,x,1.385,.8,14);
  }
  for(let i=0;i<3;i++){
    const book=group(g,-1.48,1.28+.071*i,.79,i*.15-.21);
    box(book,.51,.058,.35,cream,0,0,0);
    box(book,.53,.012,.36,ink[i],0,.033,0);
    box(book,.53,.012,.36,ink[i],0,-.033,0);
  }
  brushes(g,-.48,1.25,.84);
  // Preserve the original easel and Van Gogh reproduction.
  const e=group(g,-.09,0,2.14,.04);
  for(const s of [-1,1]){
    const leg=box(e,.066,2.22,.06,C.oak,s*.39,1.1,0);leg.rotation.z=.14*s;
  }
  box(e,.055,2.1,.06,C.oak,0,1,-.38).rotation.x=.36;
  box(e,1.5,.06,.16,0x965439,0,.81,.06);
  box(e,1.49,1.22,.052,0x98482f,0,1.446,.056);
  box(e,1.419,1.143,.035,cream,0,1.446,.096);
  const pic=add(e,new T.PlaneGeometry(1.33,1.061),new T.MeshBasicMaterial({color:0xe9eef6}),0,1.446,.12);
  pic.castShadow=false;
  new T.TextureLoader().load('/3d/painting.jpg',t=>{
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
    pic.material.map=t;pic.material.color.set(0xffffff);pic.material.needsUpdate=true;again();
  });
  // A paint-spotted palette rests on the folding worktop.
  const desk=group(g,-2.26,0,2.15,.06);
  tabletop(desk,1.85,.72,.87);
  brushes(desk,.777,.911,-.141);
  press(desk,stamp);
  cyl(desk,.245,.243,.04,0xe7ad73,.56,.924,.028,28).scale.z=.73;
  [...ink,0xe3bc39,0xe17886].forEach((c,i)=>{
    const a=i*.92;
    ball(desk,.049,c,.56+.151*Math.cos(a),.95,.028+.107*Math.sin(a)).scale.y=.48;
  });
  sketchbook(g);
}

// A sketch of Mio, made at the folding desk beside the print van.
function sketchbook(studio){
  const pair=group(studio,-1.24,0,3.76,0);
  const skin=0xffbf93,hair=0xc23b14,light=0xf35e1a,deep=0x852810;
  const blue=0x365e8a,denim=0x487da7,yellow=0xffc45b,teal=0x368e8c;
  // Za's shirt is pink flannel, the same as her drawing on the page (the owner, 2026-12-26): pink, darker bands crossing, a thin light line through them
  const shirt=(()=>{
    const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d');
    c.fillStyle='#f4a6bf';c.fillRect(0,0,64,64);
    c.globalAlpha=.5;c.fillStyle='#d9608a';for(const at of [9,41]){c.fillRect(0,at,64,14);c.fillRect(at,0,14,64)}
    c.globalAlpha=.65;c.fillStyle='#fff';c.fillRect(0,31,64,3);c.fillRect(31,0,3,64);
    const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(4,4);
    return new T.MeshStandardMaterial({map:tx,roughness:.9});
  })();
  const dark=0x39252a,cream=0xffedc8;
  function oval(p,x,y,z,a,b,c,m){
    const o=add(p,new T.SphereGeometry(1,24,16),m,x,y,z);o.scale.set(a,b,c);return o;
  }
  function limb(p,a,b,r,m){
    strut(p,a,b,r,m,16);ball(p,r,m,...a);ball(p,r,m,...b);
  }
  const girl=group(pair,-.38,0,0,0);
  girl.name='Za';
  contact(pair,-.38,0,.41,.27,0,.38);
  for(const s of [-1,1]){
    const x=s*.121;
    soft(girl,.191,.153,.321,.069,0x793c2c,x,.101,.04);
    soft(girl,.203,.048,.333,.02,0x412b32,x,.035,.04);
    cyl(girl,.099,.084,.56,blue,x,.429,0,16);
    cyl(girl,.099,.1,.076,denim,x,.199,0,16);
    for(let i=0;i<2;i++)box(girl,.122,.012,.021,cream,x,.157-.016*i,.14+.029*i);
  }
  oval(girl,0,.681,0,.223,.176,.157,blue);
  const torso=group(girl,0,.685,0);torso.rotation.x=.155;
  cyl(torso,.179,.202,.408,shirt,0,.233,0,24).scale.z=.762;
  cyl(torso,.181,.212,.188,blue,0,.09,0,22).scale.z=.79;
  soft(torso,.288,.261,.081,.03,denim,0,.221,.116);
  soft(torso,.159,.098,.024,.011,blue,0,.23,.168);
  box(torso,.159,.01,.01,0xf7bd6b,0,.26,.184);
  for(const s of [-1,1]){
    limb(torso,[s*.132,.452,.016],[s*.096,.321,.141],.031,denim);
    ball(torso,.023,0xffc657,s*.096,.326,.165);
    oval(torso,s*.193,.358,0,.089,.109,.097,shirt);
  }
  cyl(torso,.083,.083,.16,skin,0,.45,0);
  const head=group(torso,0,.668,.045);
  const eyes=[];
  oval(head,0,.021,-.05,.305,.307,.259,deep);
  oval(head,0,-.023,.03,.273,.263,.223,skin);
  oval(head,0,.138,-.028,.308,.213,.268,hair);
  for(const s of [-1,1]){
    oval(head,.258*s,-.054,.035,.053,.074,.044,skin);
    const eye=group(head,s*.104,-.043,.236);
    eye.rotation.y=.28*s;eyes.push(eye);
    oval(eye,0,0,0,.031,.043,.016,dark);
    ball(eye,.009,0xfff9e4,-.009,.014,.016);
    line(head,[[s*.069,.03,.244],[s*.108,.048,.233],[s*.146,.037,.218]],.009,deep);
    oval(head,s*.155,-.106,.193,.048,.022,.012,0xf58e78).rotation.y=s*.57;
    for(let i=0;i<3;i++)ball(head,.005,0xb95c42,s*(.09+i*.018),-.09-.009*(i%2),.231-i*.007);
    const fringe=oval(head,s*.152,.156,.149,.183,.088,.102,light);
    fringe.rotation.z=-s*.683;fringe.rotation.y=s*.4;
    for(let i=0;i<3;i++){
      const f=oval(head,s*(.172+i*.052),.15-i*.033,.086-i*.045,.093,.192,.122,hair);
      f.rotation.z=.68*s;
    }
    // Interlaced tapered copper locks, tied just above the pockets.
    for(let i=0;i<10;i++){
      const r=.059-.0026*i;
      const a=oval(head,s*(.266+.029*Math.sin(i*.41)+.019*(i%2?1:-1)),-.128-i*.042,.063+.017*i,r,r*1.46,r*.87,[light,hair,0xe95119,hair][i%4]);
      a.rotation.z=(i%2?-.71:.71)*s;
    }
    cyl(head,.054,.051,.044,teal,.245*s,-.532,.221,12);
    oval(head,.244*s,-.598,.241,.043,.061,.039,light);
  }
  oval(head,0,-.091,.246,.022,.018,.018,0xf6ac7c);
  line(head,[[-.047,-.14,.222],[0,-.156,.226],[.047,-.14,.222]],.0065,0x8b3934);
  mobile(head);
  const desk=group(pair,-.388,0,.527);
  tabletop(desk,1.365,.674,.727);
  contact(pair,-.388,.52,.85,.445,0,.18);
  soft(desk,.642,.036,.498,.016,0x253f57,.015,.78,.041);
  box(desk,.616,.026,.474,0xf1dbb0,.015,.806,.041);
  box(desk,.61,.008,.466,0xfffaea,.015,.823,.041);
  for(let j=0;j<10;j++)add(desk,new T.TorusGeometry(.021,.004,6,10),0x414453,-.275,.822,-.15+j*.041).rotation.y=Math.PI/2;
  brushes(desk,-.532,.765,-.057);
  for(let j=0;j<3;j++)strut(desk,[.406,.778,-.018+j*.061],[.598,.778,.036+j*.035],.011,[0xc45b2b,teal,yellow][j]);
  // Her free hand anchors the edge of the sketch pad.
  limb(girl,[.218,1.031,.079],[.305,.842,.213],.062,shirt);
  limb(girl,[.305,.842,.213],[.266,.863,.397],.046,skin);
  oval(girl,.256,.861,.434,.061,.038,.081,skin);
  for(let i=0;i<4;i++)oval(girl,.216+.024*i,.851,.488,.014,.018,.039,skin);
  const pencil=group(desk),hand=group(desk);
  pencil.rotation.z=.542;pencil.rotation.x=-.38;
  cyl(pencil,.015,.015,.256,0xffa22b,0,.171,0,8);
  cyl(pencil,.016,.002,.043,cream,0,.0215,0,8);
  cyl(pencil,.005,.001,.011,0x203665,0,.005,0);
  cyl(pencil,.017,.017,.027,teal,0,.299,0,10);
  cyl(pencil,.016,.016,.021,0xf66d6e,0,.321,0,10);
  oval(hand,-.021,.009,-.019,.058,.052,.061,skin);
  for(let i=0;i<3;i++)oval(hand,.007,.029-i*.018,.013,.025,.015,.025,skin);
  oval(hand,.02,.02,-.023,.022,.02,.043,skin);
  const sleeve=cyl(desk,.061,.073,1,shirt,0,0,0,16),forearm=cyl(desk,.042,.055,1,skin,0,0,0,16);
  const joint=ball(desk,.063,shirt,0,0,0);
  for(const o of [pencil,hand,sleeve,forearm,joint])mobile(o);
  const up=new T.Vector3(0,1,0);
  function fit(o,a,b){o.position.lerpVectors(a,b,.5);o.scale.y=a.distanceTo(b);o.quaternion.setFromUnitVectors(up,b.clone().sub(a).normalize())}
  const shoulder=new T.Vector3(-.211,1.035,-.448);
  const circle=(x,y,r)=>Array.from({length:19},(_,i)=>[x+r*Math.cos(i*Math.PI/9),y+r*Math.sin(i*Math.PI/9)]);
  // Coordinates on the paper, in metres. Each stroke grows exactly to the pencil tip.
  const paths=[
    [[-.146,.094],[-.146,.011],[-.129,-.01],[.11,-.01],[.13,.011],[.13,.126],[.109,.144],[-.126,.144],[-.146,.124],[-.146,.094]],
    circle(-.066,.079,.032),circle(.051,.079,.032),[[-.036,.032],[-.009,.021],[.019,.033]],
    [[-.01,.144],[-.01,.176]],circle(-.01,.188,.012),
    [[-.092,-.01],[-.092,-.125],[.075,-.125],[.075,-.01]],
    [[-.009,-.099],[-.057,-.052],[-.046,-.035],[-.026,-.034],[-.009,-.048],[.011,-.033],[.031,-.034],[.04,-.055],[-.009,-.099]],
    [[-.093,-.034],[-.141,-.053],[-.173,-.019]],[[.078,-.032],[.123,-.062],[.161,-.044]]
  ];
  const segments=[];let total=0;
  paths.forEach((pts,i)=>{
    const points=pts.map(([x,z])=>new T.Vector3(x,.829,z+.024));
    for(let k=1;k<points.length;k++){
      const a=points[k-1],b=points[k],len=a.distanceTo(b);
      const o=mobile(cyl(desk,.0033,.0033,1,i===7?0xcc3b32:0x18478c,0,0,0,7));
      segments.push({a,b,start:total,len,o});total+=len;
    }
    const next=paths[(i+1)%paths.length][0];
    segments.push({a:points.at(-1),b:new T.Vector3(next[0],.829,next[1]+.024),start:total,len:.065});total+=.065;
  });
  const mio=companion(pair);
  motions.push(t=>{
    const phase=(t/12+.285)%1,travel=total*Math.min(1,phase/.84);
    const tip=new T.Vector3();
    for(const {o,a,b,len,start} of segments){
      const f=clamp01((travel-start)/len);
      if(o){o.visible=f>0;if(f>0)fit(o,a,a.clone().lerp(b,f));}
      if(travel>=start){
        tip.lerpVectors(a,b,f);
        if(!o)tip.y+=.055*Math.sin(Math.PI*f);
      }
    }
    const rest=smooth(.84,.88,phase)-smooth(.95,1,phase);
    tip.y+=rest*.09;pencil.position.copy(tip);
    const grip=tip.clone().add(new T.Vector3(0,.105,0).applyQuaternion(pencil.quaternion));
    hand.position.copy(grip);
    const wrist=grip.clone().add(new T.Vector3(-.046,.015,-.045));
    const mid=shoulder.clone().lerp(wrist,.5),axis=wrist.clone().sub(shoulder).normalize();
    const bend=new T.Vector3(-.84,-.55,0);bend.addScaledVector(axis,-axis.dot(bend)).normalize();
    const elbow=mid.addScaledVector(bend,Math.sqrt(Math.max(.002,.367**2-mid.distanceTo(shoulder)**2)));
    joint.position.copy(elbow);fit(sleeve,shoulder,elbow);fit(forearm,elbow,wrist);
    head.rotation.x=.192+.038*Math.sin(t*2.5)-.212*rest;
    head.rotation.y=.32*tip.x+.46*rest;
    head.rotation.z=.048*Math.sin(t*1.6);
    for(const eye of eyes)eye.scale.y=1-.96*Math.pow(Math.max(0,Math.cos(t*1.74)),175);
    mio(t,rest);
  });
}
function companion(pair){
  const g=group(pair,.504,0,.226,-.38);
  g.name='Mio';
  const rust=0xbb6435,steel=0x35464b,brass=0xf5b861,oxide=0x844025;
  contact(pair,.465,.21,.42,.32,-.47,.43);
  const bolt=(p,x,y,z,r)=>cyl(p,r,r,.017,brass,x,y,z,12).rotation.x=Math.PI/2;
  for(const s of [-1,1]){
    const x=.109*s;
    soft(g,.193,.128,.298,.043,rust,x,.089,.041);
    soft(g,.205,.048,.312,.023,steel,x,.029,.04);
    cyl(g,.079,.084,.188,rust,x,.203,0,14);
    cyl(g,.045,.049,.231,steel,x,.388,0,14);
    ball(g,.079,steel,x,.326,0);bolt(g,x,.326,.076,.036);
    const elbow=[s*.337,s<0?.64:.51,.102],end=s===1?[.316,.365,.168]:[-.293,.887,.277];
    strut(g,[s*.214,.738,0],elbow,.043,steel);
    strut(g,elbow,end,.044,rust);
    ball(g,.076,steel,...elbow);bolt(g,elbow[0],elbow[1],elbow[2]+.073,.034);
    ball(g,.082,rust,s*.224,.746,0);bolt(g,s*.224,.746,.084,.037);
    const claw=group(g,...end);claw.rotation.x=s>0?2.84:1.27;
    cyl(claw,.065,.049,.072,steel,0,0,0,12);
    for(const d of [-1,1]){
      box(claw,.024,.096,.054,brass,d*.047,.059,0);
      box(claw,.043,.026,.053,steel,d*.037,.106,0);
    }
  }
  soft(g,.32,.139,.225,.044,steel,0,.481,0);
  soft(g,.411,.332,.266,.068,rust,0,.667,0);
  soft(g,.265,.221,.035,.017,steel,0,.673,.14);
  const heart=new T.Shape();heart.moveTo(0,-.071);heart.bezierCurveTo(-.181,.044,-.053,.114,0,.044);heart.bezierCurveTo(.053,.114,.181,.044,0,-.071);
  add(g,new T.ShapeGeometry(heart),new T.MeshBasicMaterial({side:T.DoubleSide,color:0xff7164}),0,.668,.16);
  for(let j=0;j<3;j++)cyl(g,.087,.087,.03,j%2?brass:steel,0,.839+j*.035,0,14);
  const head=group(g,0,1.074,.007);
  soft(head,.526,.348,.344,.08,rust,0,0,0);
  cyl(head,.013,.013,.123,steel,0,.223,0,10);ball(head,.039,brass,0,.301,0);
  const rand=seeded(102);
  for(let i=0;i<36;i++){
    const x=(rand()-.5)*.41,y=(rand()-.5)*.273;
    if(Math.abs(x)<.17&&Math.abs(y)<.102)continue;
    ball(head,.005+.011*rand(),i%2?oxide:0xcb814b,x,y,.17).scale.z=.26;
  }
  for(const s of [-1,1]){
    cyl(head,.078,.078,.093,steel,s*.259,0,0,16).rotation.z=Math.PI/2;
    cyl(head,.05,.05,.099,brass,s*.264,0,0,16).rotation.z=Math.PI/2;
    for(const [r,z,c] of [[.093,.181,steel],[.077,.201,brass],[.065,.209,0x25323b],[.041,.216,glow(0xffe68f)]]){
      cyl(head,r,r,.029,c,s*.109,.023,z,28).rotation.x=Math.PI/2;
    }
    bolt(head,.19*s,-.103,.17,.012);
  }
  line(head,[[-.065,-.077,.18],[0,-.104,.18],[.065,-.077,.18]],.011,steel);
  mobile(head);
  return (t,rest)=>{
    head.rotation.x=.238+.054*Math.sin(t*2)-.308*rest;
    head.rotation.y=-.252+.073*Math.cos(t)-.25*rest;
    head.rotation.z=-.118+.117*Math.cos(t*.89);
  };
}

function brushes(g,x,y,z){
  cyl(g,.097,.081,.204,0x34787a,x,y+.102,z,20);
  cyl(g,.101,.101,.026,0xffbe50,x,y+.18,z,20);
  for(let i=-2;i<=2;i++){
    const b=group(g,x+i*.023,y+.13,z+.016*(i%2));
    b.rotation.z=-i*.176;
    const h=.29+.041*(i%2);
    cyl(b,.012,.012,h,0xc3824f,0,h/2,0,7);
    cyl(b,.017,.013,.048,C.white,0,h,0,8);
    cyl(b,.005,.021,.068,[C.red,C.dark,C.sage,C.rose,C.amber][i+2],0,h+.056,0,8);
  }
}
function stool(p,x,z,color){
  for(let i=0;i<3;i++){
    const g=group(p,x,0,z,i*Math.PI*2/3);
    cyl(g,.02,.029,.49,C.oak,.143,.244,0,8).rotation.z=.19;
  }
  cyl(p,.217,.217,.066,color,x,.495,z,24);
}
function line(g,points,r,m,curve=true){
  const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),false,'catmullrom',curve?.45:0);
  return add(g,new T.TubeGeometry(path,curve?20:(points.length-1),r,6,false),m);
}
function strut(g,a,b,r,m,n=10){
  const v=new T.Vector3(...a),w=new T.Vector3(...b),d=w.clone().sub(v);
  const o=cyl(g,r,r,d.length(),m,...v.lerp(w,.5).toArray(),n);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;
}
function tabletop(g,w,d,y){
  box(g,w,.069,d,C.wood,0,y,0);
  for(const x of [-w*.41,w*.41])for(const k of [-1,1]){
    strut(g,[x,0,k*d*.42],[x,y,-k*d*.42],.027,C.dark);
  }
}
function serviceVan(p,x,z,angle,name,stripe){
  const g=group(p,x,0,z,angle);g.name=name;
  if(name==="Print studio")body(g,"#F4AB40","#BE5433");
  else body(g,"#38ABA6","#215B70");
  // Shared shell and running gear, with a different enamel for each owner.
  contact(g,-.24,0,3.92,1.6,0,.51);
  for(const a of WHEELS) for(const b of [-.9,.9])contact(g,a,b,.52,.35,0,.46);
  box(g,5.6,.12,1.92,C.oak,-.59,.766,0);
  for(const s of [-1,1]){
    box(g,.5,.22,.51,C.sage,1.35,1.13,.48*s);
    box(g,.16,.82,.51,C.sage,1.12,1.51,.48*s).rotation.z=.14;
    box(g,.15,.22,.32,0x405c63,1.055,2.02,.48*s);
  }
  box(g,.49,.29,1.86,C.dark,2.08,1.28,0);
  add(g,new T.TorusGeometry(.17,.02,8,24),C.white,1.74,1.5,-.48).rotation.y=Math.PI/2;
  box(g,.066,1.68,1.9,0x79555a,.79,1.65,0);
  box(g,4.23,.064,.14,0xaa5259,-1.26,.868,1.04);
  box(g,4.15,.075,.08,0x6b363a,-1.28,2.455,1.08);
  for(let i=0;i<15;i++){
    const x=-3.17+.268*i;
    const color=i%2?0xffe8b4:stripe;
    box(g,.27,.033,.74,color,x,2.38,1.43).rotation.x=.16;
    box(g,.27,.112,.033,color,x,2.27,1.789);
    const edge=cyl(g,.134,.134,.034,color,x,2.21,1.789,14);
    edge.rotation.x=Math.PI/2;edge.scale.z=.49;
  }
  for(const a of [-3.27,.708])strut(g,[a,1.91,1.05],[a,2.31,1.765],.018,C.sage);
  line(g,[[-3.2,2.34,1.6],[-2.25,2.2,1.6],[-1.28,2.33,1.6],[-.28,2.2,1.6],[.66,2.34,1.6]],.01,C.dark);
  for(let i=0;i<17;i++){
    const x=-3.2+i*.24,h=2.315-.14*Math.pow(Math.sin(Math.PI*i/8),2);
    ball(g,.035,glow(0xffdd87),x,h-.04,1.6);
    cyl(g,.016,.017,.064,C.dark,x,h,.0+1.6,6);
  }
  return g;
}
function servers(p){
  const g=serviceVan(p,3.66,-7.3,-.38,'Solar compute and repair',0x367778);
  box(g,4,1.72,.055,0x3b4655,-1.25,1.68,-.66);
  // Portable server flight cases to the left of the workbench.
  const cases=group(g,-3.75,0,1.24,-.15);
  contact(cases,0,0,1.35,.77,0,.45);
  for(const dx of [-.86,.86])for(const dz of [-.31,.31]){
    cyl(cases,.102,.102,.08,C.dark,dx,.105,dz,12).rotation.x=Math.PI/2;
  }
  box(cases,2.1,.105,1.03,C.sage,0,.22,0);
  box(cases,2.11,.067,1.06,0x36506a,0,1.791,0);
  // The technician's cabin has a tucked-in berth, tool drawers and a diagnostic display.
  box(g,1.68,.326,1.36,0x29576a,-2.405,.994,.182);
  soft(g,1.68,.156,1.36,.06,0xa1d8d6,-2.405,1.206,.182);
  soft(g,.45,.174,.88,.07,0xfff1d1,-2.96,1.326,.198);
  for(let j=0;j<3;j++){
    box(g,.51,.228,.036,0x548087,-2.96+.55*j,.995,.869);
    box(g,.147,.026,.043,C.white,-2.96+.55*j,1.038,.891);
  }
  box(g,1.019,.511,1.09,0x415963,-1.035,1.115,.283);
  for(let j=0;j<4;j++){
    box(g,.929,.097,.044,0xb96746,-1.036,.946+j*.12,.841);
    box(g,.41,.017,.03,0xdebb91,-1.036,.963+j*.12,.876);
  }
  box(g,1.05,.064,1.13,C.wood,-1.035,1.409,.28);
  box(g,.883,.562,.053,C.dark,-1.053,1.841,.246);
  box(g,.805,.48,.015,glow(0x152944),-1.053,1.841,.282);
  line(g,[[-1.41,1.84,.3],[-1.28,1.84,.3],[-1.22,1.96,.3],[-1.14,1.728,.3],[-1.01,1.925,.3],[-.96,1.82,.3],[-.736,1.825,.3]],.013,glow(0x64efda),false);
  box(g,.22,.154,.098,C.sage,-1.054,1.5,.226);
  box(g,.712,.027,.241,C.dark,-1.026,1.46,.665);
  box(g,1.24,.027,.32,0xffda98,-2.455,2.265,.405);


  const colors=[0x7ff7dc,0xffd775,0xf394b5,0x8ecaff];
  for(let k=0;k<2;k++){
    const x=-.484+k*.969;
    box(cases,.835,1.52,1.05,0x202338,x,1.025,0);
    for(const s of [-1,1])box(cases,.027,1.45,.03,0x90a1aa,x+s*.392,1.026,.537);
    for(let j=0;j<7;j++){
      const y=.445+j*.19;
      box(cases,.705,.153,.04,0x485060,x,y,.537);
      box(cases,.32,.071,.014,0x142135,x-.142,y,.569);
      for(let q=0;q<5;q++)box(cases,.034,.036,.018,glow(colors[(j+q*q+k)%4]),x+.049+q*.064,y,.57);
      for(let a=0;a<4;a++)box(cases,.015,.061,.012,0x849297,x-.24+.055*a,y,.58);
    }
    const lead=colors[k];
    line(cases,[[x-.29,1.6,.6],[x-.33,1.37,.664],[x-.227,1.24,.705],[x-.14,1.4,.6]],.011,lead);
  }
  // A small gantry printer with a reel and a replacement wheel hub in progress.
  const printer=group(g,.065,.9,.48);
  box(printer,1.1,.14,.87,0x27515b,0,.07,0);
  box(printer,.95,.04,.78,0xb3d7d9,0,.16,0);
  for(const s of [-1,1]){
    box(printer,.058,1.08,.081,0x202a40,s*.469,.68,0);
    cyl(printer,.019,.019,1.0,C.white,s*.411,.68,.0,8);
  }
  box(printer,1.08,.096,.137,C.sage,0,1.236,0);
  box(printer,.974,.066,.082,C.white,0,.72,.05);
  box(printer,.211,.227,.206,0xe75c39,.061,.687,.113);
  cyl(printer,.049,.014,.094,0xeeb25d,.061,.531,.113,12);
  cyl(printer,.182,.188,.255,0xf2a93e,0,.315,0,16);
  for(let i=0;i<4;i++)cyl(printer,.204,.205,.019,0xffd16e,0,.212+i*.071,0,16);
  cyl(printer,.087,.087,.01,0x6e4028,0,.447,0,16);
  cyl(printer,.168,.168,.146,0xffb539,.302,1.04,.167,20).rotation.x=Math.PI/2;
  cyl(printer,.065,.065,.155,0x263444,.302,1.04,.169,20).rotation.x=Math.PI/2;
  line(printer,[[.432,1.13,.22],[.216,1.216,.18],[.062,1.04,.113],[.062,.79,.113]],.011,0xffc65c);
  // A fold-out repair bench and articulated pick-and-place arm.
  const bench=group(g,-.25,0,2.08,-.05);
  tabletop(bench,2.15,.83,.78);
  box(bench,.58,.26,.41,0xad3b35,-.63,.953,-.02);
  box(bench,.62,.034,.44,0xe7614b,-.63,1.097,-.02);
  box(bench,.22,.06,.08,C.dark,-.63,1.138,-.02);
  box(bench,.12,.064,.028,C.white,-.63,1.052,.2);
  repair(bench);
  add(bench,new T.TorusGeometry(.19,.056,10,22),C.dark,-.046,.867,.04).rotation.x=Math.PI/2;
  // Tilting solar collectors stowed on a removable rack.
  for(const x of [-2.43,-.96]){
    const panel=group(g,x,2.995,0);
    panel.rotation.x=.32;
    box(panel,1.4,.054,1.64,0x243452,0,0,0);
    for(let j=-2;j<=2;j++)box(panel,.012,.009,1.62,0x7a9cbc,j*.333,.032,0);
    for(let j=-2;j<=2;j++)box(panel,1.36,.009,.012,0x7a9cbc,0,.032,j*.394);
    for(const d of [-.54,.54])cyl(g,.024,.024,.51,C.dark,x+d,2.974,-.7,8);
  }
}
// Each work cell has one two-link arm. Solve the elbow at each frame so
// neither link stretches, even while the tool follows a curved path.
const motions=[];
function animateCamp(seconds){for(const update of motions)update(seconds)}
function mobile(g){
  g.userData.moving=true;
  g.traverse(o=>{if(o.isMesh)o.castShadow=false});
  return g;
}
function manipulator(parent,x,y,z,length,color,sign){
  const base=group(parent,x,y,z),r=length*.151;
  const black=0x283445;
  cyl(base,1.54*r,1.87*r,1.03*r,black,0,.515*r,0,18);
  cyl(base,1.36*r,1.46*r,r,color,0,1.42*r,0,18);
  const shoulder=new T.Vector3(0,r*2.21,0);
  const links=[1,.8].map(scale=>{
    const link=group(base),L=length*scale;
    cyl(link,.68*r,.87*r,L,color,0,L/2,0,12);
    cyl(link,.78*r,.78*r,L*.12,black,0,L*.76,0,12);
    cyl(link,.19*r,.19*r,L*.88,0x687285,0,L*.5,-r);
    return mobile(link);
  });
  const joints=[1.15,1,.73].map(scale=>{
    const j=group(base);
    for(const [rad,thick,c] of [[1,2,black],[.71,2.12,0xffedcc],[.36,2.19,0x357e87]]){
      cyl(j,r*scale*rad,r*scale*rad,r*thick*scale,c,0,0,0,16).rotation.x=Math.PI/2;
    }
    return mobile(j);
  });
  const tool=group(base),up=new T.Vector3(0,1,0),side=new T.Vector3(),dir=new T.Vector3(),elbow=new T.Vector3();
  function move(X,Y,Z){
    tool.position.set(X-x,Y-y,Z-z);
    dir.subVectors(tool.position,shoulder);
    const d=dir.length();dir.normalize();
    const reach=(d*d+length*length*.36)/(2*d);
    side.copy(up).addScaledVector(dir,-dir.y).normalize();
    if(sign*dir.x<0)side.negate();
    elbow.copy(shoulder).addScaledVector(dir,reach).addScaledVector(side,Math.sqrt(Math.max(0,length*length-reach*reach)));
    joints[0].position.copy(shoulder);joints[1].position.copy(elbow);joints[2].position.copy(tool.position);
    for(let i=0;i<2;i++){
      const a=joints[i].position,b=joints[i+1].position;
      links[i].position.copy(a);
      links[i].quaternion.setFromUnitVectors(up,dir.subVectors(b,a).normalize());
    }
  }
  return {tool,move};
}
function cook(g){
  const arm=manipulator(g,-.315,1.44,-.645,.39,0xfff2e2,-1);
  const spoon=arm.tool;
  cyl(spoon,.039,.027,.104,0x344958,0,-.047,0,12);
  cyl(spoon,.013,.014,.245,0xb27643,0,-.193,0,9);
  ball(spoon,.025,0xb27643,0,-.302,0).scale.y=1.6;
  mobile(spoon);
  const steam=group(g,-.85,1.59,-.65);
  const puffs=[];
  for(let j=0;j<4;j++)puffs.push(ball(steam,.017,new T.MeshBasicMaterial({transparent:true,opacity:.4,depthWrite:false,color:0xfff6da}),0,0,0));
  mobile(steam);
  motions.push(t=>{
    const a=t*2.7;
    arm.move(-.85+.058*Math.sin(a),1.87+.013*Math.cos(a*2),-.65+.053*Math.cos(a));
    puffs.forEach((p,i)=>{
      const f=(t*.62+i/4)%1;
      p.position.set(-.058+.032*Math.sin(8*f+i),.31*f,.028*Math.sin(i));p.scale.setScalar(.55+1.3*f);p.material.opacity=.45*Math.sin(Math.PI*f);
    });
  });
}
function press(desk,imprint){
  const arm=manipulator(desk,-.714,.905,-.15,.56,0xf57860,1);
  box(desk,.38,.038,.33,0x332750,-.392,.93,-.017);
  box(desk,.338,.016,.299,0x093573,-.392,.957,-.017);
  const block=arm.tool;
  cyl(block,.037,.056,.145,0x293446,0,-.077,0,12);
  box(block,.31,.059,.242,0xe7a66d,0,-.164,0);
  box(block,.298,.018,.226,0x334276,0,-.201,0);
  mobile(block);
  // Paper feeds across the platen, curling over the lip of the desk.
  const sheet=group(desk);
  const ink=mat(0x1c4882,{side:T.DoubleSide});
  box(desk,.422,.017,.575,0x657077,.116,.911,.018);
  for(const z of [-.24,.31])cyl(desk,.033,.033,.451,0x274555,.116,.933,z,12).rotation.z=Math.PI/2;
  const paper=mat(0xfff8da,{side:T.DoubleSide});
  const leaves=[0,1].map(()=>{
    const g=group(sheet);
    box(g,.393,.005,.343,paper,0,0,0);
    const bird=add(g,imprint,ink,0,.004,0);
    bird.rotation.x=-Math.PI/2;bird.scale.setScalar(.43);
    return {g,bird};
  });
  mobile(sheet);
  motions.push(t=>{
    const a=(t%6)/6;
    const f=smooth(.15,.44,a)-smooth(.65,.94,a);
    const down=1-smooth(.035,.15,a)+smooth(.94,.998,a);
    arm.move(-.392+.508*f,1.471-.297*down-.336*(smooth(.44,.52,a)-smooth(.56,.65,a)),-.017+.071*f);
    const feed=smooth(.685,.969,a);
    for(let i=0;i<2;i++){
      const {g,bird}=leaves[i],v=feed-i;
      const k=smooth(.43,1,Math.abs(v));
      g.position.set(.116,.925-.215*k,.054+v*.445);
      g.rotation.x=Math.sign(v)*k*1.47;
      g.scale.setScalar(1-smooth(.84,1,Math.abs(v)));
      g.visible=Math.abs(v)<.999;
      bird.visible=i===0&&a>=.504;
    }
  });
}

function repair(bench){
  const arm=manipulator(bench,.63,.814,.15,.568,0xffad31,-1);
  const claw=arm.tool;
  box(claw,.256,.059,.106,0x223445,0,-.092,0);
  const jaws=[-1,1].map(i=>{
    const j=group(claw);box(j,.029,.167,.073,0x354757,0,-.156,0);
    box(j,.036,.055,.082,0xe7b85c,0,-.227,0);
    return j;
  });
  mobile(claw);
  const hub=group(bench);
  cyl(hub,.091,.091,.12,0xf39926,0,0,0,16);
  for(const h of [-.056,.056])cyl(hub,.11,.11,.016,0xffc34e,0,h,0,16);
  cyl(hub,.048,.048,.012,C.dark,0,.069,0,12);
  mobile(hub);
  // Pick up the printed part, test the fit in the wheel, and return it to the tray.
  const tray=group(bench,.401,0,-.388);
  box(tray,.32,.062,.37,0x4d7281,0,.848,0);
  box(tray,.32,.046,.69,C.dark,0,.804,-.257);
  motions.push(t=>{
    const a=t/7.3%1;
    const travel=smooth(.155,.39,a)-smooth(.635,.861,a);
    const rise=smooth(.068,.17,a)-smooth(.375,.467,a)+smooth(.55,.657,a)-smooth(.855,.949,a);
    const open=1-smooth(.012,.063,a)+smooth(.955,1,a);
    const x=.401-.447*travel,z=-.388+.428*travel,y=.945-.062*travel+.333*rise;
    arm.move(x,y+.222+open*.11,z);
    hub.position.set(x,y,z);hub.rotation.y=travel*3.14;
    jaws.forEach((j,i)=>j.position.x=(i?1:-1)*(.115+.04*open));
  });
}

// ------------------------------------------------------------------------------------------------ the whole scene
// Combine the fixed matte pieces in small spatial groups. Each area can
// still be culled independently and the arms keep their own transforms.
function batchCamp(root){
  root.updateMatrixWorld(true);
  const sets=new Map(),at=new T.Vector3();
  function collect(o){
    if(o.userData.moving)return;
    const m=o.material;
    if(o.isMesh&&!o.isInstancedMesh&&m.isMeshStandardMaterial&&!m.transparent&&!m.map&&
        !m.vertexColors&&!m.emissive.getHex()&&m.side===T.FrontSide&&!m.metalness&&o.castShadow&&o.receiveShadow){
      at.setFromMatrixPosition(o.matrixWorld);
      const key=Math.floor((at.x+2)/4)+','+Math.floor((at.z+2)/4);
      if(!sets.has(key))sets.set(key,[]);
      sets.get(key).push(o);
    }
    for(const c of o.children)collect(c);
  }
  collect(root);
  const material=mat(0xffffff,{vertexColors:true});
  for(const objects of sets.values()){
    if(objects.length<3)continue;
    let count=0,indices=0;
    for(const {geometry:g} of objects){
      count+=g.attributes.position.count;indices+=g.index?.count??g.attributes.position.count;
    }
    const pos=new Float32Array(count*3),nrm=new Float32Array(count*3),rgb=new Float32Array(count*3);
    const faces=count>65535?new Uint32Array(indices):new Uint16Array(indices);
    let base=0,f=0;
    const normal=new T.Matrix3();
    for(const obj of objects){
      const geo=obj.geometry,attr=geo.attributes,c=obj.material.color;
      normal.getNormalMatrix(obj.matrixWorld);
      for(let j=0;j<attr.position.count;j++){
        const k=(base+j)*3;
        at.fromBufferAttribute(attr.position,j).applyMatrix4(obj.matrixWorld).toArray(pos,k);
        at.fromBufferAttribute(attr.normal,j).applyNormalMatrix(normal).toArray(nrm,k);
        c.toArray(rgb,k);
      }
      if(geo.index){for(const v of geo.index.array)faces[f++]=base+v;}
      else for(let j=0;j<attr.position.count;j++)faces[f++]=base+j;
      base+=attr.position.count;
      obj.removeFromParent();
    }
    const geo=new T.BufferGeometry();
    for(const [key,values] of Object.entries({position:pos,normal:nrm,color:rgb}))geo.setAttribute(key,new T.BufferAttribute(values,3));
    geo.setIndex(new T.BufferAttribute(faces,1));add(root,geo,material);
  }
}


function build(again) {
  scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xffedff, 0xffdbcf, 1.66));
  const sun = new T.DirectionalLight(0xFFE3BB, 1.88); sun.position.set(-9, 14, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -12, near: 1, far: 45 }); scene.add(sun, sun.target); sun.target.position.set(-2, 0, -4);
  scene.background = new T.Color(0x4f3182); scene.fog = new T.Fog(0xf2c7ce, 13, 50);      // a sky and a meadow, so that the edge of the picture is a frame and not a cut
  eveningSky();
  landscape(scene);
  const v = group(scene); body(v); inside(v); finishVan(v);
  camp(scene); workshop(scene, again); servers(scene);
  animateCamp(0);batchCamp(scene);
  cam = new T.PerspectiveCamera(34, 1, 0.1, 90);
}

// ------------------------------------------------------------------------------------------------ the page: one picture to drag
const host = document.createElement('div');
host.innerHTML = `<style>
#van3d{position:relative;width:100%;aspect-ratio:16/9;background:#D6ECF4;border-radius:28px;overflow:hidden}
#van3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y;-webkit-user-select:none;user-select:none}
#van3d canvas.held{cursor:grabbing}
#van3d p{position:absolute;left:0;right:0;bottom:8px;margin:0;text-align:center;font-size:15px;font-weight:800;color:#4A4650;pointer-events:none}
#vanbar{display:block;width:min(440px,76%);height:44px;margin:10px auto 0;padding:0;background:none;-webkit-appearance:none;appearance:none;cursor:grab;touch-action:pan-y}
#vanbar:active{cursor:grabbing}
#vanbar::-webkit-slider-runnable-track{height:8px;border-radius:99px;background:#E4DFE6}
#vanbar::-moz-range-track{height:8px;border-radius:99px;background:#E4DFE6}
#vanbar::-webkit-slider-thumb{-webkit-appearance:none;width:64px;height:24px;margin-top:-8px;border:0;border-radius:99px;background:#1C1B1F}
#vanbar::-moz-range-thumb{width:64px;height:24px;border:0;border-radius:99px;background:#1C1B1F}
#vanbar:focus-visible{outline:3px solid #1C1B1F;outline-offset:2px;border-radius:12px}
@media(max-width:700px){#van3d{aspect-ratio:1/1}}
</style><div id="van3d"><canvas role="img" aria-label="Za draws Mio while he watches beside the mobile print studio. A van with one side cut away: a bed, a bathroom, a kitchen and a desk inside. Behind it a wall of growing vegetables with a long table and a stack of five stones, an artist’s van and a mobile repair studio with server racks. Three robotic arms cook, print and test a wheel part."></canvas><p></p></div><input id="vanbar" type="range" min="0" max="1000" step="1" aria-label="Look around the van, left to right">`;
const stage = host.querySelector('#van3d'), cv = host.querySelector('canvas'), note = host.querySelector('p'), bar = host.querySelector('#vanbar');

// One continuous rail. The middle keeps the van's original close-up.
// On either side, swing around the bumper to look into the work areas.
const PATH = (()=>{
  const rows=[];
  for(let i=0;i<=1000;i++){
    const t=clamp01((i-210)/580),x=2*t-1;
    const bias=Math.exp(-x*x/(2*WIDE*WIDE)),end=Math.exp(-1/(2*WIDE*WIDE)),bell=(bias-end)/(1-end);
    const mix=(a,b,c)=>(a*(1-t)+c*t)*(1-bell)+b*bell;
    const az=NEAR.az+(RIGHT.az-LEFT.az)*x/2+((RIGHT.az+LEFT.az)*.5-NEAR.az)*x*x;
    const el=mix(LEFT.el,NEAR.el,RIGHT.el)*.73;
    const d=Math.exp(mix(Math.log(LEFT.d),Math.log(NEAR.d),Math.log(RIGHT.d)));
    const target=NEAR.at.map((n,k)=>mix(LEFT.at[k],n,RIGHT.at[k]));
    const [tx,y,tz]=target;
    rows.push([tx+d*Math.cos(el)*Math.sin(az),y+d*Math.sin(el),tz+d*Math.cos(el)*Math.cos(az),tx,y+.13,tz,az]);
  }
  const start=1;
  for(const side of [-1,1]){
    const join=side<0?210:790;
    const key=side<0?
      [[-10.78,4.12,3.72,.49,1.5,-3.25],[-8.15,4.24,1.3,1.4,1.41,-5.36],[-5.63,3.02,-1.72,2.28,1.54,-6.54],[-.915,2.47,-1.80,2.155,1.412,-6.55]]:
      [[11.65,4.5,.57,-1.99,1.41,-2.66],[6.67,4.1,-1.5,-4.1,1.34,-3.81],[1.59,3.49,-2.12,-6.76,1.42,-4.42],[-1.656,2.015,-2.346,-3.726,.956,-4.335]];
    const pts=[rows[join-side*48],rows[join],...key,key[3]];
    for(let j=1;j<=210;j++){
      const f=4*j/210,n=Math.min(3,Math.floor(f)),s=f-n;
      rows[join+side*j]=key[0].map((_,i)=>{
        const a=pts[n][i],b=pts[n+1][i],c=pts[n+2][i],d=pts[n+3][i];
        return b+.5*s*(c-a+s*(2*a-5*b+4*c-d+s*(3*(b-c)+d-a)));
      });
    }
  }
  return {rows,start};
})();
let u=PATH.start,speed=0,goal=u,held=null,barHeld=false,seen=false,started=false,ready=false;
bar.value = Math.round(u * 1000);
const calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches,inside01=clamp01;
function aim(){
  const f=inside01(u)*1000,i=Math.min(999,Math.floor(f)),s=f-i;
  const a=PATH.rows[i],b=PATH.rows[i+1],v=a.map((x,j)=>x+(b[j]-x)*s);
  cam.position.set(v[0],v[1],v[2]);cam.lookAt(v[3],v[4],v[5]);
  cam.fov = T.MathUtils.radToDeg(2*Math.atan(Math.tan(17*Math.PI/180)*Math.max(1,Math.pow(1.69/cam.aspect,.86))));
  cam.updateProjectionMatrix();
  scene.userData.sky.position.copy(cam.position);
}

function frame(now) {
  raf = 0; if (!ready) return;
  if(!calm && !held && !barHeld && Math.abs(goal-u)<.00005 && Math.abs(speed)<.0002 && now-last<32){again();return;}
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
  // a soft spring toward the goal: its speed never jumps, so it starts gently, follows the hand, and slows down gently
  const w = calm ? 60 : held ? 16 : barHeld ? 9 : 4, off = u - goal, q = (speed + w * off) * dt, e = Math.exp(-w * dt);
  u = goal + (off + q) * e; speed = (speed - w * q) * e;
  if (!barHeld) bar.value = Math.round(inside01(u) * 1000);
  aim(); animateCamp(calm?0:now*.001); gl.render(scene, cam);
  if (!calm || held || barHeld || Math.abs(goal - u) > 0.00005 || Math.abs(speed) > 0.0002) again();
}
function again() { if (!raf && ready && seen) { raf = requestAnimationFrame(frame); } }
function wake() { if (!raf) last = performance.now(); again(); }
function size() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!ready || !w || !h) return;
  gl.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); wake();
}

// dragging the picture: the whole width of it is a good third of the path
cv.addEventListener('pointerdown', (e) => { if (!ready || e.button) return; goal = inside01(u); held = { x: e.clientX, t: performance.now(), v: 0 }; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); wake(); });
cv.addEventListener('pointermove', (e) => {
  if (!held) return; const now = performance.now(), dt = Math.max(1, now - held.t) / 1000, step = -(e.clientX - held.x) / stage.clientWidth * 0.28;
  goal = inside01(goal + step); held.v += (step / dt - held.v) * Math.min(1, dt * 25); held.x = e.clientX; held.t = now; wake();
});
function release() {
  if (!held) return; const v = performance.now() - held.t < 90 ? Math.max(-1.2, Math.min(1.2, held.v)) : 0;
  held = null; cv.classList.remove('held'); goal = inside01(goal + v * 0.32); wake();      // it coasts on a little, the way it was going
}
cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
// the bar
bar.addEventListener('pointerdown', () => { barHeld = true; });
bar.addEventListener('input', () => { goal = bar.value / 1000; wake(); });
['pointerup', 'pointercancel', 'change', 'blur'].forEach((n) => bar.addEventListener(n, () => { barHeld = false; wake(); }));
bar.addEventListener('keydown', (e) => { const d = { ArrowLeft: -0.07, ArrowRight: 0.07 }[e.key]; if (d) { e.preventDefault(); goal = inside01(goal + d); wake(); } });
window.addEventListener('resize', size);

async function start() {
  note.textContent = 'Loading the van…';
  try {
    T = await import('./three.module.js');
    gl = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); gl.setClearColor(0xFFFFFF, 1);
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap;
    build(again);
    ready = true; size(); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;      // only fixed objects cast shadows
    note.textContent = ''; wake();
  } catch (e) { console.error('van', e); ready = false; note.textContent = 'The van could not be drawn: ' + (e && e.message || e); }
}
// the page is drawn by React after this file starts: wait for the place, and go back into it if it is ever drawn again
const place = () => { const at = document.getElementById('see3d'); if (at && host.parentNode !== at) { at.appendChild(host); size(); } };
new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true }); place();
new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (!seen) return; if (!started) { started = true; start(); } else wake(); }, { rootMargin: '600px 0px' }).observe(stage);

// Trim, bedding, and a meadow around camp.
function finishVan(g) {
  // Split rear hatch, tinted glass, hinges and a fluted bumper.
  for(const sign of [-1,1]){
    soft(g,.065,.77,.78,.03,0x36434f,-3.574,1.83,.46*sign);
    soft(g,.025,.672,.69,.011,0x617f8d,-3.618,1.83,.46*sign);
    for(const y of [1.36,2.23])box(g,.056,.084,.108,C.sage,-3.595,y,sign*.886);
    box(g,.046,.073,.142,C.dark,-3.624,1.314,.148*sign);
  }
  box(g,.04,1.75,.017,0x965862,-3.59,1.48,0);
  soft(g,.052,.147,.46,.023,0xffebce,-3.63,.787,0);
  const brass = mat(0xe6a44d,{metalness:.36,roughness:.32});
  const cream = 0xffecbd;
  for (const x of WHEELS) for(const s of [-1,1]){
    add(g,new T.TorusGeometry(.263,.018,8,48),cream,x,.36,s*1.022);
    add(g,new T.TorusGeometry(.175,.013,8,40),brass,x,.36,s*1.033);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      ball(g,.019,C.dark,x+.12*Math.cos(a),.36+.12*Math.sin(a),s*1.03);
    }
  }
  for(const s of [-1,1]){
    const rim=add(g,new T.TorusGeometry(.146,.019,10,40),brass,3.097,.95,s*.72);
    rim.rotation.y=Math.PI/2;
    soft(g,.045,.066,.16,.02,0xf59331,3.067,.735,s*.72);
    soft(g,.19,.042,.045,.018,brass,1.21,1.46,s*1.063);
    soft(g,.035,.055,.04,.01,brass,1.04,1.46,s*1.063);
  }
  for(let i=-1;i<=1;i++)box(g,.02,.012,.76,brass,3.088,.95+i*.048,0);
  for(let i=0;i<5;i++)box(g,.034,.007,1.71,cream,-2.69+i*.13,1.418,-.02);
  for(let i=0;i<3;i++)box(g,.81,.012,.021,cream,-.1,.301,1.21+i*.09);

  // A rolled striped sunshade and scalloped hem.
  const rail=cyl(g,.07,.07,4.37,C.sage,-1.18,2.55,1.065);
  rail.rotation.z=Math.PI/2;
  for(let i=0;i<17;i++){
    const x=-3.18+i*.25, color=i%2?cream:0xd65e62;
    const fabric=box(g,.251,.035,.39,color,x,2.525,1.24);
    fabric.rotation.x=.24;
    const edge=cyl(g,.125,.125,.034,color,x,2.47,1.431);
    edge.rotation.x=Math.PI/2;edge.scale.z=.68;
  }
  const warm=new T.PointLight(0xffbd75,2.7,3.7);
  warm.position.set(-1.75,2.16,.6);g.add(warm);

}
