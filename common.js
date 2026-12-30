// 兩個頁面共用的小工具
const $ = s => document.querySelector(s);
// 中文和英文、數字之間空半格；只影響顯示，存的內容和編輯框裡的字都不變
const sp = s => String(s).replace(/([\u3400-\u9fff])(?=[A-Za-z0-9])/g, '$1 ').replace(/([A-Za-z0-9%])(?=[\u3400-\u9fff])/g, '$1 ');
const el = (tag, p = {}, ...kids) => { // 內容一律當純文字放入，不會被當成程式碼
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const [k, v] of Object.entries(p)) if (v != null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(9).filter(x => x != null && x !== false).map(x => x instanceof Node ? x : sp(x))); return e;
};
// 版本號照檔名最後的 v8 顯示，和本機檔案一致；檔名沒寫就用上傳順序，重複的後面加 -2
const VER = /(^|[^A-Za-z0-9])[_\s-]*v(\d+(?:\.\d+)?)$/i, bare = f => String(f || '').replace(/\.[A-Za-z0-9]{2,4}$/, '').trim();
const lab = (v, n) => { const b = x => VER.exec(bare(x.name))?.[2] || String(x.n), x = v.versions.find(x => x.n === n); if (!x) return 'v' + n; const k = v.versions.filter(y => y.n < n && b(y) === b(x)).length; return 'v' + b(x) + (k ? '-' + (k + 1) : ''); };
const fmt = t => { t = Math.floor(t || 0); const p = x => String(x).padStart(2, '0'); return (t >= 3600 ? Math.floor(t / 3600) + ':' : '') + p(Math.floor(t / 60) % 60) + ':' + p(t % 60); };
const parseTime = s => { s = String(s).trim().replace(/：/g, ':'); if (/^\d{3,4}$/.test(s)) s = s.slice(0, -2) + ':' + s.slice(-2); if (!/^\d+(:\d{1,2}){0,2}$/.test(s)) return NaN; return s.split(':').reduce((a, b) => a * 60 + +b, 0); };
const when = ms => { const d = new Date(ms), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), k = Math.round((day(n) - day(d)) / 864e5), h = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); return (k === 0 ? '今天 ' : k === 1 ? '昨天 ' : `${d.getMonth() + 1} 月 ${d.getDate()} 日 `) + h; };
const dueText = s => { if (!s) return ''; const [, m, d] = s.split('-'); return `${+m} 月 ${+d} 日`; };
const keep = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch {} } };
async function api(a, d = {}) {
  let r; try { r = await (await fetch(CONFIG.API, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a, ...d }), redirect: 'follow' })).json(); } catch { throw new Error('連線失敗，請檢查網路後再試一次'); }
  if (r.error) throw Object.assign(new Error(r.error), { login: r.login }); return r;
}
const poster = (f, w = 960) => CONFIG.POSTER ? CONFIG.POSTER + f : `https://drive.google.com/thumbnail?id=${encodeURIComponent(f)}&sz=w${w}`;
const cover = (f, cls = 'cover') => { const b = el('span.' + cls); if (f) { const i = el('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer', onerror: () => i.remove() }); i.src = poster(f); b.append(i); } return b; };
function player(file, onfail) { // 官方 API 直接播放；播不了就改用雲端硬碟自己的播放器
  const box = el('div.player'), v = el('video', { controls: true, playsInline: true, preload: 'metadata' });
  v.poster = poster(file, 1600); v.src = CONFIG.MEDIA ? CONFIG.MEDIA + file : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file)}?alt=media&key=${CONFIG.KEY}`;
  v.addEventListener('error', () => { box.replaceChildren(el('iframe', { src: `https://drive.google.com/file/d/${encodeURIComponent(file)}/preview`, allow: 'fullscreen', title: '影片' })); onfail?.(); }, { once: true });
  box.append(v); return { box, v };
}
function chapters(l, v, noplay) { // 章節目錄：點了就從那一章開始播；目前那一章會反黑，真的在播才寫「播放中」
  const go = t => { if (v.error || !v.isConnected || isNaN(v.duration) && v.networkState === 3) return noplay?.(t); v.currentTime = t; v.play().catch(() => {}); };
  const b = l.map(c => el('button', { type: 'button', onclick: () => go(c.t) }, el('small', {}, fmt(c.t)), el('b', {}, c.name), el('em', {}, '播放中')));
  const box = el('div.chaps', {}, b), mark = () => { const k = l.findLastIndex(c => c.t <= v.currentTime + .05); box.classList.toggle('playing', !v.paused && !v.ended); b.forEach((x, i) => { x.classList.toggle('on', i === k); i === k ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'); }); };
  ['timeupdate', 'seeking', 'play', 'pause', 'ended'].forEach(e => v.addEventListener(e, mark)); mark(); return box;
}
let toastT; function toast(m) { let t = $('#toast'); if (!t) document.body.append(t = el('div', { id: 'toast', role: 'status' })); t.textContent = sp(m); t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3200); }
async function copy(s, m) { try { await navigator.clipboard.writeText(s); toast(m); } catch { ask('請複製這段文字', [{ id: 'c', label: '內容', type: 'textarea', rows: 8, value: s }], '關閉', async () => {}); } }
const gone = new Set(), purge = vs => vs.forEach(v => { v.comments = v.comments.filter(c => !gone.has(c.id)); }); // 剛刪掉的留言先從畫面拿掉，不用等重新讀取
function ask(title, fields, ok, done, note) { // 共用的對話視窗；done 的第二個參數可以更新按鈕文字，關掉視窗時會通知取消
  const d = el('dialog'), stop = new AbortController(), err = el('p.err', { role: 'alert' }), go = el('button.btn', { type: 'submit' }, ok);
  const f = el('form', { onsubmit: async e => { e.preventDefault(); const o = {}; for (const x of fields) { const i = f.querySelector('#d-' + x.id); o[x.id] = x.type === 'checkbox' ? i.checked : x.type === 'file' ? i.files[0] : i.value; } go.disabled = true; go.textContent = /刪除|儲存|送出/.test(ok) ? /刪除|儲存|送出/.exec(ok)[0] + '中' : '處理中'; err.textContent = ''; try { await done(o, { say: m => go.textContent = m, signal: stop.signal }); d.close(); } catch (x) { err.textContent = sp(x.message); } go.textContent = ok; go.disabled = false; } },
    el('h2', {}, title), note && el('p.mut', {}, note),
    fields.map(x => { const a = { id: 'd-' + x.id, required: x.required, placeholder: x.placeholder || '', maxLength: x.max || 5000 };
      const i = x.type === 'textarea' ? el('textarea', { ...a, rows: x.rows || 5 }) : x.type === 'select' ? el('select', { id: a.id }, x.options.map(([v, n]) => el('option', { value: v }, n))) : el('input', x.type === 'checkbox' ? { id: a.id, type: 'checkbox' } : { ...a, type: x.type || 'text', ...(x.accept && { accept: x.accept }), onchange: x.change && (e => x.change(e.target, f)) });
      if (x.type === 'checkbox') i.checked = !!x.value; else if (x.value != null) i.value = x.value; return x.type === 'checkbox' ? el('label.check', {}, i, x.label) : el('label', {}, x.label, i); }),
    err, el('div.acts', {}, el('button.btn.ghost', { type: 'button', onclick: () => d.close() }, '取消'), go));
  d.append(f); d.addEventListener('close', () => { stop.abort(); d.remove(); }); document.body.append(d); d.showModal(); return d;
}
