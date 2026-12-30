'use strict'; // 網站的裝飾：用影片引擎（engine.js）的小人物和動物畫開頭的風景、面板上的小夥伴。只負責裝飾，拿掉也不影響功能
{
  const PEOPLE = {
    boy: { ...HOST }, girl: { ...HOST, color: '#d8432f', belt: '#f3b72e', gender: 'f' },
    farmer: { ...HOST, color: '#3f7f86', belt: '#d8432f', age: 'adult', hat: 'straw' }, grandpa: { ...HOST, color: '#7a3f78', belt: '#e5b43c', age: 'old', beard: true },
  };
  const still = matchMedia('(prefers-reduced-motion:reduce)');

  /* ---------- 小夥伴：who 是動物名，或「boy raise happy」這樣的人物、姿勢、表情 ---------- */
  const pal = (who, flip, c = document.createElement('canvas')) => {
    const [n, pose = 'stand', mood = 'happy'] = who.split(' '), g = c.getContext('2d'), P = PEOPLE[n];
    c.width = 260; c.height = 260; c.classList.add('pal'); c.setAttribute('aria-hidden', 'true'); if (flip) { g.translate(260, 0); g.scale(-1, 1); }
    if (P) { const f = P.age === 'child' ? 1.42 : 1.08; g.translate(124, 256); g.scale(f, f); person(g, P, pose, mood, false, 1); }
    else { g.translate(5, 5); g.scale(2.5, 2.5); drawShapes(g, LIB[n]); }
    return c;
  };
  window.PAL = pal;
  window.PALS = ['rabbit', 'tiger', 'frog', 'horse', 'turtle', 'bird', 'fish', 'snake'];
  for (const c of document.querySelectorAll('canvas[data-pal]')) pal(c.dataset.pal, 'flip' in c.dataset, c);

  /* ---------- 目錄開頭的風景：白天、夜晚跟著深淺色，點到誰誰就跳 ---------- */
  const cv = document.getElementById('hero'), g = cv.getContext('2d'), list = document.getElementById('list');
  // [誰, 位置 0-1, 大小（相對於站立區高度）, 朝左, 畫面多寬才出現, 往下移]
  const CAST = [['tree', .045, 1.55, 0, 760, -.12], ['grandpa raise', .15, .88, 0, 900, 0], ['tiger', .27, .6, 0, 620, .1], ['boy raise', .4, .98, 0, 0, .06], ['stump', .515, .42, 0, 480, .02], ['girl raise', .63, .98, 1, 0, .06], ['turtle', .755, .38, 1, 620, .14], ['farmer point', .86, 1.02, 1, 760, 0], ['frog', .13, .36, 0, -620, .14], ['turtle', .87, .36, 1, -620, .14], ['pine', .965, 1.3, 0, 760, -.1]];
  const jumps = {}; let w = 0, h = 0, spots = [], raf = 0, last = 0;
  const dark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; };
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = r.width; h = r.height; if (!w) return; cv.width = w * d; cv.height = h * d; g.setTransform(d, 0, 0, d, 0, 0); scene(performance.now() / 1000); };
  const hill = (c, y, a, k, o) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y - a * Math.sin(x * k + o) - a * .4 * Math.sin(x * k * 2.1 + o)); g.lineTo(w, h); g.fill(); };
  const scene = t => {
    if (!w) return; const n = dark(), band = Math.min(150, h * .42), base = h - band * .2, sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, n ? '#1a2452' : '#7fcdec'); sky.addColorStop(1, n ? '#4d5c93' : '#e4f6ee'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sx = w - Math.min(90, w * .13), sy = Math.min(64, h * .2);
    if (n) { g.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { g.globalAlpha = .35 + .5 * Math.abs(Math.sin(t * .8 + i)); g.fillRect(i * 197 % w, i * 53 % (h * .55), 2, 2); } g.globalAlpha = 1; fillEl(g, '#fdf3cf', sx, sy, 28); fillEl(g, '#222d5e', sx - 11, sy - 7, 25); }
    else { fillEl(g, 'rgba(255,243,184,.45)', sx, sy, 44 + Math.sin(t) * 2); fillEl(g, '#fff0a3', sx, sy, 32); }
    for (const [x, y, s, v] of [[.08, .16, .8, 5], [.42, .1, .55, 3.5], [.72, .3, .7, 6]]) cloud(g, (x * w + t * v) % (w + 160) - 60, y * h + 16, s, n ? 'rgba(160,175,220,.28)' : 'rgba(255,255,255,.85)');
    hill(n ? '#36457a' : '#a5d8c0', base - band * .72, band * .2, .007, 1); hill(n ? '#2f4a5e' : '#7cc089', base - band * .45, band * .14, .011, 3); hill(getComputedStyle(document.body).backgroundColor, base - band * .1, band * .06, .008, 0);
    spots = [];
    CAST.forEach(([who, x, s, flip, min, dy], i) => { if (min < 0 ? w >= -min : w < min) return; stand(who, x * w, base + band * dy, band * s, flip, t, i); });
    const rx = (t * 46) % (w + 160) - 80; if (!still.matches) stand('rabbit', rx, base + band * .16, band * .4, 0, t, 'r', Math.abs(Math.sin(t * 6)) * band * .13); else stand('rabbit', w * .51, base + band * .16, band * .4, 0, t, 'r');
    const bx = (t * 30 + w * .3) % (w + 200) - 100; if (w >= 620) stand('bird', bx, h * .53 + Math.sin(t * 2) * 8, band * .26, 0, t, 'b', 0, true);
  };
  const stand = (who, x, y, s, flip, t, id, up = 0, air = false) => {
    const [n, pose] = who.split(' '), P = PEOPLE[n], j = (t - (jumps[id] ?? -9)) / .6; if (j < 1) up += Math.sin(j * Math.PI) * s * .35;
    if (!air) { g.globalAlpha = .16; fillEl(g, '#1c1410', x, y, s * (P ? .24 : .4), s * .045); g.globalAlpha = 1; }
    g.save(); g.translate(x, y - up); if (P) { const f = s / 210 * (P.age === 'child' ? 1.12 : 1); g.scale(flip ? -f : f, f); person(g, P, j < 1 ? 'raise' : pose, 'happy', false, t + x); }
    else { g.scale(flip ? -s / 100 : s / 100, s / 100); g.translate(-50, -100); drawShapes(g, LIB[n]); } g.restore(); spots.push([id, x, y - s / 2, s]);
  };
  const tick = ms => { raf = 0; if (list.hidden || document.hidden || still.matches || scrollY > h) return; if (ms - last > 30) { last = ms; scene(ms / 1000); } raf = requestAnimationFrame(tick); };
  const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };
  cv.onclick = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = spots.filter(([, a, b, s]) => Math.abs(a - x) < s * .5 && Math.abs(b - y) < s * .6).pop(); if (hit) { jumps[hit[0]] = performance.now() / 1000; wake(); } };
  const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(cv);
  const mo = new MutationObserver(() => { size(); wake(); }); mo.observe(list, { attributes: true, attributeFilter: ['hidden'] }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', size); addEventListener('scroll', wake, { passive: true }); document.addEventListener('visibilitychange', wake);
}
