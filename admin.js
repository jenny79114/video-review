// 管理後台：網址 #todo #projects #p-專案id #v-影片id #notes #archive
let D, V, filter = { p: '', s: '' };
const call = async (a, d = {}) => { try { return await api(a, { ...d, s: keep.get('s') || 'x' }); } catch (e) { if (e.login) { keep.set('s', ''); login(); } throw e; } };
const act = async (a, d, msg) => { try { await call(a, d); await load(); msg && toast(msg); } catch (e) { toast(e.message); D && !e.login && draw(); } };
const save = (a, d, msg) => call(a, d).then(async r => { await load(); msg && toast(msg); return r; });
const P = id => D.projects.find(p => p.id === id), top1 = v => v.versions[0], url = (p, v) => new URL('r/', location.href.split('#')[0]).href + '#' + p.k + (v ? '/' + v.id : '');
const live = v => !v.hidden && P(v.project) && !P(v.project).archived && top1(v), openC = v => v.comments.filter(c => !c.done && c.n === top1(v).n), okd = v => v.approvals.filter(a => a.n === top1(v).n);
function login() {
  $('nav').hidden = true; const err = el('p.err', { role: 'alert' });
  $('#m').replaceChildren(el('form.login', { onsubmit: async e => { e.preventDefault(); err.textContent = ''; const b = e.submitter; b && (b.disabled = true); try { keep.set('s', (await api('登入', { password: $('#pw').value })).s); await load(); } catch (x) { err.textContent = x.message; } b && (b.disabled = false); } },
    el('h1', { style: 'font-size:32px' }, '影片確認中心'), el('label', { style: 'margin-top:28px' }, '後台密碼', el('input', { id: 'pw', type: 'password', required: true, autocomplete: 'current-password' })), el('button.btn', { type: 'submit' }, '登入'), err,
    el('div.help', {}, el('b', {}, '忘記密碼？'), el('ol', {}, ['打開「影片確認中心」試算表', '點上方的「擴充功能」→「Apps Script」', '點最左邊的齒輪圖示（專案設定）', '滑到最下面的「指令碼屬性」', '「密碼」那一列右邊的值就是了'].map(x => el('li', {}, x))))));
}
async function load() { D = await call('全部'); purge(D.videos); $('nav').hidden = false; draw(); }
function groups() {
  const g = { edit: [], ok: [], wait: [] };
  for (const v of D.videos.filter(live)) if (v.status === '修改中') g.edit.push(v); else if (v.status === '待確認') (okd(v).length ? g.ok : g.wait).push(v);
  for (const k in g) g[k].sort((a, b) => (P(a.project).due || '9').localeCompare(P(b.project).due || '9') || a.updated - b.updated); return g;
}
function draw() {
  const h = location.hash.slice(1) || 'todo', g = groups(), n = g.edit.length + g.ok.length + g.wait.length; $('#cnt').hidden = !n; $('#cnt').textContent = n; V = null;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + (/^[pv]-/.test(h) ? 'projects' : h)));
  const out = h.startsWith('p-') ? project(P(h.slice(2))) : h.startsWith('v-') ? video(D.videos.find(v => v.id === h.slice(2))) : h === 'projects' ? projects() : h === 'notes' ? notes() : h === 'archive' ? archive() : todo(g, n);
  $('#m').replaceChildren(...[out].flat());
}
const head = (t, sub, ...btn) => el('div.head', {}, el('div', {}, el('h1', {}, t), sub && el('p.mut', {}, sub)), el('div.acts', {}, btn));
const none = (t, p, b) => el('div.empty', {}, el('h2', {}, t), el('p', {}, p), b);
const row = (v, a, b, btn) => el('div.row', {}, el('a', { href: '#v-' + v.id }, cover(top1(v).file)), el('div', {}, el('a', { href: '#v-' + v.id }, el('h3', {}, v.title)), el('p.mut', {}, `${P(v.project).name}，${lab(v, top1(v).n)}`)), el('div', {}, el('p', {}, a), el('p.mut', {}, b)), btn);
const dueOf = v => P(v.project).due ? '截止 ' + dueText(P(v.project).due) : '沒有設截止日';
function late(v) { const s = P(v.project).due; if (!s) return false; const [y, m, d] = s.split('-'); return new Date(y, m - 1, +d + 1) - Date.now() < 2 * 864e5; }
function todo(g, n) {
  if (!D.projects.length) return [head('待處理'), none('先建立第一個專案', '一個專案放一組要一起確認的影片，只有一支也可以', newP())];
  if (!n) return [head('待處理', '', newV()), none('目前沒有要處理的影片', '有人留言或確認後，會出現在這裡')];
  const sec = (t, l, f, c = '') => l.length > 0 && el('section', {}, el('h2', { className: c }, t, el('span', {}, l.length + ' 支')), l.map(f));
  return [head(`有 ${n} 支影片要處理`, '', newV()),
    sec('有留言，等您修改', g.edit, v => { const c = openC(v), l = c.reduce((m, x) => Math.max(m, x.created), 0); return row(v, c.length ? c.length + ' 則還沒處理' : '留言都處理好了', c.length ? when(l) : '可以上傳新版了', el('a.btn', { href: '#v-' + v.id }, c.length ? '看留言' : '打開影片')); }, 'warn'),
    sec('有人確認無誤，由您決定是否定案', g.ok, v => row(v, [...new Set(okd(v).map(a => a.name))].join('、') + ' 確認無誤', when(okd(v)[0].created), el('button.btn', { type: 'button', onclick: () => final(v) }, '設為定案'))),
    sec('等待確認', g.wait, v => row(v, when(top1(v).created) + ' 上架', el(late(v) ? 'span.warn' : 'span', {}, dueOf(v)), el('button.btn.ghost', { type: 'button', onclick: () => copy(url(P(v.project), v), '連結複製好了') }, '複製連結')))].filter(Boolean);
}
const count = p => { const l = D.videos.filter(v => v.project === p.id && !v.hidden), c = s => l.filter(v => v.status === s).length; return l.length ? [['待確認', c('待確認')], ['修改中', c('修改中')], ['已定案', c('已定案')]].filter(x => x[1]).map(x => `${x[0]} ${x[1]} 支`).join('，') : '還沒有影片'; };
const tile = p => { const v = D.videos.filter(v => v.project === p.id && !v.hidden).sort((a, b) => b.updated - a.updated)[0]; return el('div.tile', {}, el('a', { href: '#p-' + p.id }, cover(v && top1(v)?.file), el('h3', {}, p.name)), el('p.mut', {}, count(p)), p.due && el('p.mut', {}, '截止 ' + dueText(p.due)), el('div.acts', {}, p.archived ? el('button.btn.ghost', { type: 'button', onclick: () => act('封存專案', { id: p.id, on: false }, '專案已經移回來') }, '移回專案') : el('button.btn.ghost', { type: 'button', onclick: () => copy(url(p), '連結複製好了') }, '複製連結'))); };
function projects() { const l = D.projects.filter(p => !p.archived); return [head('專案', '', newP()), l.length ? el('div.grid', {}, l.map(tile)) : none('還沒有專案', '一個專案放一組要一起確認的影片', newP())]; }
function archive() { const l = D.projects.filter(p => p.archived); return [head('已封存', '封存後連結會停用，影片和留言都還在'), l.length ? el('div.grid', {}, l.map(tile)) : none('還沒有封存的專案', '專案結束後，可以在專案頁按「封存」')]; }
function project(p) {
  if (!p) return none('找不到這個專案', '可能已經移除', el('a.btn', { href: '#projects' }, '看所有專案'));
  const l = D.videos.filter(v => v.project === p.id && top1(v)), a = l.filter(v => !v.hidden), b = l.filter(v => v.hidden);
  const r = v => row(v, el(v.status === '修改中' ? 'span.warn' : v.status === '已定案' ? 'span.ok' : 'span', {}, v.hidden ? '已下架' : v.status), openC(v).length ? openC(v).length + ' 則還沒處理' : '沒有待處理的留言', v.hidden ? el('button.btn.ghost', { type: 'button', onclick: () => act('下架', { id: v.id, on: false }, '重新上架了') }, '重新上架') : el('a.btn.ghost', { href: '#v-' + v.id }, '打開影片'));
  return [head(p.name, p.due ? '截止 ' + dueText(p.due) : '沒有設截止日', newV(p), !p.archived && el('button.btn.ghost', { type: 'button', onclick: () => copy(url(p), '連結複製好了') }, '複製連結'), aiBtn(a)),
    a.length ? el('div', {}, a.map(r)) : none('還沒有影片', '從電腦選影片上傳，或貼上雲端硬碟連結', newV(p)), b.length > 0 && el('section', {}, el('h2', {}, '已下架', el('span', {}, b.length + ' 支')), b.map(r)),
    el('section', {}, el('div.acts', {}, p.folder && el('a.link', { href: 'https://drive.google.com/drive/folders/' + p.folder, target: '_blank', rel: 'noopener' }, '打開雲端硬碟資料夾'), el('button.link', { type: 'button', onclick: () => editP(p) }, '改名稱或截止日'), el('button.link', { type: 'button', onclick: () => ask('更換連結', [], '更換連結', () => save('更換連結', { id: p.id }, '新的連結可以複製了'), '舊連結會馬上失效，記得把新連結傳給要看影片的人') }, '更換連結'), el('button.link', { type: 'button', onclick: () => act('封存專案', { id: p.id, on: !p.archived }, p.archived ? '專案已經移回來' : '專案封存了') }, p.archived ? '移回專案' : '封存')))].filter(Boolean);
}
const pf = p => [{ id: 'name', label: '專案名稱', required: true, max: 60, value: p?.name }, { id: 'due', label: '截止日，可以不填', type: 'date', value: p?.due }];
const newP = () => el('button.btn', { type: 'button', onclick: () => ask('新增專案', pf(), '建立專案', async o => { const r = await save('新增專案', o); location.hash = 'p-' + r.id; }) }, '新增專案');
const editP = p => ask('編輯專案', pf(p), '儲存', o => save('編輯專案', { ...o, id: p.id }, '儲存好了'));
const src = [{ id: 'file', label: '從電腦選影片', type: 'file', accept: 'video/*', change: (i, f) => { const t = f.querySelector('#d-title'); if (t && !t.value && i.files[0]) t.value = (bare(i.files[0].name).replace(VER, '$1').replace(/[_\s-]+$/, '') || bare(i.files[0].name)).slice(0, 80); } }, { id: 'link', label: '或貼上雲端硬碟的影片連結', placeholder: 'https://drive.google.com/file/d/…' }, { id: 'share', type: 'checkbox', value: true, label: '把這支影片設為「知道連結的任何人都能檢視」，拿到連結的人才看得到' }];
const put = (url, file, at, onp, signal) => new Promise((ok, no) => { const x = new XMLHttpRequest(), off = () => x.abort(); x.open('PUT', url); // 從 at 開始，把檔案剩下的部分傳完
  if (at) x.setRequestHeader('Content-Range', `bytes ${at}-${file.size - 1}/${file.size}`); x.upload.onprogress = e => onp(at + e.loaded);
  x.onload = () => { try { ok(x.status < 300 ? JSON.parse(x.responseText).id : null); } catch { ok(null); } }; x.onerror = () => ok(null); x.onabort = () => no(new Error('已取消上傳')); x.onloadend = () => signal.removeEventListener('abort', off); signal.addEventListener('abort', off); x.send(at ? file.slice(at) : file); });
async function upload(file, where, { say, signal }) { // 直接傳進雲端硬碟；斷線會從中斷的地方接著傳
  const warn = e => e.preventDefault(), type = file.type || 'video/mp4', check = () => { if (signal.aborted) throw new Error('已取消上傳'); }; addEventListener('beforeunload', warn);
  try { say('準備上傳'); const u = await call('上傳', { ...where, name: file.name, size: file.size, type, origin: location.origin }); let at = 0;
    for (let tries = 0; tries < 6;) { check(); const id = await put(u.url, file, at, n => say(`上傳中 ${Math.min(99, Math.floor(n / file.size * 100))}%`), signal); if (id) return id;
      say('重新連線中'); await new Promise(r => setTimeout(r, 1500 * tries)); check(); let s; try { s = await call('上傳進度', { ...u, size: file.size }); } catch (e) { if (e.message.startsWith('連線失敗')) { tries++; continue; } throw e; }
      if (s.file) return s.file; tries = s.at > at ? 1 : tries + 1; at = s.at; }
    throw new Error('網路不穩，影片沒有傳完，請再試一次');
  } finally { removeEventListener('beforeunload', warn); }
}
async function publish(o, where, ui, msg) { // 選了檔案就先上傳，再上架
  const { file, ...rest } = o; if (!file && !o.link.trim()) throw new Error('請選一支影片，或貼上雲端硬碟連結');
  if (file) { rest.link = file.up = file.up || await upload(file, where, ui); } ui.say('上架中'); return save('上架', { ...rest, ...where }, msg);
}
const newV = p => el('button.btn', { type: 'button', onclick: () => { const l = D.projects.filter(x => !x.archived); if (!l.length) return toast('請先新增專案');
  ask('新增影片', [!p && { id: 'project', label: '專案', type: 'select', options: l.map(x => [x.id, x.name]) }, ...src.slice(0, 1), { id: 'title', label: '影片名稱', required: true, max: 80 }, ...src.slice(1)].filter(Boolean), '上架', async (o, ui) => { const r = await publish(o, { project: p?.id || o.project }, ui, '影片上架了'); location.hash = 'v-' + r.id; }, '從電腦選的影片，會自動放進雲端硬碟的專案資料夾'); } }, '新增影片');
function brief(l) { // 把目前版本還沒處理的留言整理成可以直接貼給 Claude 或 Codex 的修改需求
  let k = 0; const one = v => { const t = top1(v), c = openC(v).sort((a, b) => a.t - b.t);
    return [`## ${P(v.project).name}｜${v.title}`, `目前版本：${lab(v, t.n)}，影片檔名：${t.name}`, '', ...c.flatMap(c => { const h = v.chapters.filter(x => x.t <= c.t).at(-1); return [`${++k}. [${fmt(c.t)}]${h ? `（${h.name}）` : ''}`, `   ${sp(c.name + '的意見')}：${c.body.replace(/\n/g, '\n   ')}`, ...(c.reply ? [`   我的補充：${c.reply.replace(/\n/g, '\n   ')}`] : []), '']; })].join('\n'); };
  const body = l.map(one).join('\n');
  return `請依照下面的意見修改影片，共 ${k} 則。\n\n開始前：\n- 先在專案資料夾找到對應的影片和製作檔，確認版本相同。\n- 時間點是留言的人按暫停的位置，要改的內容可能在前後幾秒，請先看那一段的畫面和旁白。\n- 先逐則列出打算怎麼改，意見不清楚的先問我，等我確認後再動手。\n\n修改時：\n- 只改意見提到的地方，其他畫面、旁白和字幕維持原樣。\n- 保留原檔，另存成新版本。\n- 需要重錄配音、重新生圖或花費點數時，先告訴我用量，等我同意。\n\n完成後：照編號逐則回報改了什麼、新的時間點，以及沒有改的原因。\n\n${body}`.trim() + '\n';
}
const aiBtn = (l, c = 'button.btn.ghost') => { l = l.filter(v => top1(v) && openC(v).length); const n = l.reduce((m, v) => m + openC(v).length, 0); return n > 0 && el(c, { type: 'button', onclick: () => copy(brief(l), `${n} 則意見複製好了，貼給 Claude 或 Codex 就可以`) }, '複製給 AI'); };
const final = v => ask('設為定案', [], `${lab(v, top1(v).n)} 定案`, () => save('狀態', { id: v.id, status: '已定案' }, '已經定案'), openC(v).length ? `還有 ${openC(v).length} 則留言沒處理，定案後大家就不能再留言` : '定案後大家就不能再留言，之後還是可以重新開放');
let PL = {}; // 同一支影片重畫時沿用播放器，處理留言後不會跳回開頭
const parseCh = s => s.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const m = /^(\S+)\s+(.+)$/.exec(s), t = m ? parseTime(m[1]) : NaN; if (isNaN(t)) throw new Error('這一行看不懂：' + s); return { t, name: m[2] }; });
const chField = (v, label) => ({ id: 'ch', label, type: 'textarea', rows: 7, value: v.chapters.map(c => fmt(c.t) + ' ' + c.name).join('\n'), placeholder: '00:00 開場\n03:25 第二章的名稱' });
const newVer = v => { ask('上傳新版', [...src, chField(v, '章節，時間有變再改，一行一個')], '上傳新版', async ({ ch, ...o }, ui) => { const l = parseCh(ch), old = v.chapters; await publish(o, { id: v.id }, ui); const u = D.videos.find(x => x.id === v.id); toast(`${lab(u, top1(u).n)} 上架了`); if (JSON.stringify(l) !== JSON.stringify(old)) await save('編輯影片', { id: v.id, title: v.title, chapters: l }).catch(() => toast('新版上架了，但章節沒有存好，請到「章節」按「編輯」再存一次')); }, '版本號會照檔名最後的 v9 顯示，舊版和留言都會留著'); };
function step(v) { // 依目前狀態決定下一步，最需要做的按鈕放第一個、用黑色
  const p = P(v.project), n = openC(v).length, ok = okd(v), done = v.comments.some(c => c.n === top1(v).n), who = [...new Set(ok.map(a => a.name))].join('、');
  const b = { link: ['複製連結', () => copy(url(p, v), '連結複製好了')], up: ['上傳新版', () => newVer(v)], fin: ['設為定案', () => final(v)], ai: ['複製給 AI', () => copy(brief([v]), `${n} 則意見複製好了，貼給 Claude 或 Codex 就可以`)], re: ['重新開放修改', () => act('狀態', { id: v.id, status: '修改中' }, '重新開放修改')], on: ['重新上架', () => act('下架', { id: v.id, on: false }, '重新上架了')] };
  const [c, h, t, ks] = v.hidden ? ['', '影片已下架', '拿到連結的人現在看不到這支影片', ['on']] : v.status === '已定案' ? ['ok', '已經定案', '大家不能再留言，要修改請先重新開放', ['link', 're']]
    : n ? ['warn', `有 ${n} 則留言要修改`, '改好後上傳新版，再請對方確認', ['ai', 'up', 'link', 'fin']] : ok.length ? ['ok', `${who}已確認 ${lab(v, top1(v).n)}`, '沒有其他意見，就可以定案', ['fin', 'link', 'up']]
    : done ? ['', '留言都處理好了', '上傳新版，再請對方確認', ['up', 'link', 'fin']] : v.status === '修改中' ? ['', '已重新開放', '大家可以再留言，改好後上傳新版', ['up', 'link', 'fin']] : ['', '等對方確認', '把連結傳給要看影片的人', ['link', 'up', 'fin']];
  return el('div.step', {}, el('div', {}, el('h3', { className: c }, h), el('p.mut', {}, t)), el('div.acts', {}, ks.map((k, i) => el(i ? 'button.btn.ghost' : 'button.btn', { type: 'button', onclick: b[k][1] }, b[k][0]))));
}
function video(v) {
  if (!v) return none('找不到這支影片', '可能已經移除', el('a.btn', { href: '#projects' }, '看所有專案'));
  const p = P(v.project), t = top1(v), x = PL.f === t.file ? PL.x : (PL = { f: t.file, x: player(t.file) }).x, old = [...new Set(v.comments.map(c => c.n))].filter(n => n !== t.n).sort((a, b) => b - a); V = x.v;
  const cs = n => v.comments.filter(c => c.n === n).sort((a, b) => a.t - b.t).map(c => el(c.done ? 'article.cm.dn' : 'article.cm', {}, el('header', {}, el('button', { type: 'button', 'aria-label': '跳到 ' + fmt(c.t), onclick: () => { V.currentTime = c.t; $('.player').scrollIntoView({ block: 'nearest' }); } }, el('time', {}, fmt(c.t))), el('b', {}, c.name), el('span.mut', {}, c.edited ? when(c.edited) + ' 編輯過' : when(c.created))), el('p', {}, c.body), c.reply && el('p.re', {}, '回覆：' + c.reply),
    el('div.cb', {}, el('button.btn.ghost', { type: 'button', onclick: e => { e.target.disabled = true; e.target.textContent = '處理中'; act('已處理', { id: c.id, on: !c.done }); } }, c.done ? '改回沒處理' : '標記已處理'), el('button.link', { type: 'button', onclick: () => ask('回覆 ' + c.name, [{ id: 'reply', label: c.body, type: 'textarea', max: 1000, value: c.reply }], '送出回覆', o => save('回覆', { id: c.id, reply: o.reply }, '回覆好了')) }, c.reply ? '改回覆' : '回覆'), el('button.link', { type: 'button', onclick: () => dropNote(c) }, '刪除'), c.done && el('span.ok', {}, '已處理'))));
  const now = cs(t.n), n = openC(v).length;
  return el('div.stage.av', {}, el('div.top', {}, el('p', {}, el('a.link', { href: '#p-' + p.id }, p.name)), el('h2', {}, v.title, el('span', { className: v.status === '修改中' ? 'warn' : v.status === '已定案' ? 'ok' : 'mut' }, `${lab(v, t.n)}，${v.status}`)), step(v)), el('div.vid', {}, x.box),
    el('div.panel', {}, el('h2', {}, '留言', now.length > 0 && el('span.mut', {}, n ? `${now.length} 則，還有 ${n} 則沒處理` : `${now.length} 則都處理好了`)), now.length ? now : el('p.mut', {}, `${lab(v, t.n)} 還沒有留言`), old.map(n => el('details', {}, el('summary', {}, `${lab(v, n)} 的留言，${v.comments.filter(c => c.n === n).length} 則`), cs(n)))),
    el('aside.side', {}, el('div.card.toc', {}, el('header', {}, el('h2', {}, '章節'), el('button.link', { type: 'button', onclick: () => ask('編輯章節', [chField(v, '一行一個，前面寫時間，可以整段貼上')], '儲存', o => save('編輯影片', { id: v.id, title: v.title, chapters: parseCh(o.ch) }, '儲存好了')) }, v.chapters.length ? '編輯' : '新增')), v.chapters.length ? chapters(v.chapters, x.v, t => toast('請在播放器上拉到 ' + fmt(t))) : el('p.mut', {}, '還沒有章節')),
      el('div.card.vers', {}, el('h2', {}, '版本'), v.versions.map((o, i) => el('a', { href: `https://drive.google.com/file/d/${encodeURIComponent(o.file)}/view`, target: '_blank', rel: 'noopener' }, el('b', {}, lab(v, o.n)), el('span', {}, el('u', { textContent: o.name }), el('small', {}, when(o.created) + (i ? '' : '，目前版本')))))),
      el('div.more', {}, el('button.link', { type: 'button', onclick: () => ask('改影片名稱', [{ id: 'title', label: '影片名稱', required: true, max: 80, value: v.title }], '儲存', o => save('編輯影片', { id: v.id, title: o.title, chapters: v.chapters }, '儲存好了')) }, '改影片名稱'), !v.hidden && el('button.link', { type: 'button', onclick: () => ask('下架這支影片', [], '下架', () => save('下架', { id: v.id, on: true }, '影片下架了'), '拿到連結的人會看不到影片，之後可以再重新上架') }, '下架'))));
}
function dropNote(c) { ask('刪除 ' + c.name + ' 的留言', [], '刪除', async () => { await call('刪除留言', { id: c.id }); gone.add(c.id); purge(D.videos); draw(); toast('留言刪除了'); if (!D.videos.some(v => v.id === location.hash.slice(3) && v.comments.length)) load(); }, `${fmt(c.t)}　${c.body}`); }
function notes() {
  const l = D.videos.flatMap(v => v.comments.map(c => ({ ...c, v, p: P(v.project) }))).filter(c => (!filter.p || c.p.id === filter.p) && (!filter.s || !!c.done === (filter.s === 'done'))).sort((a, b) => b.created - a.created);
  const sel = (k, o, n) => el('select', { 'aria-label': n, onchange: e => { filter[k] = e.target.value; draw(); } }, o.map(([a, b]) => el('option', { value: a, selected: filter[k] === a }, b)));
  return [head('修改總表', '所有專案的留言都在這裡', filter.s !== 'done' && aiBtn(D.videos.filter(v => !v.hidden && !P(v.project).archived && (!filter.p || v.project === filter.p))), el('a.btn.ghost', { href: D.sheet, target: '_blank', rel: 'noopener' }, '打開試算表')), el('div.filter', {}, sel('p', [['', '所有專案'], ...D.projects.map(p => [p.id, p.name])], '專案'), sel('s', [['', '全部留言'], ['open', '還沒處理'], ['done', '已處理']], '狀態')),
    l.length ? el('div.scroll', {}, el('table', {}, el('thead', {}, el('tr', {}, ['專案', '影片', '時間點', '意見', '姓名', '狀態', '留言時間'].map(x => el('th', {}, x)))), el('tbody', {}, l.map(c => el('tr', {}, el('td', {}, c.p.name), el('td', {}, el('a.link', { href: '#v-' + c.v.id }, `${c.v.title} ${lab(c.v, c.n)}`)), el('td', {}, fmt(c.t)), el('td', {}, c.body), el('td', {}, c.name), el(c.done ? 'td.ok' : 'td.warn', {}, c.done ? '已處理' : '還沒處理'), el('td', {}, when(c.created), c.edited ? '，已編輯' : '')))))) : none('沒有符合的留言', '換個篩選條件看看')];
}
addEventListener('hashchange', () => { if (D && keep.get('s')) { draw(); scrollTo(0, 0); } });
$('#out').onclick = () => { keep.set('s', ''); D = null; login(); };
keep.get('s') ? load().catch(e => { if (!e.login) $('#m').replaceChildren(none('暫時連不上', e.message, el('button.btn', { type: 'button', onclick: () => location.reload() }, '再試一次'))); }) : login();
setInterval(() => { if (!document.hidden && D && !$('dialog') && !/^#v-/.test(location.hash) && document.activeElement?.tagName !== 'SELECT') load().catch(() => {}); }, 60000);
