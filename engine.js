// 動畫引擎：把「劇本 JSON」畫成 1280×720 的畫面。draw(g, movie, sceneIndex, p, sec, subtitle) 只由輸入決定，播放和輸出影片共用。
const W = 1280, H = 720, TAU = Math.PI * 2;
const KAI = '"LXGW WenKai TC","BiauKai","DFKai-SB","Kaiti TC",serif';
const SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const INK = '#2b2320';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = u => u * u * (3 - 2 * u);
const seg = (p, a, b) => smooth(clamp((p - a) / (b - a), 0, 1));
const back = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;

function shade(hex, k) { // k<0 變暗，k>0 變亮
  const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(c => Math.round(c + (t - c) * a).toString(16).padStart(2, '0')).join('');
}
function fillEl(g, c, x, y, rx, ry = rx) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); }
function fillPath(g, c, d) { g.fillStyle = c; g.fill(new Path2D(d)); }
function limb(g, c, w, pts) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); }

/* ---------- 內建道具：100×100 的格子，底邊中央著地，臉朝右 ---------- */
const LIB = {
  tree: [['r', 43, 48, 14, 52, 4, '#7a4f33'], ['c', 30, 42, 24, '#4c8a4a'], ['c', 70, 42, 24, '#417c42'], ['c', 50, 24, 26, '#5a9b52'], ['c', 42, 18, 10, '#74b265']],
  pine: [['r', 45, 78, 10, 22, 2, '#6b4630'], ['p', 'M50 2L76 40H24Z', '#3f7a52'], ['p', 'M50 24L84 62H16Z', '#37704a'], ['p', 'M50 44L92 84H8Z', '#2f6342']],
  stump: [['p', 'M22 40C24 66 20 84 6 100H94C80 84 76 66 78 40Z', '#8a5a3a'], ['p', 'M60 42C62 66 66 84 74 100H94C80 84 76 66 78 40Z', '#6f452b'], ['e', 50, 40, 28, 11, '#e0b27a'], ['l', 'M36 40A14 5 0 1 0 64 40A14 5 0 1 0 36 40M44 40A6 2 0 1 0 56 40', '#a87643', 2]],
  rock: [['p', 'M4 100C4 70 22 46 48 42C78 38 98 66 97 100Z', '#8d8f94'], ['p', 'M56 42C80 42 98 68 97 100H70C74 78 70 58 56 42Z', '#70737a']],
  rabbit: [['c', 14, 76, 9, '#ffffff'], ['e', 40, 74, 28, 22, '#f3efe8'], ['e', 30, 92, 16, 7, '#e2dcd2'], ['e', 62, 94, 10, 5, '#e2dcd2'], ['p', 'M62 40C50 20 50 4 56 2C64 4 70 22 71 40Z', '#f3efe8'], ['p', 'M72 40C70 18 76 4 82 4C88 10 84 28 80 42Z', '#e8e1d6'], ['p', 'M64 36C57 22 56 10 58 8C63 12 67 24 68 37Z', '#eba9a4'], ['c', 72, 52, 18, '#f8f5ef'], ['c', 78, 48, 3.2, INK], ['c', 89, 54, 2.6, '#d9756f'], ['c', 76, 58, 4, '#f4c4be']],
  bird: [['p', 'M4 44L30 52L26 64Z', '#3b6ea8'], ['e', 48, 58, 28, 18, '#4f86c6'], ['p', 'M30 52C40 22 58 18 66 20C64 42 54 58 40 62Z', '#3b6ea8'], ['c', 74, 46, 14, '#4f86c6'], ['p', 'M86 42L99 48L86 53Z', '#f2a33a'], ['c', 78, 43, 3, INK], ['e', 54, 68, 18, 8, '#e9eef5']],
  fish: [['p', 'M2 34L30 52L2 72C8 58 8 48 2 34Z', '#d9542f'], ['e', 56, 53, 38, 22, '#ec6f3c'], ['p', 'M44 32C54 16 68 20 72 34Z', '#d9542f'], ['c', 80, 48, 5, '#ffffff'], ['c', 81, 48, 2.6, INK], ['l', 'M66 38C60 48 60 58 66 68', '#c4461f', 2.5]],
  horse: [['l', 'M12 44C2 52 4 70 6 78', '#4a2c1c', 7], ['l', 'M24 64V96M34 66V96', '#6e4227', 8], ['l', 'M62 66V96M72 62V96', '#855433', 8], ['p', 'M12 46C14 36 40 38 58 40L76 12L84 6L86 14L98 28C98 34 92 37 86 34L82 32C80 46 80 64 68 68H24C12 68 10 56 12 46Z', '#9a6440'], ['p', 'M56 40C60 24 68 12 80 6L78 16C72 22 68 32 66 44Z', '#4a2c1c'], ['c', 87, 21, 2.2, INK]],
  tiger: [['l', 'M12 56C0 50 2 34 10 30', '#e08a2c', 7], ['l', 'M22 72V95M34 74V95M56 74V95M68 72V95', '#d07a20', 11], ['e', 42, 62, 32, 19, '#ee9a38'], ['l', 'M26 47L30 62M38 44L41 60M50 45L52 60', INK, 4], ['c', 64, 26, 7, '#d07a20'], ['c', 88, 26, 7, '#d07a20'], ['c', 76, 42, 20, '#ee9a38'], ['e', 82, 51, 11, 8, '#fff4e2'], ['c', 72, 39, 2.8, INK], ['c', 86, 39, 2.8, INK], ['p', 'M79 46H89L84 51Z', INK], ['l', 'M72 28H82M74 33H80', INK, 2.6]],
  snake: [['l', 'M6 92C22 74 34 74 44 86S66 98 74 80S66 54 78 44', '#4f8f4b', 13], ['l', 'M8 91C22 76 34 76 44 88S66 99 73 80', '#a8cf6e', 3], ['e', 82, 38, 14, 10, '#5da257'], ['c', 87, 35, 2.4, INK], ['l', 'M95 40L100 38M95 40L100 43', '#cf3a32', 2]],
  frog: [['e', 24, 86, 20, 11, '#3f8a44'], ['e', 78, 88, 14, 9, '#3f8a44'], ['e', 50, 72, 34, 25, '#5cae52'], ['e', 54, 80, 24, 15, '#d6eaa4'], ['c', 40, 42, 13, '#5cae52'], ['c', 70, 42, 13, '#5cae52'], ['c', 41, 41, 8, '#ffffff'], ['c', 71, 41, 8, '#ffffff'], ['c', 43, 41, 4, INK], ['c', 73, 41, 4, INK], ['l', 'M38 62C48 72 66 72 76 61', '#2d6432', 3]],
  turtle: [['e', 22, 90, 10, 8, '#6fa75c'], ['e', 66, 90, 10, 8, '#6fa75c'], ['l', 'M70 78C82 76 82 60 86 54', '#7db867', 13], ['e', 88, 50, 12, 10, '#7db867'], ['c', 92, 47, 2.4, INK], ['p', 'M6 84C8 50 28 40 44 40S80 52 82 84Z', '#7a5a34'], ['l', 'M26 82L32 58L44 48L56 58L62 82M32 58H56', '#c79a56', 3.4]],
  boat: [['l', 'M48 74V10', '#6b4630', 4], ['p', 'M52 12C80 24 84 48 80 64H52Z', '#f4ead2'], ['p', 'M2 70H98C94 90 84 98 70 98H26C14 98 6 88 2 70Z', '#8a5a3a'], ['p', 'M4 78H97L95 84H6Z', '#6f452b']],
  jar: [['p', 'M36 20H64V32C84 42 84 84 68 100H32C16 84 16 42 36 32Z', '#9c4f33'], ['p', 'M58 32C78 42 76 84 60 100H68C84 84 84 42 64 32Z', '#7b3a24'], ['r', 32, 14, 36, 9, 4, '#7b3a24'], ['p', 'M34 50H56V74H34Z', '#c9352b']],
  cup: [['p', 'M20 40H80C80 70 66 80 56 82V92H72V100H28V92H44V82C34 80 20 70 20 40Z', '#3f7f86'], ['e', 50, 40, 30, 8, '#8ed0cd'], ['e', 50, 41, 24, 5, '#e8c36a']],
  scroll: [['r', 16, 22, 68, 64, 2, '#f8efd8'], ['r', 10, 14, 80, 11, 5, '#8a5a3a'], ['r', 10, 84, 80, 11, 5, '#8a5a3a'], ['l', 'M30 38V72M42 38V66M54 38V72M66 38V60', INK, 3.4]],
  sword: [['p', 'M46 4L50 0L54 4V68H46Z', '#cdd6dd'], ['p', 'M50 0L54 4V68H50Z', '#9fabb5'], ['r', 32, 67, 36, 7, 3, '#d9a53a'], ['r', 46, 74, 8, 20, 3, '#7b2f26'], ['c', 50, 96, 5, '#d9a53a']],
  house: [['r', 14, 48, 72, 52, 0, '#f1e3c8'], ['r', 40, 62, 20, 38, 0, '#7a4a30'], ['r', 20, 60, 13, 14, 0, '#7fa4b0'], ['r', 67, 60, 13, 14, 0, '#7fa4b0'], ['p', 'M0 52C16 46 24 34 30 20H70C76 34 84 46 100 52Z', '#5a6670'], ['r', 27, 15, 46, 7, 3, '#444f58']],
};
const ANIMALS = new Set(['rabbit', 'bird', 'fish', 'horse', 'tiger', 'snake', 'frog', 'turtle', 'boat']);

function drawShapes(g, shapes) {
  for (const s of shapes) {
    if (s[0] === 'c') fillEl(g, s[4], s[1], s[2], s[3]);
    else if (s[0] === 'e') fillEl(g, s[5], s[1], s[2], s[3], s[4]);
    else if (s[0] === 'r') { g.fillStyle = s[6]; g.beginPath(); g.roundRect(s[1], s[2], s[3], s[4], s[5]); g.fill(); }
    else if (s[0] === 'p') fillPath(g, s[2], s[1]);
    else if (s[0] === 'l') { g.strokeStyle = s[2]; g.lineWidth = s[3]; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(s[1])); }
  }
}

/* ---------- 人物：高約 200，腳底中央是原點，臉朝右 ---------- */
function person(g, c, pose, mood, walking, sec) {
  const robe = c.color, dark = shade(robe, -.24), skin = c.skin, hair = c.age === 'old' ? '#d9d6d0' : '#2a2322';
  const kid = c.age === 'child', modern = c.outfit === 'modern', armor = c.outfit === 'armor';
  const ph = sec * 9, sw = walking ? Math.sin(ph) : 0;
  g.save();
  if (kid) g.scale(.76, .76);
  if (pose === 'lie') { g.translate(-90, -30); g.rotate(-Math.PI / 2); g.scale(-1, 1); }
  const sit = pose === 'sit', kneel = pose === 'kneel', low = sit || kneel ? 46 : 0;
  if (pose === 'bow') g.rotate(.22);
  g.translate(0, walking ? -Math.abs(Math.cos(ph)) * 7 : Math.sin(sec * 2.2) * 1.2);
  const legC = modern ? '#3b4a63' : '#efe6d6', shoe = '#2f2926';
  if (sit) { limb(g, modern ? legC : dark, 26, [[-6, -34], [40, -34], [44, -8]]); fillEl(g, shoe, 50, -5, 15, 7); }
  else if (kneel) { limb(g, modern ? legC : dark, 28, [[-22, -14], [34, -14]]); }
  else for (const [x, d] of [[-14, -1], [14, 1]]) { const f = x + d * sw * 20; limb(g, legC, 19, [[x, -58], [f, -10]]); fillEl(g, shoe, f + 5, -5, 14, 7); }
  g.save(); g.translate(0, low);
  // 後手
  const A = { stand: [[-34, -88], [-36, -62]], point: [[-34, -88], [-36, -62]], raise: [[-46, -140], [-44, -176]], hold: [[4, -84], [38, -88]], think: [[-20, -82], [12, -84]], cover: [[-50, -140], [-26, -166]], bow: [[6, -84], [40, -92]] }[pose] || [[-34, -88], [-36, -62]];
  const B = { stand: [[34, -88], [36, -62]], point: [[52, -112], [82, -118]], raise: [[46, -140], [44, -176]], hold: [[36, -78], [58, -92]], think: [[40, -92], [22, -122]], cover: [[50, -140], [30, -166]], bow: [[36, -80], [52, -94]] }[pose] || [[34, -88], [36, -62]];
  const arm = (s, [e, h], d) => { const k = walking && ['stand', undefined].includes(pose) ? d * sw * 22 : 0; const hx = h[0] + k, ex = e[0] + k * .5; limb(g, d < 0 ? dark : shade(robe, -.12), 21, [s, [ex, e[1]], [hx, h[1]]]); fillEl(g, skin, hx + (h[0] - e[0]) * .12, h[1] + (h[1] - e[1]) * .22, 10); };
  arm([-22, -112], A, -1);
  // 身體
  const hem = sit || kneel ? -72 : modern ? -58 : -22, wide = modern ? 30 : sit || kneel ? 38 : 42;
  g.fillStyle = robe; g.beginPath(); g.moveTo(-26, -126); g.quadraticCurveTo(0, -136, 26, -126); g.lineTo(wide, hem); g.quadraticCurveTo(0, hem + 9, -wide, hem); g.fill();
  g.fillStyle = dark; g.beginPath(); g.moveTo(-26, -126); g.lineTo(-10, -128); g.lineTo(-wide * .45, hem + 5); g.lineTo(-wide, hem); g.fill();
  if (armor) { g.strokeStyle = shade(robe, .3); g.lineWidth = 3; for (let y = -112; y < hem - 6; y += 16) { g.beginPath(); g.moveTo(-28, y); g.quadraticCurveTo(0, y + 9, 28, y); g.stroke(); } }
  else if (!modern) { limb(g, '#fbf6ea', 7, [[-13, -128], [4, -104], [17, -128]]); g.fillStyle = c.belt; g.beginPath(); g.roundRect(-33, -90, 66, 12, 4); g.fill(); }
  else { limb(g, shade(robe, .45), 5, [[-10, -129], [0, -120], [10, -129]]); }
  // 頭
  g.save(); g.translate(2, -162); if (mood === 'sad' || mood === 'sleep') g.rotate(.13);
  if (c.gender === 'f') { fillPath(g, hair, 'M-40 -4C-44 40 -34 54 -22 58L-14 20Z M30 0C38 36 34 50 26 56L18 20Z'); }
  fillEl(g, hair, 0, -5, 40, 38); fillEl(g, skin, 5, 4, 35, 33); fillEl(g, skin, -31, 8, 7, 9);
  fillPath(g, hair, 'M-34 -2C-30 -36 30 -40 39 -4C24 -20 6 -20 -10 -18C-22 -16 -28 -10 -34 -2Z');
  const hat = c.hat;
  if (hat === 'none' && !modern) { fillEl(g, hair, -4, -46, 14, 13); g.fillStyle = c.belt; g.fillRect(-14, -39, 20, 5); }
  if (hat === 'straw') { fillPath(g, '#d9ae5c', 'M-62 -12C-34 -26 -14 -62 0 -64C16 -62 36 -26 66 -12C30 -4 -28 -4 -62 -12Z'); fillPath(g, '#b98a3b', 'M8 -62C24 -54 42 -24 66 -12C46 -7 30 -7 20 -7C24 -28 18 -48 8 -62Z'); }
  if (hat === 'official') { g.fillStyle = '#26262e'; g.beginPath(); g.roundRect(-34, -40, 70, 22, 8); g.roundRect(-24, -62, 48, 30, 10); g.fill(); limb(g, '#26262e', 7, [[-66, -32], [68, -32]]); }
  if (hat === 'crown') { g.fillStyle = '#26262e'; g.fillRect(-44, -56, 92, 9); g.fillStyle = '#e5b43c'; g.beginPath(); g.roundRect(-24, -50, 50, 24, 5); g.fill(); for (const x of [30, 37, 44]) limb(g, '#cf3a32', 3, [[x, -47], [x, -30]]); fillEl(g, '#cf3a32', 1, -38, 5); }
  if (hat === 'helmet') { fillPath(g, '#7d8790', 'M-41 -4C-42 -56 44 -58 42 -6C24 -20 -22 -20 -41 -4Z'); limb(g, '#cf3a32', 7, [[0, -46], [0, -66], [-14, -72]]); }
  if (hat === 'scarf') { fillPath(g, c.belt, 'M-38 -8C-36 -46 38 -50 40 -10C20 -24 -16 -24 -38 -8Z'); fillEl(g, c.belt, -40, -12, 9, 7); }
  // 五官
  g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineWidth = 3.6;
  const L = -4, R = 23, blink = mood === 'sleep' || (sec % 3.7) < .12;
  for (const x of [L, R]) {
    g.beginPath();
    if (blink) { g.arc(x, 1, 5, .2, Math.PI - .2); g.stroke(); }
    else if (mood === 'happy') { g.arc(x, 5, 5.5, Math.PI + .2, TAU - .2); g.stroke(); }
    else { g.ellipse(x, 2, mood === 'surprised' ? 5.4 : 4.2, mood === 'surprised' ? 6.4 : 5, 0, 0, TAU); g.fill(); fillEl(g, '#fff', x + 1.5, 0, 1.5); g.fillStyle = INK; }
  }
  g.lineWidth = 3.2; g.beginPath();
  const bw = { angry: [-11, -5, 5, 2, 18, 2, 30, -5], sad: [-11, -5, 3, -11, 17, -11, 30, -5], surprised: [-10, -13, 3, -15, 17, -15, 29, -13] }[mood];
  if (bw) { g.moveTo(bw[0], bw[1] - 3); g.lineTo(bw[2], bw[3] - 6); g.moveTo(bw[4], bw[5] - 6); g.lineTo(bw[6], bw[7] - 3); g.stroke(); }
  g.beginPath();
  if (mood === 'happy') { g.fillStyle = '#a3322b'; g.arc(10, 15, 8, 0, Math.PI); g.fill(); }
  else if (mood === 'surprised') { g.fillStyle = '#a3322b'; g.ellipse(10, 20, 5, 7, 0, 0, TAU); g.fill(); }
  else if (mood === 'sad' || mood === 'angry') { g.arc(10, 25, 7, Math.PI + .3, TAU - .3); g.stroke(); }
  else { g.arc(10, 14, 7, .35, Math.PI - .35); g.stroke(); }
  g.globalAlpha *= .35; fillEl(g, '#e2574c', -13, 14, 7, 5); fillEl(g, '#e2574c', 32, 14, 6, 5); g.globalAlpha /= .35;
  if (c.beard) fillPath(g, hair, 'M-6 22C0 18 6 22 10 22C14 22 20 18 27 22C28 44 16 60 10 66C2 58 -8 44 -6 22Z M4 27H16C14 31 6 31 4 27Z');
  g.restore();
  arm([24, -112], B, 1);
  g.restore(); g.restore();
}

/* ---------- 背景 ---------- */
const TIME = {
  day: { sky: ['#8fd0ea', '#dff2ee'], far: '#9cc7bd', mid: '#79ad86', gnd: '#c9b266', gnd2: '#b39a50', tint: null },
  dawn: { sky: ['#f7b89a', '#fdeac6'], far: '#d7a99c', mid: '#a59a78', gnd: '#cfae6a', gnd2: '#b8944f', tint: 'rgba(255,170,110,.10)' },
  dusk: { sky: ['#e0674a', '#fbc875'], far: '#a8606a', mid: '#7a5560', gnd: '#b98a52', gnd2: '#9d703e', tint: 'rgba(190,70,50,.14)' },
  night: { sky: ['#1a2452', '#4d5c93'], far: '#36457a', mid: '#2f4a5e', gnd: '#5d6470', gnd2: '#4c535f', tint: 'rgba(20,24,78,.30)' },
};
function hills(g, c, y, amp, k, off) { g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 20) g.lineTo(x, y - amp * (.5 + .5 * Math.sin(x * k + off)) - amp * .35 * Math.sin(x * k * 2.3 + off * 2)); g.lineTo(W, H); g.fill(); }
function cloud(g, x, y, s, c) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 60 * s, 20 * s, 0, 0, TAU); g.ellipse(x - 22 * s, y - 14 * s, 28 * s, 22 * s, 0, 0, TAU); g.ellipse(x + 20 * s, y - 20 * s, 34 * s, 28 * s, 0, 0, TAU); g.fill(); }
function stamp(g, name, x, y, s, a = 1) { g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s / 100, s / 100); g.translate(-50, -100); drawShapes(g, LIB[name]); g.restore(); }
function ground(g, T, y, c = T.gnd, c2 = T.gnd2) { g.fillStyle = c; g.beginPath(); g.moveTo(0, y + 8); g.quadraticCurveTo(W * .4, y - 16, W, y + 6); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.fillStyle = c2; g.globalAlpha = .5; g.beginPath(); g.moveTo(0, y + 130); g.quadraticCurveTo(W * .6, y + 88, W, y + 140); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.globalAlpha = 1; }
function backdrop(g, bg, sec) {
  const T = TIME[bg.time], gy = 440, P = bg.place;
  const sk = g.createLinearGradient(0, 0, 0, 480); sk.addColorStop(0, T.sky[0]); sk.addColorStop(1, T.sky[1]); g.fillStyle = sk; g.fillRect(0, 0, W, H);
  const indoor = P === 'palace' || P === 'room' || P === 'classroom' || P === 'well';
  if (!indoor) {
    if (bg.time === 'night') { g.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { g.globalAlpha = .35 + .5 * Math.abs(Math.sin(sec * .8 + i)); g.fillRect(i * 197 % W, i * 89 % 330, 3, 3); } g.globalAlpha = 1; fillEl(g, '#fdf3cf', 1040, 120, 52); fillEl(g, T.sky[0], 1020, 108, 46); }
    else fillEl(g, bg.time === 'day' ? '#fff3b8' : '#ffe2a0', bg.time === 'day' ? 1060 : 960, bg.time === 'day' ? 120 : 300, 58);
    for (const [x, y, s, v] of [[160, 110, 1.1, 7], [620, 70, .8, 5], [980, 190, .9, 9]]) cloud(g, (x + sec * v) % (W + 200) - 60, y, s, bg.time === 'night' ? 'rgba(160,175,220,.25)' : 'rgba(255,255,255,.75)');
  }
  if (P === 'mountain' || P === 'snow') {
    const a = P === 'snow' ? '#c5d5e4' : T.far, b = P === 'snow' ? '#a9bfd4' : T.mid;
    fillPath(g, a, 'M-40 460L180 150L330 330L520 90L760 380L930 180L1330 470Z'); fillPath(g, shade(a, -.13), 'M520 90L760 380L700 470H560L590 260Z M180 150L330 330L300 470L210 300Z M930 180L1330 470H1050Z');
    fillPath(g, '#fbfdff', 'M520 90L588 172L550 160L524 190L494 164L462 178Z M180 150L226 206L190 196L160 214L140 206Z'); hills(g, b, 440, 40, .006, 1);
    ground(g, T, gy, P === 'snow' ? '#f2f6fa' : undefined, P === 'snow' ? '#d5e0ea' : undefined); for (const [x, s] of [[70, 200], [1210, 230], [1090, 150]]) stamp(g, 'pine', x, gy + 30, s);
  } else if (P === 'river' || P === 'sea') {
    if (P === 'river') { hills(g, T.far, 380, 90, .005, 0); hills(g, T.mid, 420, 40, .009, 2); } else fillPath(g, T.far, 'M60 420C140 330 260 340 330 420Z');
    const w = bg.time === 'night' ? '#2c4a7c' : bg.time === 'dusk' ? '#a86a72' : '#4fa3bd'; g.fillStyle = w; g.fillRect(0, 416, W, H);
    g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 4; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const x = (i * 173 + sec * 16 * (1 + i % 3)) % (W + 120) - 60, y = 436 + i * 41 % (P === 'sea' ? 270 : 130); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 7, x + 36, y); g.stroke(); }
    if (P === 'river') { g.fillStyle = T.gnd; g.beginPath(); g.moveTo(0, 566); g.quadraticCurveTo(500, 526, W, 574); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
  } else if (P === 'palace') {
    g.fillStyle = '#8f2b26'; g.fillRect(0, 0, W, 470); g.fillStyle = '#74201e'; g.fillRect(0, 0, W, 70); g.fillStyle = '#e0ae42'; g.fillRect(0, 70, W, 10);
    g.fillStyle = '#b8473a'; g.beginPath(); g.roundRect(400, 120, 480, 330, 10); g.fill(); g.strokeStyle = '#e0ae42'; g.lineWidth = 8; g.stroke(); fillEl(g, '#e0ae42', 640, 260, 78); fillEl(g, '#b8473a', 640, 260, 62); fillPath(g, '#e0ae42', 'M596 280C606 240 626 268 640 226C654 268 674 240 684 280Z');
    for (const x of [90, 300, 940, 1150]) { g.fillStyle = '#c23c2e'; g.fillRect(x, 80, 44, 390); g.fillStyle = '#962a22'; g.fillRect(x, 80, 13, 390); g.fillStyle = '#e0ae42'; g.fillRect(x - 6, 92, 56, 14); }
    g.fillStyle = '#c99a66'; g.fillRect(0, 462, W, H); g.fillStyle = '#b4834f'; for (let i = -9; i < 10; i++) { g.beginPath(); g.moveTo(640 + i * 90, 462); g.lineTo(643 + i * 90, 462); g.lineTo(646 + i * 210, H); g.lineTo(638 + i * 210, H); g.fill(); }
  } else if (P === 'room' || P === 'classroom') {
    const c = P === 'classroom'; g.fillStyle = c ? '#f3e6c4' : '#e6cfa3'; g.fillRect(0, 0, W, 470);
    if (c) { g.fillStyle = '#8a5a3a'; g.fillRect(150, 70, 980, 300); g.fillStyle = '#2f6b58'; g.fillRect(164, 84, 952, 272); g.fillStyle = '#c9a26b'; g.fillRect(150, 366, 980, 14); }
    else { g.strokeStyle = '#8a5a3a'; g.lineWidth = 12; g.fillStyle = T.sky[1]; g.fillRect(470, 90, 340, 250); g.strokeRect(470, 90, 340, 250); g.lineWidth = 6; g.beginPath(); for (let x = 538; x < 800; x += 68) { g.moveTo(x, 90); g.lineTo(x, 340); } g.moveTo(470, 173); g.lineTo(810, 173); g.moveTo(470, 256); g.lineTo(810, 256); g.stroke(); g.fillStyle = '#7a4a30'; g.fillRect(0, 0, W, 34); g.fillRect(120, 34, 28, 436); g.fillRect(1132, 34, 28, 436); stamp(g, 'scroll', 980, 330, 210); }
    g.fillStyle = c ? '#d9b27c' : '#a9744a'; g.fillRect(0, 462, W, H); g.fillStyle = 'rgba(80,40,20,.16)'; for (let y = 474, d = 20; y < H; y += d, d *= 1.35) g.fillRect(0, y, W, 4);
  } else if (P === 'well') {
    g.fillStyle = '#4b525c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#39404a'; g.lineWidth = 6;
    for (let r = 0; r < 9; r++) for (let i = -1; i < 9; i++) { g.fillStyle = (r * 7 + i * 3) % 4 ? '#59616c' : '#666f7a'; g.beginPath(); g.roundRect(i * 170 + (r % 2) * 85, r * 82 - 20, 162, 74, 14); g.fill(); }
    fillEl(g, '#353b45', 640, 96, 262, 104); fillEl(g, T.sky[0], 640, 92, 236, 86); g.save(); g.beginPath(); g.ellipse(640, 92, 236, 86, 0, 0, TAU); g.clip(); cloud(g, 520 + sec * 9 % 260, 96, .9, 'rgba(255,255,255,.85)'); g.restore();
    fillPath(g, 'rgba(255,255,220,.13)', 'M430 130L850 130L1020 720H260Z'); g.fillStyle = '#3f6f6e'; g.fillRect(0, 560, W, H); g.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 9; i++) g.fillRect((i * 167 + sec * 9) % W, 574 + i * 37 % 120, 70, 4);
  } else {
    hills(g, T.far, 350, 80, .005, 4); hills(g, T.mid, 410, 46, .008, 1);
    if (P === 'desert') ground(g, T, gy, '#e6bd74', '#cf9f55');
    else if (P === 'village' || P === 'market') { for (const [x, s] of [[130, 250], [400, 210], [900, 220], [1150, 270]]) stamp(g, 'house', x, gy + 24, s); ground(g, T, gy + 8); if (P === 'market') for (const [x, c] of [[270, '#cf4a35'], [1020, '#2f6fa8']]) { g.fillStyle = '#7a4a30'; g.fillRect(x - 84, 330, 8, 150); g.fillRect(x + 76, 330, 8, 150); g.fillRect(x - 90, 420, 180, 58); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fbf3e0' : c; g.fillRect(x - 102 + i * 34, 306, 34, 40); } } }
    else if (P === 'battlefield') { ground(g, T, gy, shade(T.gnd, -.12)); for (let i = 0; i < 7; i++) { const x = 60 + i * 195, c = i % 2 ? '#b2332a' : '#2c4f86'; limb(g, '#5b3d29', 6, [[x, 462], [x, 270]]); g.fillStyle = c; g.beginPath(); g.moveTo(x, 274); g.quadraticCurveTo(x + 36, 262 + Math.sin(sec * 4 + i) * 9, x + 76, 280); g.lineTo(x + 66, 326); g.quadraticCurveTo(x + 34, 316 + Math.sin(sec * 4 + i) * 9, x, 326); g.fill(); } }
    else if (P === 'city') { for (let i = 0; i < 9; i++) { const h = 150 + i * 97 % 190; g.fillStyle = ['#8fa7b8', '#a9bbc6', '#7c95a9'][i % 3]; g.fillRect(i * 150 - 20, 460 - h, 128, h); g.fillStyle = bg.time === 'night' ? '#ffe08a' : '#dce9ef'; for (let y = 476 - h; y < 440; y += 34) for (let x = 0; x < 3; x++) g.fillRect(i * 150 - 4 + x * 36, y, 20, 18); } ground(g, T, gy + 14, '#9aa0a4', '#858b90'); }
    else { ground(g, T, gy); if (P === 'forest') for (const [x, s, y] of [[60, 380, 480], [260, 280, 462], [450, 220, 452], [830, 230, 452], [1030, 300, 466], [1230, 400, 486]]) stamp(g, 'tree', x, y, s); else { stamp(g, 'tree', 90, 470, 250); g.fillStyle = shade(T.mid, -.1); for (let i = 0; i < 46; i++) { const x = i * 211 % W, y = 480 + i * 67 % 220; g.fillRect(x, y - 13, 4, 13); g.fillRect(x + 6, y - 19, 4, 19); g.fillRect(x + 12, y - 11, 4, 11); } } }
  }
  if (T.tint) { g.fillStyle = T.tint; g.fillRect(0, 0, W, H); }
}
function weather(g, w, sec) {
  if (w === 'rain') { g.strokeStyle = 'rgba(210,228,245,.7)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 110; i++) { const x = (i * 137 - sec * 90 + 9000) % (W + 60), y = (i * 71 + sec * 900) % (H + 40) - 30; g.moveTo(x, y); g.lineTo(x - 5, y + 28); } g.stroke(); }
  if (w === 'snow') for (let i = 0; i < 80; i++) fillEl(g, 'rgba(255,255,255,.9)', (i * 149 + Math.sin(sec + i) * 30 + W) % W, (i * 83 + sec * (40 + i % 5 * 14)) % H, 3 + i % 4);
  if (w === 'wind') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; for (let i = 0; i < 7; i++) { const x = (i * 263 + sec * 520) % (W + 400) - 300, y = 110 + i * 79 % 380; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 110, y - 22, x + 220, y); g.stroke(); } }
}

/* ---------- 文字 ---------- */
function wrap(g, text, max) { const out = ['']; for (const ch of text) { const cur = out[out.length - 1]; if (cur && g.measureText(cur + ch).width > max && !'，。！？、；：」』'.includes(ch)) out.push(ch); else out[out.length - 1] = cur + ch; } return out; }
function subtitle(g, text) {
  if (!text) return;
  g.font = `700 50px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; // 用基線定位：middle 在 iPhone 上會偏低，字幕被外框切到
  let ls = wrap(g, text, 1130);
  if (ls.length === 2) { const k = Math.ceil([...text].length / 2); const c = [...text], cut = [...'，、；：'].map(m => c.indexOf(m, k - 6)).filter(i => i > 0 && i < k + 6).sort((a, b) => Math.abs(a - k) - Math.abs(b - k))[0]; const n = cut ? cut + 1 : k; const two = [c.slice(0, n).join(''), c.slice(n).join('')]; if (two.every(s => g.measureText(s).width < 1200)) ls = two; }
  ls.forEach((s, i) => { const y = 679 - (ls.length - 1 - i) * 62; g.strokeStyle = 'rgba(28,22,20,.92)'; g.lineWidth = 13; g.strokeText(s, W / 2, y); g.fillStyle = '#fff'; g.fillText(s, W / 2, y); });
}
function bubble(g, x, y, text, size, k = 1, max = 330) {
  g.save(); g.font = `700 ${size}px ${SANS}`; const ls = wrap(g, text, max), w = Math.max(...ls.map(s => g.measureText(s).width)) + 48, h = ls.length * size * 1.35 + 30;
  const cx = clamp(x, w / 2 + 16, W - w / 2 - 16), cy = Math.max(y - h - 24, 14);
  g.translate(x, y); g.scale(k, k); g.translate(-x, -y); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(cx - w / 2, cy, w, h, 24); g.stroke(); g.fill();
  const tx = clamp(x, cx - w / 2 + 40, cx + w / 2 - 40); g.beginPath(); g.moveTo(tx - 14, cy + h - 2); g.lineTo(x, cy + h + 24); g.lineTo(tx + 14, cy + h - 2); g.stroke(); g.beginPath(); g.moveTo(tx - 15, cy + h - 5); g.lineTo(x, cy + h + 22); g.lineTo(tx + 15, cy + h - 5); g.fill();
  g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; ls.forEach((s, i) => g.fillText(s, cx, cy + 17 + size * 1.35 * (i + .5))); g.restore();
}
function zhuyin(g, zy, x, y, s) { // 直排注音：x 是注音欄中心，y 是字的中線，s 是符號大小
  const tone = (zy.match(/[ˊˇˋ˙]/) || [''])[0], sy = [...zy.replace(/[ˊˇˋ˙]/g, '')], top = y - (sy.length - 1) * s * .52;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${s}px ${KAI}`;
  sy.forEach((c, i) => { if (c === 'ㄧ' || c === '一') { g.fillRect(x - s * .36, top + i * s * 1.04 - s * .05, s * .72, s * .1); } else g.fillText(c, x, top + i * s * 1.04); });
  if (tone === '˙') fillEl(g, g.fillStyle, x, top - s * .78, s * .1);
  else if (tone) { g.font = `700 ${s}px ${SANS}`; g.fillText(tone, x + s * .78, top + (sy.length - 1) * s * 1.04 - s * .1); }
}
const HOST = { color: '#1f5fa8', belt: '#d8432f', skin: '#f3c9a2', hat: 'none', beard: false, age: 'child', gender: 'm', outfit: 'robe' };
function at(g, x, y, s, fn) { g.save(); g.translate(x, y); g.scale(s, s); fn(); g.restore(); }
function rays(g, a, b, sec) { g.fillStyle = a; g.fillRect(0, 0, W, H); g.fillStyle = b; for (let i = 0; i < 12; i++) { const t = i * TAU / 12 + sec * .04; g.beginPath(); g.moveTo(640, 330); g.lineTo(640 + Math.cos(t) * 1100, 330 + Math.sin(t) * 1100); g.lineTo(640 + Math.cos(t + .26) * 1100, 330 + Math.sin(t + .26) * 1100); g.fill(); } }

function titleCard(g, m, p, sec) {
  rays(g, '#d8432f', '#cb3a28', sec);
  const cs = [...m.idiom], z = m.zhuyin, n = cs.length, cell = Math.min(270, 1160 / n), size = cell * .62;
  cs.forEach((c, i) => { const k = back((sec - .15 - i * .22) / .45); if (k <= 0) return; const x = 640 + (i - (n - 1) / 2) * cell;
    at(g, x, 270, k, () => { g.fillStyle = '#a92c1e'; g.beginPath(); g.roundRect(-cell * .46 + 7, -cell * .46 + 9, cell * .92, cell * .92, 18); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-cell * .46, -cell * .46, cell * .92, cell * .92, 18); g.fill(); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size}px ${KAI}`; g.fillText(c, z[i] ? -cell * .13 : 0, size * .03); if (z[i]) { g.fillStyle = '#1f5fa8'; zhuyin(g, z[i], cell * .26, 0, cell * .14); } }); });
  at(g, 1100, 600, 1.15 * back((sec - .8) / .5) || .001, () => { g.scale(-1, 1); person(g, HOST, 'point', 'happy', false, sec); });
}
function meaningCard(g, m, p, sec) {
  rays(g, '#f3b72e', '#f0ad18', sec); const k = back(sec / .5) || .001;
  at(g, 520, 300, k, () => { g.fillStyle = '#c98a0c'; g.beginPath(); g.roundRect(-440, -222, 900, 470, 30); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-450, -235, 900, 470, 30); g.fill();
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#d8432f'; g.font = `700 74px ${KAI}`; g.fillText(m.idiom, -400, -160, 800); g.fillStyle = INK; g.font = `700 48px ${KAI}`; const ls = wrap(g, m.meaning, 800).slice(0, 4); ls.forEach((s, i) => g.fillText(s, -400, -62 + i * 68));  });
  at(g, 1120, 606, 1.45, () => { g.scale(-1, 1); person(g, HOST, 'point', 'happy', false, sec); });
}
function exampleCard(g, m, p, sec) {
  backdrop(g, { place: 'classroom', time: 'day' }, sec);
  at(g, 210, 660, 1.5, () => person(g, { ...HOST, outfit: 'modern', color: '#d8432f' }, m.exampleMood === 'happy' ? 'raise' : 'point', m.exampleMood, false, sec));
  at(g, 1130, 650, 1.35, () => { g.scale(-1, 1); person(g, { ...HOST, outfit: 'modern', color: '#2f8a8a', gender: 'f' }, 'stand', p > .5 ? m.exampleMood : 'neutral', false, sec + 1); });
  g.globalAlpha = .96; g.fillStyle = '#eaf4ec'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 84px ${KAI}`; g.fillText(m.idiom, 640, 146, 900); bubble(g, 330, 398, m.example, 50, back(sec / .45) || .001, 860); g.globalAlpha = 1;
}
function endingCard(g, m, p, sec) {
  rays(g, '#1f5fa8', '#1b5699', sec);
  [['近義', m.synonyms, '#f3b72e', 250], ['反義', m.antonyms, '#ff9a86', 740]].forEach(([t, a, c, x], j) => { if (!a.length) return; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = c; g.font = `700 54px ${KAI}`; g.fillText(t, x, 120); a.slice(0, 3).forEach((s, i) => { const k = back((sec - .3 - i * .25 - j * .2) / .4); if (k <= 0) return; at(g, x + 150, 210 + i * 108, k, () => { g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-150, -44, 330, 88, 16); g.fill(); g.fillStyle = INK; g.font = `700 54px ${KAI}`; g.textAlign = 'center'; g.fillText(s, 15, 2, 310); }); }); });
  at(g, 120, 620, 1.1, () => person(g, HOST, 'raise', 'happy', false, sec));
}

/* ---------- 故事場景 ---------- */
function stateAt(a, p) { // 關鍵影格內插
  const ks = a.keys, s = { ...ks[0] }; let dir = 0, moving = false;
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i], n = ks[i + 1];
    if (p >= k.t) { Object.assign(s, k); if (i && k.x !== ks[i - 1].x) dir = Math.sign(k.x - ks[i - 1].x); }
    if (n && p >= k.t && p < n.t) { const u = (p - k.t) / (n.t - k.t), e = smooth(u); for (const f of ['x', 'y', 'scale', 'rot', 'alpha']) s[f] = k[f] + (n[f] - k[f]) * e; if (Math.abs(n.x - k.x) > 2) { moving = true; dir = Math.sign(n.x - k.x); } break; }
  }
  return { ...s, moving, dir };
}
function storyScene(g, m, sc, p, sec, i) {
  const z = 1.03 + .06 * (i % 2 ? 1 - p : p);
  g.save(); g.translate(640, 400); g.scale(z, z); g.translate(-640, -400); backdrop(g, sc.bg, sec);
  const list = sc.actors.map((a, n) => ({ a, n, s: stateAt(a, p) })).sort((u, v) => u.a.z - v.a.z || u.s.y - v.s.y || u.n - v.n), says = [];
  for (const { a, n, s } of list) {
    const c = m.cast[a.who]; if (s.alpha <= .01) continue;
    let x = s.x / 100 * W, y = s.y / 100 * H, rot = s.rot; const isP = c.type === 'person', animal = c.animal;
    const hh = isP ? 265 * s.scale : c.size / 100 * H * s.scale;
    const flip = s.flip ?? a.flip ?? (animal || isP ? s.dir < 0 : false);
    if (!a.air) { g.globalAlpha = .2 * s.alpha; fillEl(g, '#1c1410', x, y + 2, isP ? 62 * s.scale : hh * .42, isP ? 12 * s.scale : hh * .07); }
    g.globalAlpha = s.alpha;
    if (a.fx === 'shake') x += Math.sin(sec * 38) * 4; if (a.fx === 'float') y += Math.sin(sec * 2 + n) * 10; if (a.fx === 'hop' || (animal && s.moving && !a.air && a.fx !== 'slide')) y -= Math.abs(Math.sin(sec * 9)) * 22; if (a.fx === 'spin') rot += sec * 200; if (a.fx === 'sway') rot += Math.sin(sec * 2.4 + n) * 5;
    g.save(); g.translate(x, y); if (rot) { g.translate(0, -hh / 2); g.rotate(rot * Math.PI / 180); g.translate(0, hh / 2); }
    if (isP) { const f = 1.3 * s.scale; g.scale(flip ? -f : f, f); person(g, c, s.pose, s.mood, s.moving && !['sit', 'lie', 'kneel'].includes(s.pose), sec + n * .7); }
    else { const f = hh / 100; g.scale(flip ? -f : f, f); g.translate(-50, -100); drawShapes(g, c.shapes); }
    g.restore(); g.globalAlpha = 1;
    if (a.say && p >= a.say.from && p <= a.say.to) says.push([x, y - hh * (isP ? (c.age === 'child' ? .76 : s.pose === 'sit' || s.pose === 'kneel' ? .82 : 1) : 1) + (isP ? 4 : 6), a.say.text, (p - a.say.from) * 14]);
  }
  weather(g, sc.bg.weather, sec); g.restore();
  for (const [x, y, t, k] of says) bubble(g, x, y, t, 40, back(k) || .001);
}

/* ---------- 圖卡版場景：左邊圖示卡、右邊重點大字 ---------- */
const CARD_BG = [['#1f7a78', '#1b6f6d'], ['#d8432f', '#cb3a28'], ['#1f5fa8', '#1b5699'], ['#e08a1e', '#d47f14'], ['#7a3f78', '#6e376c']];
function cardScene(g, m, sc, p, sec, i) {
  const [a, b] = CARD_BG[(i - 1) % CARD_BG.length], cd = sc.cardInfo; rays(g, a, b, sec);
  const n = cd.icons.length, w = n > 1 ? 270 : 400, words = wrapKey(cd.text);
  cd.icons.forEach((it, j) => {
    const k = back((sec - .15 - j * .35) / .5), c = m.cast[it.who]; if (k <= 0) return;
    const x = 340 + (j - (n - 1) / 2) * (w + 26), h = 400;
    at(g, x, 310, k, () => {
      g.rotate((j % 2 ? 1.5 : -1.5) * Math.PI / 180); g.fillStyle = shade(a, -.3); g.beginPath(); g.roundRect(-w / 2 + 9, -h / 2 + 12, w, h, 26); g.fill();
      g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 26); g.fill();
      g.save(); g.translate(0, h / 2 - 62 + Math.sin(sec * 2 + j) * 4);
      if (c.type === 'person') { const f = n > 1 ? 1.25 : 1.45; g.scale(f, f); person(g, c, it.pose, it.mood, false, sec); } else { const f = Math.min(w * .8, 290) / 100; g.scale(it.flip ? -f : f, f); g.translate(-50, -100); drawShapes(g, c.shapes); }
      g.restore();
    });
  });
  words.forEach((t, j) => { const u = seg(sec, .5 + j * .3, 1 + j * .3); g.globalAlpha = u; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fffaf0'; g.font = `700 112px ${KAI}`; g.fillText(t, 690 + (1 - u) * 60, 310 + (j - (words.length - 1) / 2) * 138, 560); });
  g.globalAlpha = 1;
}
const wrapKey = t => t.split('|').slice(0, 3);

function draw(g, m, i, p, sec, sub) {
  const sc = m.scenes[i]; g.save(); g.globalAlpha = 1;
  ({ title: titleCard, meaning: meaningCard, example: exampleCard, ending: endingCard }[sc.card] || ((g, m, p, sec) => (m.style === 'card' && sc.cardInfo ? cardScene : storyScene)(g, m, sc, p, sec, i)))(g, m, p, sec);
  if (i && sec < .5) { const u = seg(sec, 0, .5); g.fillStyle = ['#d8432f', '#f3b72e', '#1f5fa8'][i % 3]; g.beginPath(); g.moveTo(W * u * 1.2, 0); g.lineTo(W + 10, 0); g.lineTo(W + 10, H); g.lineTo(W * u * 1.2 - 160, H); g.fill(); }
  if (sc.card !== 'example') subtitle(g, sub);
  g.restore();
}
const lineSeconds = t => [...t].length * .235 + .55;

/* ---------- 檢查並補齊劇本：AI 寫錯的欄位在這裡修掉，畫面不會壞 ---------- */
const num = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d;
const str = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const col = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + [...v.slice(1)].map(c => c + c).join('') : d;
const one = (v, list, d) => list.includes(v) ? v : d;
const strs = (v, n, len) => (Array.isArray(v) ? v : [v]).map(s => str(s, len)).filter(Boolean).slice(0, n);
// 近義、反義詞：超過 6 個字就整個不放，絕不切掉一半
const words = v => (Array.isArray(v) ? v : [v]).map(s => typeof s === 'string' ? s.trim() : '').filter(s => s && [...s].length <= 6).slice(0, 3);
const MOODS = ['neutral', 'happy', 'sad', 'angry', 'surprised', 'sleep'], POSES = ['stand', 'point', 'raise', 'hold', 'think', 'cover', 'bow', 'sit', 'kneel', 'lie'];
const PLACES = ['field', 'forest', 'mountain', 'river', 'sea', 'palace', 'room', 'classroom', 'village', 'market', 'battlefield', 'desert', 'snow', 'city', 'well'];
const HATS = ['none', 'straw', 'official', 'crown', 'helmet', 'scarf'];
function cleanShape(s) {
  if (!Array.isArray(s)) return null; const k = s[0], n = i => num(s[i], 0, -50, 150);
  if (k === 'c') return ['c', n(1), n(2), num(s[3], 5, .1, 100), col(s[4], '#888888')];
  if (k === 'e') return ['e', n(1), n(2), num(s[3], 5, .1, 100), num(s[4], 5, .1, 100), col(s[5], '#888888')];
  if (k === 'r') return ['r', n(1), n(2), num(s[3], 5, .1, 150), num(s[4], 5, .1, 150), num(s[5], 0, 0, 50), col(s[6], '#888888')];
  const d = str(s[1], 700); if (!/^[Mm][\d\s.,eE+\-MmLlHhVvCcSsQqTtAaZz]+$/.test(d)) return null;
  if (k === 'p') return ['p', d, col(s[2], '#888888')];
  if (k === 'l') return ['l', d, col(s[2], INK), num(s[3], 3, .5, 30)];
  return null;
}
function normalize(r) {
  if (!r || typeof r !== 'object') throw new Error('empty');
  const idiom = str(r.idiom, 12); if (!idiom) throw new Error('idiom');
  const cast = {};
  for (const [k, c] of Object.entries(r.cast || {}).slice(0, 24)) {
    if (!c || typeof c !== 'object') continue;
    if (c.type === 'person') cast[k] = { type: 'person', color: col(c.color, '#5b7f95'), belt: col(c.belt, '#b8433a'), skin: '#f0c49c', hat: one(c.hat, HATS, 'none'), beard: !!c.beard, age: one(c.age, ['child', 'adult', 'old'], 'adult'), gender: one(c.gender, ['m', 'f'], 'm'), outfit: one(c.outfit, ['robe', 'modern', 'armor'], 'robe') };
    else { const lib = Object.hasOwn(LIB, c.lib) ? c.lib : null, shapes = lib ? LIB[lib] : (Array.isArray(c.shapes) ? c.shapes : []).slice(0, 40).map(cleanShape).filter(Boolean); if (shapes.length) cast[k] = { type: 'prop', lib, shapes, size: num(c.size, 25, 3, 90), animal: lib ? ANIMALS.has(lib) : !!c.animal }; }
  }
  const story = (Array.isArray(r.scenes) ? r.scenes : []).slice(0, 8).map(s => {
    const lines = strs(s?.lines, 4, 60); if (!lines.length) return null; const b = s.bg || {};
    const actors = (Array.isArray(s.actors) ? s.actors : []).slice(0, 16).filter(a => a && Object.hasOwn(cast, a.who)).map(a => {
      let prev = { x: 50, y: 82, scale: 1, rot: 0, alpha: 1, mood: 'neutral', pose: 'stand', flip: undefined };
      const raw = (Array.isArray(a.keys) && a.keys.length ? a.keys : [a]).slice(0, 8).map(k => ({ ...k, t: num(k?.t, 0, 0, 1) })).sort((u, v) => u.t - v.t);
      const keys = raw.map(k => prev = { t: k.t, x: num(k.x, prev.x, -30, 130), y: num(k.y, prev.y, -30, 110), scale: num(k.scale, prev.scale, .05, 4), rot: num(k.rot, prev.rot, -720, 720), alpha: num(k.alpha, prev.alpha, 0, 1), mood: one(k.mood, MOODS, prev.mood), pose: one(k.pose, POSES, prev.pose), flip: typeof k.flip === 'boolean' ? k.flip : prev.flip });
      const say = a.say && str(a.say.text, 24) ? { text: str(a.say.text, 24), from: num(a.say.from, .1, 0, 1), to: num(a.say.to, 1, 0, 1) } : null;
      return { who: a.who, keys, say, fx: one(a.fx, ['shake', 'float', 'hop', 'spin', 'sway', 'slide'], ''), air: !!a.air, z: num(a.z, 0, -5, 5), flip: typeof a.flip === 'boolean' ? a.flip : undefined };
    });
    const cardInfo = s.card && str(s.card.text, 20) ? { text: str(s.card.text, 20), icons: (Array.isArray(s.card.icons) ? s.card.icons : []).filter(i => i && Object.hasOwn(cast, i.who)).slice(0, 2).map(i => ({ who: i.who, pose: one(i.pose, POSES, 'stand'), mood: one(i.mood, MOODS, 'neutral'), flip: !!i.flip })) } : null;
    return { lines, cardInfo, bg: { place: one(b.place, PLACES, 'field'), time: one(b.time, Object.keys(TIME), 'day'), weather: one(b.weather, ['rain', 'snow', 'wind'], '') }, actors };
  }).filter(Boolean);
  if (story.length < 2) throw new Error('scenes');
  const meaning = str(r.meaning, 80), example = str(r.example, 80);
  const card = (c, l, d) => ({ card: c, lines: strs(l, 3, 70).length ? strs(l, 3, 70) : d });
  return { idiom, zhuyin: strs(r.zhuyin, 12, 6), meaning, source: str(r.source, 40), synonyms: words(r.synonyms), antonyms: words(r.antonyms), example, exampleMood: one(r.exampleMood, MOODS, 'happy'), cast,
    scenes: [card('title', r.intro, [idiom]), ...story, card('meaning', r.meaningLines, [meaning || idiom]), ...(example ? [card('example', [example])] : []), card('ending', r.endingLines, [`這就是「${idiom}」。`])] };
}
