// mioza.org /3d/van.js: THE VAN ON THE MAIN PAGE, made from scratch on the owner's word (2026-12-14: "you could remake this from scratch a
// million times better"; "Make it just one 3D model. A van with the other things in the background"; "get rid of the buttons to look around.
// Just make the clicking and dragging experience enjoyable. Like maybe autozoom at certain angles and they do not have to see everything").
//
// WHAT IT IS: one scene in <div id="see3d">, every shape made here with three.js (only the painting is a picture file). The near side of the
// van is cut away, so the bed, bathroom, kitchen and desk are seen from outside. Behind it: the basecamp (a vertical farm like a wall, a long table, and a pile of five stones; no tents and no fire, on the owner's word), the workshop, the servers.
// HOW IT MOVES: only left and right, by dragging the picture or the bar under it. One number `u` (0 to 1) runs along ONE SMOOTH PATH: far at both
// ends, with one soft dip toward the open side in the middle (THE CAMERA'S WAY, below; "I want it to feel really pleasant to pan across"). Nothing snaps: let go and it coasts.
// It is drawn only when something moves. If it cannot start, the reason is written in its place.
// Measures are metres: x = along the van (front is +), y = up, z = toward the person (the cut-away side is +).

// THE CAMERA'S WAY (the owner, 2026-12-16): "the van view as it moves accross the slider should be an upside down bell curve with just one hump so
// it feels smooth". So: far at both ends, and one soft dip toward the open side of the van in the middle. Angle, height angle, distance, what is looked at:
const LEFT = { az: -0.95, el: 0.27, d: 11.6, at: [-0.6, 1.45, -0.6] };      // from behind, the servers beyond
const NEAR = { az: 0.06, el: 0.14, d: 5.9, at: [-1.28, 1.5, -0.2] };        // the dip: bed, bathroom, kitchen and desk
const RIGHT = { az: 1.2, el: 0.27, d: 12.4, at: [0.5, 1.5, -1.0] };         // from the front, the farm and the workshop beyond
const FIRST = 0.68;                                                         // the angle it starts at: the whole van, its front and its open side together
const WIDE = 0.42;                                                          // how wide the bell is, where the slider goes from -1 to 1
const C = { pink: 0xF2A9BE, rose: 0xDE8FA6, sage: 0x8FA6A4, mint: 0xCFE0DE, dark: 0x3B3942, wood: 0xD9B98C, oak: 0xB98F5E, white: 0xFCFCFD, amber: 0xFFD98A, grass: 0xE1EFDF, leaf: 0x8DB596, red: 0xC65B45 };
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
const cyl = (p, r1, r2, h, m, x, y, z, n) => add(p, new T.CylinderGeometry(r1, r2, h, n || 28), m, x, y, z);
const ball = (p, r, m, x, y, z) => add(p, new T.SphereGeometry(r, 20, 14), m, x, y, z);
// a box with soft edges; (x, y, z) is its middle
function soft(p, w, h, d, r, m, x, y, z) {
  r = Math.min(r, Math.min(w, h, d) * 0.49); const e = 0.00001, q = r - e, s = new T.Shape();
  s.absarc(e, e, e, -Math.PI / 2, -Math.PI, true); s.absarc(e, h - q * 2, e, Math.PI, Math.PI / 2, true);
  s.absarc(w - q * 2, h - q * 2, e, Math.PI / 2, 0, true); s.absarc(w - q * 2, e, e, 0, -Math.PI / 2, true);
  const g = new T.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSegments: 6, steps: 1, bevelSize: q, bevelThickness: r, curveSegments: 4 });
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
function body(g) {
  // two colours by height: pink below, a darker line, white above
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 300;
  const c = cv.getContext('2d'); c.fillStyle = '#F3F5F8'; c.fillRect(0, 0, 4, 300); c.fillStyle = '#F2A9BE'; c.fillRect(0, 180, 4, 120); c.fillStyle = '#DE8FA6'; c.fillRect(0, 174, 4, 7);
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
  soft(g, 0.9, 0.16, 0.42, 0.05, C.sage, -0.1, 0.22, W / 2 + 0.25);       // the step up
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
  const r = group(g, -0.14, y + 0.64, B + 0.26, -0.5); cyl(r, 0.07, 0.085, 0.06, C.dark, 0, 0.03, 0); ball(r, 0.055, C.white, 0, 0.09, 0);
  const j1 = group(r, 0, 0.09, 0); j1.rotation.z = 0.35; cyl(j1, 0.034, 0.04, 0.3, C.white, 0, 0.15, 0); ball(j1, 0.048, C.rose, 0, 0.3, 0);
  const j2 = group(j1, 0, 0.3, 0); j2.rotation.z = 1.5; cyl(j2, 0.026, 0.032, 0.26, C.white, 0, 0.13, 0); ball(j2, 0.038, C.rose, 0, 0.26, 0);
  const j3 = group(j2, 0, 0.26, 0); j3.rotation.z = 0.9; box(j3, 0.08, 0.02, 0.03, C.dark, 0, 0.04, 0); [-1, 1].forEach((s) => box(j3, 0.014, 0.09, 0.028, C.dark, s * 0.034, 0.085, 0));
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
const patch = (g, r, sx) => { const m = add(g, new T.CircleGeometry(r, 56), C.grass, 0, 0.004, 0); m.rotation.x = -Math.PI / 2; m.scale.x = sx || 1; m.castShadow = false; };
function tree(p, x, z, s, round) {
  const g = group(p, x, 0, z); g.scale.setScalar(s); cyl(g, 0.09, 0.13, 0.9, C.oak, 0, 0.45, 0, 10);
  if (round) { ball(g, 0.75, C.leaf, 0, 1.5, 0); ball(g, 0.5, 0x9CC3A5, 0.45, 1.25, 0.2); ball(g, 0.45, 0x9CC3A5, -0.4, 1.8, 0.1); }
  else [[0.95, 1.2, 1.2], [0.75, 1.0, 1.85], [0.5, 0.9, 2.45]].forEach((c, i) => add(g, new T.ConeGeometry(c[0], c[1], 20), [0x7FA98A, C.leaf, 0x9CC3A5][i], 0, c[2], 0));
}
// A VERTICAL FARM THAT LOOKS LIKE A WALL (the owner, 2026-12-14): shelves of plants one above the other, a strip of light over each; `w` metres wide
function farm(p, x, z, ry, w) {
  const g = group(p, x, 0, z, ry), ROWS = 6, GAP = 0.45, each = Math.floor((w - 0.3) / 0.21), n = ROWS * each, H = 0.3 + ROWS * GAP;
  soft(g, w + 0.16, 0.16, 0.8, 0.04, C.sage, 0, 0.09, 0); box(g, w, H - 0.1, 0.06, C.white, 0, 0.12 + (H - 0.1) / 2, -0.3); soft(g, w + 0.16, 0.12, 0.8, 0.04, C.sage, 0, H + 0.08, 0);
  [-1, 1].forEach((s) => soft(g, 0.1, H, 0.72, 0.03, C.sage, s * w / 2, 0.1 + H / 2, 0));
  const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(0.105, 1), new T.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), n);
  const fruit = new T.InstancedMesh(new T.SphereGeometry(0.034, 10, 8), new T.MeshStandardMaterial({ roughness: 0.5 }), n);
  const m = new T.Matrix4(), c = new T.Color(), greens = [0x6FA57C, 0x8DC08F, 0x5E9670, 0xA5CF8E, 0x86B56F, 0xB7D88F], ripe = [0xD9483B, 0xF2B53C, 0xDE8FA6]; let i = 0;
  for (let r = 0; r < ROWS; r++) {
    const y = 0.28 + r * GAP; soft(g, w - 0.12, 0.09, 0.5, 0.03, C.white, 0, y, 0.02); box(g, w - 0.24, 0.02, 0.4, 0x6B5546, 0, y + 0.045, 0.02);
    box(g, w - 0.24, 0.018, 0.05, glow(r % 2 ? 0xFFF3D6 : 0xFFD3E4), 0, y + GAP - 0.06, 0.12);
    for (let q = 0; q < each; q++) {
      const a = Math.sin(i * 12.9898) * 43758.5453, k = a - Math.floor(a), s = 0.85 + k * 0.4, px = -(each - 1) * 0.105 + q * 0.21, pz = 0.06 + (k - 0.5) * 0.1;
      m.makeScale(s, s * 1.15, s); m.setPosition(px, y + 0.13, pz); leaves.setMatrixAt(i, m); leaves.setColorAt(i, c.set(greens[(r * 2 + Math.floor(q / 5)) % 6]));
      const f = r % 2 && k > 0.35 ? 1 : 0.0001; m.makeScale(f, f, f); m.setPosition(px + (k - 0.6) * 0.1, y + 0.11 + k * 0.05, pz + 0.115); fruit.setMatrixAt(i, m); fruit.setColorAt(i, c.set(ripe[(r >> 1) % 3])); i++;
    }
  }
  leaves.castShadow = leaves.receiveShadow = true; g.add(leaves, fruit);
}
// A PILE OF FIVE STONES (the owner, 2026-12-14, in the place of the camp fire): it was the logo until the van became the logo on 2026-12-16
function cairn(p, x, z, ry) {
  const g = group(p, x, 0, z, ry), K = 0.0102;         // metres for one step of that drawing
  [[158, 343, 230, 286, 0xA3B8B6], [173, 313, 184, 233, 0xCFC4B8], [206, 309, 146, 189, 0xD9C7A6], [211, 282, 115, 150, 0xCDB9BD], [232, 274, 88, 116, 0xF2A9BE]].forEach((s, i) => {
    const w = (s[1] - s[0]) / 2, h = (s[3] - s[2]) / 2, geo = new T.SphereGeometry(1, 48, 32), at = geo.attributes.position, v = new T.Vector3();
    const full = (n) => Math.sign(n) * Math.pow(Math.abs(n), 0.8);      // a pebble: fuller than a ball, and not quite even
    for (let j = 0; j < at.count; j++) {
      v.fromBufferAttribute(at, j); const b = 1 + 0.035 * Math.sin(v.x * 2.3 + i * 1.7) + 0.03 * Math.sin(v.z * 2.9 + i * 2.4);
      at.setXYZ(j, full(v.x) * b * w * K, full(v.y) * b * h * K * 1.04, full(v.z) * b * w * K * 0.82);
    }
    geo.computeVertexNormals();
    add(g, geo, mat(s[4], { roughness: 0.65 }), ((s[0] + s[1]) / 2 - 245) * K, (286 - (s[2] + s[3]) / 2) * K, 0);
  });
}
function camp(p) {
  const g = group(p, -9, 0, -3.6, 0.55); patch(g, 4.3, 1.15);
  farm(g, -1.0, -1.9, 0.1, 5.0); farm(g, 3.0, -1.5, -0.3, 2.6);
  cairn(g, -0.4, 1.1, -0.1);
  // the long table, with plates for everyone
  const t = group(g, 2.6, 0, 1.5, -0.15); soft(t, 2.6, 0.08, 0.8, 0.03, C.wood, 0, 0.74, 0); [-1.1, 1.1].forEach((x) => box(t, 0.08, 0.7, 0.6, C.oak, x, 0.36, 0));
  [-0.75, 0.75].forEach((z) => { soft(t, 2.4, 0.07, 0.3, 0.03, C.wood, 0, 0.44, z); [-1, 1].forEach((x) => box(t, 0.07, 0.4, 0.24, C.oak, x, 0.21, z)); });
  for (let i = 0; i < 4; i++) [-0.22, 0.22].forEach((z) => { cyl(t, 0.12, 0.09, 0.02, C.white, -0.95 + i * 0.63, 0.79, z); ball(t, 0.05, [C.red, C.leaf, C.amber][(i + (z > 0 ? 1 : 0)) % 3], -0.95 + i * 0.63, 0.81, z); });
}
function workshop(p, again) {
  const g = group(p, -4.2, 0, -9.2, 0.45); patch(g, 3.4, 1.1);
  box(g, 4.2, 0.08, 3.0, C.wood, 0, 0.05, 0); [-1.95, 1.95].forEach((x) => [-1.35, 1.35].forEach((z) => box(g, 0.12, 2.7, 0.12, C.oak, x, 1.4, z)));
  [-1, 1].forEach((s) => { const r = soft(g, 2.5, 0.09, 3.5, 0.03, C.sage, s * 1.14, 3.12, 0); r.rotation.z = -s * 0.36; });
  // the bench with tools
  soft(g, 1.5, 0.08, 0.6, 0.03, C.wood, -1.05, 0.95, -0.9); [-1.7, -0.4].forEach((x) => box(g, 0.1, 0.85, 0.5, C.oak, x, 0.5, -0.9)); soft(g, 0.4, 0.2, 0.22, 0.03, C.red, -1.4, 1.09, -0.9); cyl(g, 0.07, 0.06, 0.16, C.white, -0.8, 1.07, -0.9);
  // the easel with The Starry Night (Van Gogh, 1889, public domain)
  const e = group(g, 0.95, 0.09, 0.2, -0.1); [[-0.42, 0.06], [0.42, -0.06]].forEach((l) => { const q = box(e, 0.06, 2.1, 0.05, C.oak, l[0], 1.03, 0); q.rotation.z = l[1] * 2; }); const b = box(e, 0.05, 2.0, 0.05, C.oak, 0, 0.95, -0.38); b.rotation.x = 0.36;
  box(e, 1.1, 0.05, 0.12, C.oak, 0, 0.82, 0.06); soft(e, 1.36, 1.1, 0.05, 0.015, C.white, 0, 1.41, 0.06);
  const pic = add(e, new T.PlaneGeometry(1.26, 1.0), new T.MeshBasicMaterial({ color: 0xE9EEF6 }), 0, 1.41, 0.09); pic.castShadow = false;
  new T.TextureLoader().load('/3d/painting.jpg', (t) => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; pic.material.map = t; pic.material.color.set(0xFFFFFF); pic.material.needsUpdate = true; again(); });
}
function servers(p) {
  const g = group(p, 2.6, 0, -8.6, -0.12); patch(g, 3.3, 1.2);
  box(g, 4.6, 0.1, 2.0, 0xD5DADF, 0, 0.06, 0); box(g, 4.6, 2.5, 0.1, C.white, 0, 1.35, -0.95); [-2.25, 2.25].forEach((x) => box(g, 0.1, 2.5, 2.0, C.white, x, 1.35, 0)); soft(g, 5.0, 0.14, 2.5, 0.05, C.sage, 0, 2.68, 0.05);
  [-1.2, 1.2].forEach((x) => { const s = soft(g, 2.1, 0.05, 1.7, 0.02, 0x2F4058, x, 3.05, 0); s.rotation.x = 0.28; box(g, 0.06, 0.4, 0.06, C.dark, x, 2.9, -0.4); });
  const n = 4 * 9 * 8, led = new T.InstancedMesh(new T.BoxGeometry(0.05, 0.03, 0.02), new T.MeshBasicMaterial(), n), m = new T.Matrix4(), c = new T.Color(), tones = [0x9BE3B0, 0x9BE3B0, 0xFFD27A, 0xF2A9BE, 0x9BE3B0, 0xA9DDF2]; let i = 0;
  for (let k = 0; k < 4; k++) {
    const x = -1.56 + k * 1.04; soft(g, 0.92, 2.2, 0.8, 0.04, C.dark, x, 1.22, -0.4);
    for (let r = 0; r < 9; r++) { box(g, 0.8, 0.17, 0.03, 0x55525E, x, 0.32 + r * 0.225, 0.01); for (let q = 0; q < 8; q++) { m.makeTranslation(x - 0.31 + q * 0.088, 0.32 + r * 0.225, 0.035); led.setMatrixAt(i, m); led.setColorAt(i, c.set(tones[(i * 5 + r * 3 + k) % 6])); i++; } }
  }
  g.add(led);
}

// ------------------------------------------------------------------------------------------------ the whole scene
function build(again) {
  scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xFFFFFF, 0xEDE6EA, 1.65));
  const sun = new T.DirectionalLight(0xFFF6EA, 1.75); sun.position.set(6, 13, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -14, right: 12, top: 12, bottom: -10, near: 1, far: 45 }); scene.add(sun, sun.target); sun.target.position.set(-2, 0, -4);
  scene.background = new T.Color(0xD6ECF4); scene.fog = new T.Fog(0xD6ECF4, 26, 60);      // a sky and a meadow, so that the edge of the picture is a frame and not a cut
  const ground = new T.Mesh(new T.CircleGeometry(80, 64), mat(0xCFE3C8, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const v = group(scene); body(v); inside(v);
  camp(scene); workshop(scene, again); servers(scene);
  [[-13.5, -7.5, 1.5, 0], [-11.5, -9.5, 1.25, 1], [-8.2, -10.5, 1.6, 0], [-0.9, -12.5, 1.5, 1], [-6.8, -13.5, 1.8, 0], [1.6, -13.5, 1.9, 0], [6.4, -10.8, 1.5, 1], [8.0, -8.2, 1.3, 0], [4.6, -13.0, 1.6, 0], [-14.5, -1.5, 1.4, 1], [-13.8, 2.0, 1.2, 0]].forEach((t) => tree(scene, t[0], t[1], t[2], t[3]));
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
</style><div id="van3d"><canvas role="img" aria-label="A van with one side cut away: a bed, a bathroom, a kitchen and a desk inside. Behind it a wall of growing vegetables with a long table and a stack of five stones, a workshop with a painting, and a small house of servers."></canvas><p></p></div><input id="vanbar" type="range" min="0" max="1000" step="1" aria-label="Look around the van, left to right">`;
const stage = host.querySelector('#van3d'), cv = host.querySelector('canvas'), note = host.querySelector('p'), bar = host.querySelector('#vanbar');

// THE PATH: a table of camera places along the slider, straight from the bell
const PATH = (() => {
  const N = 900, list = (v) => [v.az, v.el, Math.log(v.d), ...v.at], [L, M, R] = [LEFT, NEAR, RIGHT].map(list);      // (distance as a logarithm: zooming then feels even)
  const e = (x) => Math.exp(-x * x / (2 * WIDE * WIDE)), bell = (x) => (e(x) - e(1)) / (1 - e(1));                   // 0 at both ends, 1 in the middle
  const rows = Array.from({ length: N + 1 }, (_, i) => {
    const x = 2 * i / N - 1, row = M.map((m, j) => { const far = L[j] + (R[j] - L[j]) * (x + 1) / 2; return far + (m - far) * bell(x); });
    row[0] = M[0] + (R[0] - L[0]) / 2 * x + ((R[0] + L[0]) / 2 - M[0]) * x * x; return row;                          // the angle does not dip: it goes round at an even pace
  });
  return { N, rows, start: rows.findIndex((r) => r[0] >= FIRST) / N };
})();
let u = PATH.start, speed = 0, goal = u, held = null, barHeld = false, seen = false, started = false, ready = false;
bar.value = Math.round(u * 1000);
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches, inside01 = (x) => Math.max(0, Math.min(1, x));

function aim() {
  const f = inside01(u) * PATH.N, i = Math.min(PATH.N - 1, Math.floor(f)), k = f - i, v = PATH.rows[i].map((a, j) => a + (PATH.rows[i + 1][j] - a) * k);
  const wide = Math.max(1, Math.min(1.7, Math.pow(1.65 / cam.aspect, 0.75)));      // a narrow screen stands further back
  const az = v[0], el = v[1], d = Math.exp(v[2]) * wide;
  cam.position.set(v[3] + d * Math.cos(el) * Math.sin(az), v[4] + d * Math.sin(el), v[5] + d * Math.cos(el) * Math.cos(az)); cam.lookAt(v[3], v[4], v[5]);
}
function frame(now) {
  raf = 0; if (!ready) return;
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
  // a soft spring toward the goal: its speed never jumps, so it starts gently, follows the hand, and slows down gently
  const w = calm ? 60 : held ? 16 : barHeld ? 9 : 4, off = u - goal, q = (speed + w * off) * dt, e = Math.exp(-w * dt);
  u = goal + (off + q) * e; speed = (speed - w * q) * e;
  if (!barHeld) bar.value = Math.round(inside01(u) * 1000);
  aim(); gl.render(scene, cam);
  if (held || barHeld || Math.abs(goal - u) > 0.00005 || Math.abs(speed) > 0.0002) again();
}
function again() { if (!raf && ready && seen) { raf = requestAnimationFrame(frame); } }
function wake() { if (!raf) last = performance.now(); again(); }
function size() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!ready || !w || !h) return;
  gl.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); wake();
}

// dragging the picture: the whole width of it is a good third of the path
cv.addEventListener('pointerdown', (e) => { if (!ready || e.button) return; goal = inside01(u); held = { x: e.clientX, t: performance.now(), v: 0 }; cv.setPointerCapture(e.pointerId); cv.classList.add('held'); wake(); });
cv.addEventListener('pointermove', (e) => {
  if (!held) return; const now = performance.now(), dt = Math.max(1, now - held.t) / 1000, step = -(e.clientX - held.x) / stage.clientWidth * 0.38;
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
    ready = true; size(); gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true;      // nothing in the scene moves, so its shadows are worked out once
    note.textContent = ''; wake();
  } catch (e) { console.error('van', e); ready = false; note.textContent = 'The van could not be drawn: ' + (e && e.message || e); }
}
// the page is drawn by React after this file starts: wait for the place, and go back into it if it is ever drawn again
const place = () => { const at = document.getElementById('see3d'); if (at && host.parentNode !== at) { at.appendChild(host); size(); } };
new MutationObserver(place).observe(document.documentElement, { childList: true, subtree: true }); place();
new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; if (!seen) return; if (!started) { started = true; start(); } else wake(); }, { rootMargin: '600px 0px' }).observe(stage);
