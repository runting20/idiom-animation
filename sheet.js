'use strict'; // 讓下面的函式只留在大括號裡，不會蓋掉 engine.js 的同名函式（例如 zhuyin）
{ // 學習單：選成語、選題型和題數，排成 A4 直書，輸出 PDF 或圖片。頁面沒有「看教師用」按鈕（#tea）時只出學生用
  const $ = id => document.getElementById(id), RED = '#d0021b';
  const TYPES = [ // [代號, 名稱, 說明, 標題]
    ['code', '選代號填句子', '從 A、B、C… 選，填代號', '選出適當的成語，把代號填進（　）裡。'],
    ['pic', '看圖填成語', '一句配一張圖，寫出成語', '看圖讀句子，從框裡選成語寫進（　）裡。'],
    ['zy', '看注音寫國字', '看注音，寫出整個成語', '看注音，寫出成語。'],
    ['mean', '看意思填成語', '看解釋，寫出成語', '看意思，從框裡選成語寫進（　）裡。'],
    ['link', '成語連意思', '連連看，把成語和意思連起來', '把成語和正確的意思連起來。']];
  const MIN = { link: 3 }, least = t => MIN[t] || 1; // 連連看至少 3 題才有得連
  const want = { code: 5, pic: 3, zy: 0, mean: 0, link: 0 }, picked = new Set(), asZy = new Set(); // asZy：「部分注音」時，老師點選要改成注音的成語
  let ask = null; // 「看注音寫國字」：老師點選過之後是要考的成語（Set），還沒點選是 null（隨機抽）
  let label = 'han', seed = 1, answers = false, job = 0, urls = [], ALL = {}, LESSONS = []; const opened = new Set();

  /* ---------- 排版：單位是 mm，整頁是一張 SVG，字都用外框畫，不必等字型 ---------- */
  const glyph = (c, x, y, s, color) => { const k = s / 1000, d = GLYPH[c]; return d ? `<path fill="${color || '#000'}" transform="translate(${x - s / 2} ${y + s * .88}) scale(${k} ${-k})" d="${d}"/>` : ''; };
  const down = (t, x, y, s, step = s, color) => [...t].map((c, i) => c === '　' ? '' : glyph(c, x, y + i * step, s, color)).join('');
  function number(t, x, y, s) { const k = s / 1000, w = [...t].reduce((a, c) => a + GLYPH[c][1], 0) * k; let at = x - w / 2; return [...t].map(c => { const p = `<path transform="translate(${at} ${y}) scale(${k} ${-k})" d="${GLYPH[c][0]}"/>`; at += GLYPH[c][1] * k; return p; }).join(''); }
  const box = (x, y, w, h, r) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="#000" stroke-width=".4"/>`;
  const letter = (t, x, y, s) => number(t, x, y, s);
  const L = 11, TOP = 11, BH = 134, BAND2 = 151, S = 5.8;        // 一張 A4 分上下兩欄，每欄高 134
  const wide = (o, k = 22) => `<g stroke="#000" stroke-width="${k}">${o}</g>`;

  /* 文字折行：〔…〕是不能拆開的填空，標點不放在一行的開頭 */
  function flow(parts, first, rest) { // parts：字或 {gap, ink}；回傳每一行的內容
    const lines = [[]]; let room = first; const size = p => typeof p === 'string' ? S : p.gap + S * 2;
    parts.forEach((p, i) => {
      const stop = q => typeof q === 'string' && '，。、；：！？」'.includes(q), h = size(p), tail = stop(parts[i + 1]) && !stop(p) ? S : 0;
      if (!stop(p) && h + tail > room + .01 && lines.at(-1).length) { lines.push([]); room = rest; } lines.at(-1).push(p); room -= h;
    }); return lines;
  }
  const cell = (p, x, y) => typeof p === 'string' ? glyph(p, x, y, S) : glyph('（', x, y, S) + p.ink(x, y + S) + glyph('）', x, y + S + p.gap, S);
  const text = (lines, x, y, pitch) => lines.map((l, i) => { let at = y; return l.map(p => { const o = cell(p, x - i * pitch, at); at += typeof p === 'string' ? S : p.gap + S * 2; return o; }).join(''); }).join('');
  function sentence(n, parts, pitch, gap = 3) { const l = flow(parts, BH - 9, BH - 9), w = l.length * pitch; return { w: w + gap, draw: (x, y) => number(n + '.', x - pitch / 2, y + 5.2, 5.8) + text(l, x - pitch / 2, y + 9, pitch) }; }
  const fill = (name, key) => ({ gap: 34, ink: (x, y) => key ? down(name, x, y + 2, 5.8, 8, RED) : '' });

  /* 直式注音：符號由上往下，聲調在最後一個符號的右上，輕聲在最上面 */
  function zhuyin(z, x, y, s) {
    const tone = z.match(/[ˊˇˋ˙]/)?.[0], ph = [...z.replace(/[ˊˇˋ˙]/g, '')]; let o = tone === '˙' ? glyph('˙', x, y - s * .75, s) : '';
    ph.forEach((c, i) => { o += glyph(c, x, y + i * s * 1.02, s); }); if (tone && tone !== '˙') o += glyph(tone, x + s * .85, y + (ph.length - 1) * s * 1.02 - s * .3, s * .95); return o;
  }
  const zlen = z => z.replace(/[ˊˇˋ˙]/g, '').length;

  /* 成語框：code 有代號、上下兩排，可以給注音；其他題型只列國字 */
  function codeBox(list) {
    const rows = list.length > 3 ? 2 : 1, cols = Math.ceil(list.length / rows), pw = 10.5, w = cols * pw + 3;
    return { w: w + 4, draw: (x, y) => box(x - w, y, w, rows === 2 ? BH : 66, 2) + list.map((n, i) => {
      const cx = x - 1.5 - pw / 2 - i % cols * pw, cy = y + 3 + Math.floor(i / cols) * 66, zy = label === 'zy' || label === 'mix' && asZy.has(n);
      let o = wide(letter(String.fromCharCode(65 + i), cx, cy + 5, 6), 30), at = cy + 9.5;
      if (!zy) return o + down(n, cx, at, 6.2, 7.4); ALL[n].z.forEach(z => { o += zhuyin(z, cx - .8, at, 3.7); at += zlen(z) * 3.78 + 2.2; }); return o;
    }).join('') };
  }
  function nameBox(list) { const cols = Math.ceil(list.length / 5), pw = 9.5, w = cols * pw + 1.5, rows = Math.ceil(list.length / cols); return { w: w + 4, draw: (x, y) => box(x - w, y, w, BH, 2) + list.map((n, i) => down(n, x - .75 - pw / 2 - Math.floor(i / rows) * pw, y + BH / rows * (i % rows + .5) - 12.6, 5.8, 6.4)).join('') }; }

  function picture(n, name, key) {
    const d = ALL[name], pitch = d.q.length > 3 ? 11.2 : 13.6, T = 6.1;
    return { w: 46.5, draw: (x, y) => {
      let o = `<svg x="${x - 45.5}" y="${y}" width="45" height="40.6" viewBox="-1 0 246 222">${d.art}</svg>` + number(n + '.', x - 6.5, y + 49, 6);
      d.q.forEach((line, i) => { const cx = x - 6.5 - i * pitch; let at = y + 52.5; for (const c of line) if (c === '〇') { o += glyph('（', cx, at, T) + (key ? down(name, cx, at + T + 2.2, T, 8.2, RED) : '') + glyph('）', cx, at + T + 35, T); at += T * 2 + 35; } else { o += glyph(c, cx, at, T); at += T; } });
      return o;
    } };
  }
  function squares(items, key) { // 一直欄放兩題，格子右邊是注音
    const c = 13.5; return { w: 24, draw: (x, y) => items.map(([n, name], k) => { const top = y + k * 68, gx = x - 9.5 - c; return number(n + '.', gx + c / 2, top + 5.2, 5.8) + ALL[name].z.map((z, i) => { const cy = top + 8 + i * c, h = (zlen(z) - 1) * 3.7 + 3.7; return `<rect x="${gx}" y="${cy}" width="${c}" height="${c}" fill="none" stroke="#000" stroke-width=".35"/><path d="M${gx + c / 2} ${cy}v${c}M${gx} ${cy + c / 2}h${c}" stroke="#bbb" stroke-width=".2" stroke-dasharray="1 1"/>` + zhuyin(z, gx + c + 2.7, cy + (c - h) / 2, 3.6) + (key ? glyph(name[i], gx + c / 2, cy + c / 2 - 4.6, 9.2, RED) : ''); }).join(''); }).join('') };
  }

  function matching({ top, bottom }, key) { // 上排成語、下排意思，中間留空間連線；意思的順序打散
    const T = 5.3, pitch = 6.9, fit = (t, k) => flow([...t], k * S, k * S), texts = bottom.map(n => { let k = 12; const l = fit(ALL[n].m, k); while (k > 5 && fit(ALL[n].m, k - 1).length === l.length) k--; return fit(ALL[n].m, k); }), w = Math.max(14, Math.max(...texts.map(l => l.length)) * pitch + 4), X = i => -w * (i + .5), dot = (x, y) => `<circle cx="${x}" cy="${y}" r=".9"/>`;
    return { w: w * top.length + 3, draw: (x, y) => top.map((n, i) => down(n, x + X(i), y, 6.2, 7) + dot(x + X(i), y + 32) + dot(x + X(i), y + 59)
      + texts[i].map((l, j) => l.map((c, k) => glyph(c, x + X(i) + (texts[i].length - 1) * pitch / 2 - j * pitch, y + 63 + k * T, T)).join('')).join('')
      + (key ? `<path d="M${x + X(i)} ${y + 32}L${x + X(bottom.indexOf(n))} ${y + 59}" stroke="${RED}" stroke-width=".6"/>` : '')).join('') };
  }

  /* ---------- 出題：同一份題目由 seed 決定，學生用和教師用才會一樣 ---------- */
  function shuffler(k) { let v = k * 7919 + 13; const rnd = () => (v = (v * 16807 + 11) % 2147483647) / 2147483647; for (let i = 0; i < 5; i++) rnd(); return l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }; }
  const names = () => Object.keys(ALL).filter(n => picked.has(n)), able = t => names().filter(n => t !== 'pic' || ALL[n].art);
  const limit = t => Math.min(20, able(t).length), count = (t, c = want) => { const n = Math.min(c[t], limit(t)); return n < least(t) ? 0 : n; };
  function plan(c = want) { // 每種題型先挑還沒用過的成語
    const mix = shuffler(seed), order = mix(names()), used = {}, out = [];
    for (const [t, , , title] of TYPES) {
      const n = count(t, c); if (!n) continue; const can = new Set(able(t));
      const list = t === 'zy' && ask ? order.filter(x => ask.has(x)).slice(0, n) : order.filter(x => can.has(x)).map((x, i) => [x, used[x] || 0, i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, n).map(a => a[0]); list.forEach(x => { used[x] = (used[x] || 0) + 1; });
      if (t === 'link') { // 一組最多 6 題，平均分組；盡量不讓意思正好在成語正下方
        const k = Math.ceil(n / 6), sets = Array.from({ length: k }, (_, i) => list.slice(Math.round(i * n / k), Math.round((i + 1) * n / k))).map(top => { let b = mix(top); for (let j = 0; j < 40 && b.some((x, i) => x === top[i]); j++) b = mix(top); return { top, bottom: b.some((x, i) => x === top[i]) ? [...top.slice(1), top[0]] : b }; });
        out.push({ t, title, list, sets }); continue;
      }
      const extra = order.filter(x => !list.includes(x)).slice(0, Math.max(0, 4 - n)); out.push({ t, title, list, bank: mix([...list, ...extra]) }); // 題數少時多放幾個選項，框裡至少 4 個
    } return out;
  }
  function blocks(sec, i, key) {
    const { t, title, list, bank, sets } = sec, out = [{ w: 10, keep: true, draw: (x, y) => wide(down('一二三四五'[i] + '、' + title, x - 4.3, y, S)) }];
    const parts = (n, blank) => ALL[n].q.join('').split('').map(c => c === '〇' ? blank : c);
    if (t === 'code') { out.push({ ...codeBox(bank), keep: true }); list.forEach((n, k) => out.push(sentence(k + 1, parts(n, { gap: 11, ink: (x, y) => key ? letter(String.fromCharCode(65 + bank.indexOf(n)), x, y + 8, 6.5).replaceAll('<path', `<path fill="${RED}"`) : '' }), 8.4))); }
    if (t === 'pic') { out.push({ ...nameBox(bank), keep: true }); list.forEach((n, k) => out.push(picture(k + 1, n, key))); }
    if (t === 'mean') { out.push({ ...nameBox(bank), keep: true }); list.forEach((n, k) => out.push(sentence(k + 1, [fill(n, key), ...ALL[n].m], 9.4))); }
    if (t === 'link') sets.forEach(x => out.push(matching(x, key)));
    if (t === 'zy') for (let k = 0; k < list.length; k += 2) out.push(squares(list.slice(k, k + 2).map((n, j) => [k + j + 1, n]), key));
    return out;
  }
  function build(key, c = want) { // 由右到左、先上欄再下欄，放不下就換下一張
    const sheets = [{ o: '', two: false }]; let band = 0, x = 182; const edge = () => sheets.length === 1 ? 182 : 199;
    const next = () => { if (band) { sheets.push({ o: '', two: false }); band = 0; } else { band = 1; sheets.at(-1).two = true; } x = edge(); };
    plan(c).forEach((sec, i) => {
      if (x < edge()) x -= 3; const bs = blocks(sec, i, key);
      bs.forEach((b, k) => { let need = b.w; for (let j = k; bs[j]?.keep; j++) need += bs[j + 1]?.w || 0; if (x - need < L - 4 && x < edge()) next(); sheets.at(-1).o += b.draw(x, band ? BAND2 : TOP); x -= b.w; });
    });
    return { free: (band ? 0 : 171) + x - L, svgs: sheets.map((s, i) => frame(s, i, key)) };
  }
  function frame({ o, two }, i, key) {
    let h = '<rect width="210" height="297" fill="#fff"/>';
    if (!i) h += box(186, 11, 13, 45, 3) + down('成語學習單', 192.5, 15.5, 7.2) + down('年', 192.5, 128, 5.6) + down('班', 192.5, 152, 5.6) + down('號', 192.5, 176, 5.6) + down('姓名：', 192.5, 190, 5.6) + '<path d="M192.5 209V285M192.5 112V126M192.5 136V150M192.5 160V174" stroke="#000" stroke-width=".3"/>';
    if (two) h += `<path d="M${L} 148H${i ? 199 : 182}" stroke="#000" stroke-width=".2"/>`;
    if (key) h += [...'教師用附答案'].map((c, j) => glyph(c, 14 + j * 4.4 + (j > 2 ? 1.5 : 0), 3.6, 4.2, RED)).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">${h}${o}</svg>`;
  }

  /* ---------- 輸出 ---------- */
  async function raster(svg, dpi) {
    const w = Math.round(210 / 25.4 * dpi), h = Math.round(297 / 25.4 * dpi), img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('width="210mm" height="297mm"', `width="${w}" height="${h}"`)); await img.decode();
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); return c;
  }
  const blob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('toBlob')), type, q));
  async function pdf(svgs) { // 每頁一張 300 dpi 的圖
    const enc = new TextEncoder(), parts = [], at = []; let size = 0;
    const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }, obj = (n, f) => { at[n] = size; put(`${n} 0 obj\n`); f(); put('\nendobj\n'); };
    put('%PDF-1.4\n'); obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put(`<</Type/Pages/Count ${svgs.length}/Kids[${svgs.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
    for (let i = 0; i < svgs.length; i++) {
      const c = await raster(svgs[i], 300), jpg = new Uint8Array(await (await blob(c, 'image/jpeg', .9)).arrayBuffer()), n = 3 + i * 3, draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
      obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`));
      obj(n + 1, () => { put(`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>stream\n`); put(jpg); put('\nendstream'); });
      obj(n + 2, () => put(`<</Length ${draw.length}>>stream\n${draw}\nendstream`)); c.width = 0;
    }
    const x = size; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  }

  /* ---------- 畫面 ---------- */
  const TEA = $('tea'), make = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  const say = t => { $('smsg').textContent = t; };
  function zyPick() { // 列出這份學習單選項框裡的成語（順序同 A、B、C…），點一下改成注音，再點一下改回國字
    const box = $('zypick'), on = label === 'mix' && count('code'), bank = on ? plan().find(s => s.t === 'code').bank : []; box.hidden = $('zytip').hidden = !on; if (!on) return;
    if (box.dataset.list !== bank.join()) { box.dataset.list = bank.join(); box.replaceChildren(...bank.map(n => make('button', n, { value: n, onclick: () => { asZy.has(n) ? asZy.delete(n) : asZy.add(n); refresh(); } }))); }
    for (const b of box.children) b.setAttribute('aria-pressed', asZy.has(b.value)); const k = bank.filter(n => asZy.has(n)).length;
    $('zytip').textContent = k ? `有 ${k} 個會印成注音，再點一次就改回國字。` : '點選要印成注音的成語，沒點的印國字。';
  }
  const asked = () => plan().find(s => s.t === 'zy')?.list || [];
  function askPick() { // 「看注音寫國字」列出選到的成語，亮起來的就是這次要考的；點過就照老師選的，不再隨機抽
    const now = new Set(asked()), all = LESSONS.flatMap(([, l]) => l).filter(n => picked.has(n)), on = all.length && (now.size || ask), box = $('askpick'); box.hidden = $('askrow').hidden = !on; if (!on) return;
    if (box.dataset.list !== all.join()) { box.dataset.list = all.join(); box.replaceChildren(...all.map(n => make('button', n, { value: n, onclick: () => { ask ||= new Set(asked()); ask.has(n) ? ask.delete(n) : ask.add(n); want.zy = names().filter(x => ask.has(x)).length; refresh(); } }))); }
    for (const b of box.children) { b.setAttribute('aria-pressed', now.has(b.value)); b.disabled = !now.has(b.value) && now.size >= 20; }
    $('askauto').hidden = !ask; $('asktip').textContent = !ask ? '現在是隨機抽的，點一下成語就能自己選要考哪些。' : now.size ? `會考你選的 ${now.size} 個，再點一次就不考。` : '點選要考的成語。';
  }
  async function refresh() {
    if (ask?.size) { const k = names().filter(n => ask.has(n)).length; if (k) want.zy = Math.min(20, k); else ask = null; } // 選好的成語全被取消時，改回隨機抽
    const my = ++job, n = picked.size, on = TYPES.filter(([t]) => count(t)), total = on.reduce((a, [t]) => a + count(t), 0);
    for (const b of $('pick').querySelectorAll('.names button')) b.setAttribute('aria-pressed', picked.has(b.value));
    LESSONS.forEach(([l, list], i) => { const k = list.filter(x => picked.has(x)).length, open = opened.has(l); $('l-' + i).setAttribute('aria-expanded', open); $('g-' + i).hidden = !open; $('k-' + i).textContent = k ? `選了 ${k}／${list.length}` : `${list.length} 個`; $('w-' + i).setAttribute('aria-pressed', k === list.length); });
    for (const [t] of TYPES) { const c = count(t), m = limit(t); $('n-' + t).textContent = c ? c + ' 題' : '不出'; $('less-' + t).disabled = !c; $('more-' + t).disabled = c >= m; $('row-' + t).dataset.on = c > 0;
      const none = t === 'pic' ? names().filter(x => !ALL[x].art) : []; $('why-' + t).textContent = none.length ? `還沒有圖、不會出現：${none.join('、')}` : m < least(t) && n ? `至少要選 ${least(t)} 個成語` : c && want[t] > m ? `只選了 ${m} 個成語，最多 ${m} 題` : ''; }
    for (const b of $('labels').querySelectorAll('button')) b.setAttribute('aria-pressed', b.value === label); $('labels').hidden = !count('code'); zyPick(); askPick();
    if (TEA) for (const [id, v] of [['stu', !answers], ['tea', answers]]) $(id).setAttribute('aria-pressed', v);
    $('count').textContent = n ? `選了 ${n} 個成語` : '還沒有選成語'; $('none2').disabled = !n; $('out').hidden = !total; say('');
    if (!total) { $('fits').textContent = n ? '請至少選一種題型。' : '請先選成語。'; $('fit').hidden = $('again').hidden = true; return; }
    const { svgs, free } = build(answers), p = svgs.length; $('again').hidden = false; $('fit').hidden = p < 2;
    $('fits').textContent = `${on.length} 種題型、共 ${total} 題，` + (p > 1 ? `一張放不下，會排成 ${p} 張 A4。` : free > 60 ? '1 張 A4，還有空位可以加題。' : '剛好 1 張 A4。');
    const made = []; for (const s of svgs) { const u = URL.createObjectURL(await blob(await raster(s, 150), 'image/png')); made.push(u); if (my !== job) return made.forEach(u => URL.revokeObjectURL(u)); }
    $('pages').replaceChildren(...made.map((u, i) => make('img', '', { src: u, alt: `學習單第 ${i + 1} 張，${answers ? '教師用' : '學生用'}：${on.map(([t, l]) => `${l} ${count(t)} 題`).join('、')}` }))); urls.forEach(u => URL.revokeObjectURL(u)); urls = made;
  }
  function shrink() { // 從題數最多的題型開始減，減到一張放得下
    const c = {}; for (const [t] of TYPES) c[t] = count(t);
    const slack = t => (c[t] - least(t)) * (t === 'zy' && ask ? .01 : 1); // 老師自己點選的注音題最後才減
    while (build(false, c).svgs.length > 1) { const t = TYPES.map(([t]) => t).reduce((a, b) => slack(b) >= slack(a) ? b : a); if (c[t] <= least(t)) break; c[t]--; }
    for (const [t] of TYPES) while (c[t] && c[t] < count(t)) { c[t]++; if (build(false, c).svgs.length > 1) { c[t]--; break; } } // 還有空位就補回去
    Object.assign(want, c); if (ask) ask = new Set(asked()); refresh();
  }
  async function save(key) {
    const bs = [$('gs'), $('gt')].filter(Boolean); bs.forEach(b => b.disabled = true); say('正在製作 PDF…');
    try { const u = URL.createObjectURL(await pdf(build(key).svgs)), a = make('a', '', { href: u, download: `成語學習單_${key ? '教師用' : '學生用'}.pdf` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); say('PDF 已經下載，打開就能列印。'); }
    catch (e) { say(e?.code === 'declined' ? '沒有下載。' : 'PDF 沒有存成功。可以長按或用右鍵點下面的學習單，把圖片存下來列印。'); }
    bs.forEach(b => b.disabled = false);
  }
  function init() {
    const data = { ...SHEET, ...(typeof SHEET_NOART === 'undefined' ? {} : SHEET_NOART) }; ALL = Object.fromEntries(IDIOMS.filter(([n]) => data[n]).map(([n]) => [n, data[n]])); 
    /* 依冊別、課次分組，點課名展開，「整課」一次選；沒有課次的放最後 */
    const rank = l => { const m = l.match(/^([一二三四五六])([上下])第 ?(\d+) ?課/); return m ? '一二三四五六'.indexOf(m[1]) * 1000 + (m[2] === '下') * 500 + +m[3] : 1e6; }, groups = new Map();
    for (const n in ALL) { const l = ALL[n].l || '其他'; groups.set(l, [...groups.get(l) || [], n]); } LESSONS = [...groups].sort((a, b) => rank(a[0]) - rank(b[0]));
    const first = LESSONS.find(([l]) => l === '六上第 1 課') || LESSONS[0]; first[1].forEach(n => picked.add(n)); opened.add(first[0]);
    $('pick').replaceChildren(...LESSONS.map(([l, list], i) => {
      const box = make('section', '', { className: 'lesson' }), top = make('div', '', { className: 'ltop' }), name = make('button', '', { id: 'l-' + i, onclick: () => { opened.has(l) ? opened.delete(l) : opened.add(l); refresh(); } }), grid = make('div', '', { id: 'g-' + i, className: 'names' });
      name.append(make('b', l), make('span', '', { id: 'k-' + i })); name.setAttribute('aria-controls', 'g-' + i);
      top.append(name, make('button', '整課', { id: 'w-' + i, ariaLabel: `選${l}全部成語`, onclick: () => { const all = list.every(n => picked.has(n)); list.forEach(n => all ? picked.delete(n) : picked.add(n)); if (!all) opened.add(l); refresh(); } }));
      grid.append(...list.map(n => make('button', n, { value: n, onclick: () => { picked.has(n) ? picked.delete(n) : picked.add(n); refresh(); } }))); box.append(top, grid); return box;
    }));
    $('types').replaceChildren(...TYPES.map(([t, l, d]) => {
      const row = make('div', '', { id: 'row-' + t, className: 'type' }), txt = make('div', ''), ctl = make('div', '', { className: 'step' }); txt.append(make('b', l), make('span', d), make('em', '', { id: 'why-' + t }));
      const move = k => () => { const c = count(t);
        if (t === 'zy' && ask) { const l = asked(); if (k < 0) ask.delete(l.at(-1)); else ask.add(shuffler(seed)(names()).find(n => !ask.has(n))); if (!ask.size) ask = null; } want[t] = !c ? least(t) : c + k < least(t) ? 0 : c + k; refresh(); };
      ctl.append(make('button', '−', { id: 'less-' + t, ariaLabel: `${l}少一題`, onclick: move(-1) }), make('output', '', { id: 'n-' + t }), make('button', '＋', { id: 'more-' + t, ariaLabel: `${l}多一題`, onclick: move(1) })); row.append(txt, ctl); return row;
    }));
    const lab = make('div', '', { id: 'labels', className: 'row' }); lab.append(make('span', '選項給：'), ...[['han', '全部國字'], ['mix', '部分注音'], ['zy', '全部注音']].map(([v, l]) => make('button', l, { value: v, onclick: () => { label = v; refresh(); } }))); const tip = make('p', '', { id: 'zytip' }), zp = make('div', '', { id: 'zypick', className: 'names', ariaLabel: '選要印成注音的成語' }); tip.style.margin = '0 0 0 16px'; zp.setAttribute('role', 'group'); $('row-code').after(lab, tip, zp);
    const ar = make('div', '', { id: 'askrow', className: 'row' }), ap = make('div', '', { id: 'askpick', className: 'names', ariaLabel: '選看注音寫國字要考的成語' }); ar.style.margin = '0 0 6px 16px'; ap.setAttribute('role', 'group');
    ar.append(make('span', '', { id: 'asktip' }), make('button', '改回隨機抽', { id: 'askauto', onclick: () => { ask = null; refresh(); } })); $('row-zy').after(ar, ap);
    $('all').onclick = () => { Object.keys(ALL).forEach(n => picked.add(n)); refresh(); }; $('none2').onclick = () => { picked.clear(); refresh(); };
    $('again').onclick = () => { seed++; refresh(); }; $('fit').onclick = shrink;
    if (TEA) { $('stu').onclick = () => { answers = false; refresh(); }; TEA.onclick = () => { answers = true; refresh(); }; $('gt').onclick = () => save(true); }
    $('gs').onclick = () => save(false);
    $('dl').hidden = false;
    refresh();
  }

  /* ---------- 在成語動畫網站裡：按「做學習單」才載入資料；上一頁由 app.js 的 popstate 先回目錄，這裡再決定要不要顯示學習單 ---------- */
  if (!$('tosheet')) init();
  else {
    let ready = null, spot = 0;
    const load = () => ready ||= new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'sheet-data.js'; e.onload = ok; e.onerror = () => { ready = null; e.remove(); no(); }; document.head.append(e); }).then(init);
    const view = on => { $('sheet').hidden = !on; if (on) { $('list').hidden = true; $('view').hidden = true; scrollTo(0, 0); load().catch(() => { $('count').textContent = '學習單沒有載入成功，請回目錄再點一次。'; }); } };
    $('tosheet').onclick = () => { spot = scrollY; try { history.pushState({ sheet: 1 }, ''); } catch {} view(true); };
    $('sback').onclick = () => { if (history.state?.sheet) history.back(); else { view(false); $('list').hidden = false; scrollTo(0, spot); } };
    addEventListener('popstate', e => view(!!e.state?.sheet));
    if (history.state?.sheet) view(true);
  }
}
