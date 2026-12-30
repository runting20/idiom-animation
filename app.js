{
  const $ = id => document.getElementById(id), g = $('cv').getContext('2d'), audio = $('aud');
  let raw, movie, cues, total, starts, N, url;                       // 目前這支影片
  let playing = false, silent = false, clock = 0, last = 0, rate = 1, stuck = 0, job = 0;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // iPhone 靜音模式下也照樣播旁白

  /* ---------- 播放：畫面時間跟著旁白音檔走 ---------- */
  const endOf = i => i < N - 1 ? starts[i + 1] : total, now = () => silent ? clock : audio.currentTime;
  function paint(t) {
    if (!movie) return; let i = N - 1; while (i && t < starts[i]) i--;
    const c = cues[i], n = c.length; let l = n - 1; while (l && t < c[l][0] - .08) l--;
    const from = l ? c[l][0] - .08 : starts[i], to = l < n - 1 ? c[l + 1][0] - .08 : endOf(i);
    draw(g, movie, i, clamp((l + (t - from) / (to - from)) / n, 0, 1), Math.max(0, t - starts[i]), movie.scenes[i].lines[l]);
    const at = clamp(playing ? t : now(), 0, total), sec = Math.round(at); $('fill').style.width = at / total * 100 + '%';
    $('bar').setAttribute('aria-valuenow', sec); $('bar').setAttribute('aria-valuetext', `${sec} 秒，全長 ${Math.round(total)} 秒`);
  }
  function goSilent(why) { if (silent) return; silent = true; clock = audio.currentTime || 0; audio.pause(); $('msg').textContent = `旁白放不出來（${why}），先以字幕播放。`; }
  function frame(ts) {
    if (!playing) return; const dt = Math.min((ts - last) / 1000, .1); last = ts;
    if (silent) clock += dt * rate; else { stuck = audio.currentTime === clock ? stuck + dt : 0; clock = audio.currentTime; if (stuck > 4) goSilent('逾時'); }
    if (now() >= total - .05 || (!silent && audio.ended)) { paint(total); return stop('重播'); }
    paint(now()); requestAnimationFrame(frame);
  }
  function stop(label = '播放') { playing = false; audio.pause(); $('big').hidden = false; $('play').textContent = label; }
  function seek(t) { clock = t; stuck = 0; if (!silent) audio.currentTime = t; }
  function start() {
    if (!movie || !$('busy').hidden) return; if (now() >= total - .1) seek(0);
    playing = true; stuck = 0; $('big').hidden = true; $('play').textContent = '暫停'; audio.playbackRate = rate;
    if (!silent) audio.play().catch(e => { if (e.name !== 'AbortError') goSilent(e.name); });
    last = performance.now(); requestAnimationFrame(frame);
  }
  function go(t) { t = clamp(t, 0, total - .1); seek(t); if (!playing) { paint(t || 1.6); $('play').textContent = '播放'; } }

  function mount(script, voice) { // voice: {cues,total,blob}；沒有 blob 就用字幕計時
    stop(); raw = script; movie = { ...normalize(script), style: 'story' }; ({ cues, total } = voice); N = movie.scenes.length;
    starts = cues.map((c, i) => i ? c[0][0] - .3 : 0); silent = !voice.blob; if (url) URL.revokeObjectURL(url); url = voice.blob && URL.createObjectURL(voice.blob);
    if (url) audio.src = url; else audio.removeAttribute('src');
    $('bar').setAttribute('aria-valuemax', Math.round(total));
    const m = movie;
    title(m);
    for (const [id, t] of [['imean', m.meaning], ['iex', m.example], ['isyn', m.synonyms.join('、')], ['iant', m.antonyms.join('、')]]) { $(id).textContent = t; $(id).parentElement.hidden = !t; }
    clock = 0; go(0); fonts();
  }
  function fonts() { const all = JSON.stringify(raw) + '近義反義ˊˇˋ˙', m = movie; Promise.allSettled([document.fonts.load('700 60px "LXGW WenKai TC"', all), document.fonts.load('700 50px "Noto Sans TC"', all)]).then(() => { if (!playing && m === movie) paint(now() + (now() < .1 ? 1.6 : 0)); }); }

  /* ---------- 直式注音：符號由上往下排在字的右邊，聲調在最後一個符號右側，輕聲在最上面 ---------- */
  function title(m) {
    const el = (c, t) => { const e = document.createElement('span'); e.className = c; if (t) e.textContent = t; return e; };
    $('iname').setAttribute('aria-label', `${m.idiom}，${m.zhuyin.join(' ')}`);
    $('iname').replaceChildren(...[...m.idiom].map((c, i) => {
      const box = el('zi'), z = m.zhuyin[i] || '', tone = z.match(/[ˊˇˋ˙]/)?.[0], col = el('zy'); box.append(el('han', c)); if (!z) return box;
      if (tone === '˙') col.append(el('dot', '˙')); [...z.replace(/[ˊˇˋ˙]/g, '')].forEach(p => col.append(el('ph', p))); if (tone && tone !== '˙') col.lastChild.append(el('tone', tone)); box.append(col); return box;
    }));
  }

  /* ---------- 片庫：點了才載入影片 ---------- */
  const idOf = s => [...s].map(c => c.codePointAt(0).toString(16)).join('-');
  const films = {};
  window.FILM = (n, d) => { films[n] = d; };
  const film = n => films[n] || new Promise(ok => { const s = document.createElement('script'); s.src = `films/${idOf(n)}.js`; s.onload = () => { s.remove(); ok(films[n]); }; s.onerror = () => { s.remove(); ok(null); }; document.head.append(s); });
  /* ---------- 目錄：依冊別、課次分區，可用生字篩選；沒有課次的放最後的「其他」 ---------- */
  const rank = l => { const m = l.match(/^([一二三四五六])([上下])第 ?(\d+) ?課/); return m ? '一二三四五六'.indexOf(m[1]) * 1000 + (m[2] === '下') * 500 + +m[3] : 1e6; };
  const SORTED = IDIOMS.map(([n, , l = '其他']) => [n, l]).sort((a, b) => rank(a[1]) - rank(b[1]));
  const make = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);
  function card(n) { // 縮圖是影片裡的一幕（thumbs/）；還沒有縮圖的成語改放一隻小動物
    const b = make('button', '', { onclick: () => enter(n) }), pic = make('img', '', { src: `thumbs/${idOf(n)}.webp`, alt: '', width: 480, height: 288, loading: 'lazy', onerror: () => { const c = PAL(PALS[n.codePointAt(0) % PALS.length]); pic.replaceWith(c); } });
    b.append(pic, make('span', n)); return b;
  }
  function shelf() {
    const want = $('find').value.match(/\p{Script=Han}/gu) || [], zones = new Map();
    for (const [n, l] of SORTED) if (want.every(c => n.includes(c))) zones.set(l, [...zones.get(l) || [], n]);
    $('none').hidden = zones.size > 0; $('none').textContent = `還沒有含「${want.join('')}」的成語影片。`; $('idx').hidden = zones.size < 2;
    $('idx').replaceChildren(...[...zones.keys()].map((l, i) => make('button', l.replace(/第 ?(\d+) ?課/, ' $1'), { ariaLabel: `跳到${l}`, onclick: () => $('zone-' + i).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }) })));
    $('lib').replaceChildren(...[...zones].map(([l, names], i) => { const s = make('section', '', { id: 'zone-' + i, className: names.length < 4 ? 'few' : '' }), d = make('div', ''); d.style.setProperty('--n', names.length < 7 ? names.length : Math.min(6, Math.ceil(names.length / 2))); d.append(...names.map(n => card(n))); const h = make('h2', l); s.append(h, PAL(PALS[i % PALS.length], true), d); return s; }));
  }

  /* ---------- 換頁：目錄和影片 ---------- */
  let spot = 0;
  function show(n) {
    const was = $('list').hidden; if (!was) spot = scrollY; $('list').hidden = !!n; $('view').hidden = !n;
    if (n) { open(n); scrollTo(0, 0); } else { stop(); job++; idle(); scrollTo(0, spot); }
  }
  function enter(n) { try { history.pushState({ idiom: n }, ''); } catch {} show(n); }
  $('back').onclick = () => { if (history.state?.idiom) history.back(); else show(null); };
  addEventListener('popstate', e => show(IDIOMS.some(([n]) => n === e.state?.idiom) ? e.state.idiom : null));

  function busy(t, s = '', p = 0) { $('busy').hidden = false; $('big').hidden = true; $('bt').textContent = t; $('bs').textContent = s; $('bp').style.width = p * 100 + '%'; }
  function idle() { $('busy').hidden = true; $('big').hidden = playing; }
  async function open(n) {
    stop(); $('msg').textContent = ''; const my = ++job; if (!films[n]) busy(n, '載入影片', .5);
    const b = await film(n); if (my !== job) return; idle(); if (!b) { $('msg').textContent = '影片沒有載入成功，請再點一次。'; return; }
    mount(b.script, { ...b.voice, blob: new Blob([Uint8Array.from(atob(b.voice.mp3), c => c.charCodeAt(0))], { type: 'audio/mpeg' }) });
  }

  const drag = e => { const r = $('bar').getBoundingClientRect(); if (movie) go((e.clientX - r.left) / r.width * total); };
  $('bar').onpointerdown = e => { $('bar').setPointerCapture(e.pointerId); drag(e); };
  $('bar').onpointermove = e => { if ($('bar').hasPointerCapture(e.pointerId)) drag(e); };
  $('bar').onkeydown = e => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d && movie) { e.preventDefault(); go(now() + d); } };
  $('big').onclick = start; $('cv').onclick = () => playing && stop(); $('play').onclick = () => playing ? stop() : start();
  $('speed').onclick = () => { rate = { 1: 1.2, 1.2: .8, .8: 1 }[rate]; $('speed').textContent = '語速 ' + rate.toFixed(1); audio.playbackRate = rate; };
  if (!$('stage').requestFullscreen) $('full').hidden = true; $('full').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen().catch(() => { $('full').hidden = true; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) stop(); });
  $('find').oninput = shelf;
  shelf(); if (IDIOMS.some(([n]) => n === history.state?.idiom)) show(history.state.idiom);
}
