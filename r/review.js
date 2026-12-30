// 主管端：網址 #連結碼 或 #連結碼/影片id
let D, cur, verN, V; const route = () => location.hash.slice(1).split('/');
const now = () => V && !V.error && V.isConnected ? V.currentTime : NaN;
const chapterAt = (v, t) => [...v.chapters].reverse().find(c => c.t <= t);
async function load(first) {
  const k = route()[0]; if (!k) return fail('這個連結不完整，請向影片負責人要一次連結');
  try { D = await api('看', { k }); D.k = k; purge(D.videos); } catch (e) { if (first) fail(e.message); return; }
  $('#pj').textContent = sp(D.project.name); document.title = sp(D.project.name) + ' 影片確認'; $('#due').textContent = D.project.due ? dueText(D.project.due) + '前請協助確認' : '';
  first ? show() : cur && refresh();
}
const fail = m => $('#m').replaceChildren(el('div.empty', {}, el('h2', {}, '打不開這個頁面'), el('p', {}, m)));
function show() {
  const [k, id] = route(), v = id ? D.videos.find(x => x.id === id) : D.videos.length === 1 ? D.videos[0] : null; V = null; scrollTo(0, 0);
  if (!D.videos.length) return fail('這個專案還沒有要確認的影片');
  if (!v) { cur = null; return $('#m').replaceChildren(el('div.head', {}, el('div', {}, el('h1', {}, D.project.name), el('p.mut', {}, `有 ${D.videos.length} 支影片`))),
    el('div.grid', {}, D.videos.map(x => el('div.tile', {}, el('a', { href: `#${k}/${x.id}` }, cover(x.versions[0].file), el('h3', {}, x.title), el('p.mut', {}, `${lab(x, x.versions[0].n)}，${x.status}`)))))); }
  cur = v.id; verN = v.versions[0].n; stage();
}
const vid = () => D.videos.find(x => x.id === cur);
function stage() {
  const v = vid(), k = route()[0], top = v.versions[0].n, ver = v.versions.find(x => x.n === verN), live = verN === top && v.status !== '已定案';
  const p = player(ver.file, () => { $('#cap')?.replaceChildren('寫留言'); toast('影片改用雲端硬碟播放，留言時請自己填時間'); }); V = p.v;
  V.addEventListener('timeupdate', tick); V.addEventListener('seeked', tick);
  $('#m').replaceChildren(el(v.chapters.length ? 'div.stage.rv' : 'div.stage.rv.solo', {},
    el('div.top', {}, D.videos.length > 1 && el('p', {}, el('a.link', { href: '#' + k }, '所有影片')), el('h2', {}, v.title, ' ', ''), el('div.meta', {}, el('span.mut', { id: 'st' }), v.versions.length > 1 && el('select', { id: 'ver', 'aria-label': '版本', onchange: e => { verN = +e.target.value; stage(); } }, v.versions.map(x => el('option', { value: x.n, selected: x.n === verN }, `${lab(v, x.n)}${x.n === top ? ' 最新版' : ''}`))))),
    el('div.vid', {}, p.box,
      live ? el('div.bar', {}, el('button.btn', { id: 'cap', type: 'button', onclick: () => compose() }, '暫停並留言 00:00'), el('button.btn.ghost', { type: 'button', onclick: approve }, '這一版確認無誤'))
        : el('p.mut', { style: 'margin:20px 0' }, v.status === '已定案' ? '這支影片已經定案' : `這是舊的 ${lab(v, verN)}，留言請切回 ${lab(v, top)}`), el('div', { id: 'ap' })),
    v.chapters.length > 0 && el('aside.toc', {}, el('h2', {}, '章節'), chapters(v.chapters, V, seek)),
    el('div.panel', {}, el('h2', {}, '留言'), el('div', { id: 'list' }))));
  refresh(); tick();
}
function refresh() {
  const v = vid(); if (!v) return show(); if (!$('#list')) return;
  if (v.versions[0].n > verN && !$('#new') && $('#cap')) $('.bar').before(el('div.box', { id: 'new', style: 'margin-top:18px' }, `影片已經更新到 ${lab(v, v.versions[0].n)}`, el('div.acts', {}, el('button.btn', { type: 'button', onclick: () => { verN = vid().versions[0].n; stage(); } }, '看新版'))));
  $('#st').textContent = v.versions.length > 1 ? v.status : `${lab(v, verN)}，${v.status}`;
  const a = v.approvals.filter(x => x.n === verN); $('#ap').replaceChildren(...a.map(x => el('p.ok', {}, `${x.name} 已確認 ${lab(v, x.n)}，${when(x.created)}`)));
  const cs = v.comments.filter(c => c.n === verN), own = mine(), open = verN === v.versions[0].n && v.status !== '已定案', out = []; let last;
  for (const c of cs) { const ch = chapterAt(v, c.t)?.name; if (ch && ch !== last) out.push(el('p.chap', {}, last = ch));
    out.push(el('article.cm', {}, el('header', {}, el('button', { type: 'button', onclick: () => seek(c.t) }, el('time', {}, fmt(c.t))), el('b', {}, c.name), el(c.done ? 'span.ok' : 'span.mut', {}, (c.edited ? '已編輯，' : '') + (c.done ? '已處理' : '等待修改'))), el('p', {}, c.body), c.reply && el('p.re', {}, '回覆：' + c.reply), (boss() || open && !c.done && own[c.id]) && el('div', {}, open && !c.done && own[c.id] && el('button.link', { type: 'button', onclick: () => compose(c) }, '編輯'), el('button.link', { type: 'button', onclick: () => drop(c) }, '刪除')))); }
  $('#list').replaceChildren(...(out.length ? out : [el('p.mut', { style: 'padding:14px 0' }, verN === v.versions[0].n && v.status !== '已定案' ? '還沒有留言，看到要調整的地方，請按「暫停並留言」' : '這一版沒有留言')]));
}
function tick() { const t = now(), b = $('#cap'); if (b && !isNaN(t)) b.textContent = '暫停並留言 ' + fmt(t); }
function seek(t) { if (isNaN(now())) return toast('請在播放器上拉到 ' + fmt(t)); V.currentTime = t; $('.player').scrollIntoView({ block: 'nearest' }); }
let draft = ''; // 沒送出就關掉時，先留著打到一半的字
const mine = () => { try { return JSON.parse(keep.get('mine')) || {}; } catch { return {}; } }; // 這個瀏覽器送出的留言，才有編輯用的 key
function compose(c) { // 有 c 就是編輯自己的留言
  const t = c ? c.t : now(), ok = !isNaN(t), playing = V && !V.paused; let sent; if (!isNaN(now())) V.pause();
  const d = ask(c ? '編輯留言' : ok ? '在 ' + fmt(t) + ' 留言' : '留言', [
    { id: 'time', label: '時間點', value: ok ? fmt(t) : '', placeholder: '01:30', required: true, max: 8 }, { id: 'name', label: '您的姓名', value: c ? c.name : keep.get('name'), required: true, max: 40 },
    { id: 'body', label: '想調整什麼', type: 'textarea', rows: 4, value: c ? c.body : draft, required: true, max: 1000 }], c ? '儲存' : ok ? '送出並繼續播放' : '送出', async o => {
    const s = parseTime(o.time); if (isNaN(s)) throw new Error('時間請填成 01:30 這樣');
    const r = await api(c ? '編輯留言' : '留言', { k: route()[0], video: cur, n: verN, t: ok && Math.floor(t) === s ? Math.round(t * 10) / 10 : s, name: o.name, body: o.body, ...(c && { id: c.id, key: mine()[c.id] }) }); // 沒改時間就保留到 0.1 秒
    if (!c) { keep.set('name', o.name.trim()); keep.set('mine', JSON.stringify({ ...mine(), [r.id]: r.key })); } sent = true; toast(c ? '留言改好了' : '留言送出了'); load();
  }, '拿到這個連結的人都看得到姓名和留言');
  d.addEventListener('close', () => { if (!c) draft = sent ? '' : d.querySelector('#d-body').value; if (!isNaN(now()) && (!c || playing)) V.play().catch(() => {}); });
  d.querySelector(c || keep.get('name') ? '#d-body' : '#d-name').focus();
}
const boss = () => { const s = keep.get('s'); return parseInt(s) > Date.now() ? s : ''; }; // 這個瀏覽器登入過後台，就能刪每一則；真正的檢查在後端
function drop(c) {
  const s = boss();
  ask(s ? '刪除 ' + c.name + ' 的留言' : '刪除這則留言', [], '刪除', async () => { try { await api('刪除留言', s ? { s, id: c.id } : { k: route()[0], video: cur, n: verN, id: c.id, key: mine()[c.id] }); } catch (e) { if (e.login) { keep.set('s', ''); refresh(); throw new Error('後台登入過期了，請重新登入後台再刪'); } throw e; } const m = mine(); delete m[c.id]; keep.set('mine', JSON.stringify(m)); gone.add(c.id); purge(D.videos); refresh(); toast('留言刪除了'); load(); }, `${fmt(c.t)}　${c.body}`);
}
function approve() {
  const open = vid().comments.filter(c => c.n === verN && !c.done).length;
  ask(`確認 ${lab(vid(), verN)} 無誤`, [{ id: 'name', label: '您的姓名', value: keep.get('name'), required: true, max: 40 }], '確認無誤', async o => { await api('確認', { k: route()[0], video: cur, n: verN, name: o.name }); keep.set('name', o.name.trim()); toast('已經記下您的確認'); load(); }, open ? `這一版還有 ${open} 則留言等待修改` : '會記下您的姓名、時間和版本');
}
addEventListener('hashchange', () => { D && route()[0] === D.k ? show() : load(true); });
load(true); setInterval(() => { if (!document.hidden && D) load(); }, 30000);
