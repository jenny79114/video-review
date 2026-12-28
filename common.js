// 兩個頁面共用的小工具
const $ = s => document.querySelector(s);
const el = (tag, p = {}, ...kids) => { // 內容一律當純文字放入，不會被當成程式碼
  const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' ');
  for (const [k, v] of Object.entries(p)) if (v != null && v !== false) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat(9).filter(x => x != null && x !== false)); return e;
};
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
function numbered(l) { // 從章節名稱認出編號：一、 1. 第一章；全部都沒編號就照順序編
  const D = '一二三四五六七八九', cn = s => /^\d+$/.test(s) ? +s : s.includes('十') ? (s[0] === '十' ? 1 : D.indexOf(s[0]) + 1) * 10 + (s.endsWith('十') ? 0 : D.indexOf(s.at(-1)) + 1) : D.indexOf(s) + 1;
  const N = '([一二三四五六七八九]?十[一二三四五六七八九]?|[一二三四五六七八九]|\\d{1,2})', A = new RegExp(`^第\\s*${N}\\s*[章節課集段][\\s、：:.．｜|-]*(.*)$`), B = new RegExp(`^${N}\\s*(?:[、．)）：:]|\\.(?!\\d))\\s*(.+)$`), C = /^([一二三四五六七八九十]{1,3})\s+(.+)$/;
  const r = l.map(c => { const m = A.exec(c.name) || B.exec(c.name) || C.exec(c.name); return { t: c.t, no: m ? cn(m[1]) : 0, name: m && m[2] || c.name }; });
  return r.some(x => x.no) ? r : r.map((x, i) => ({ ...x, no: i + 1 }));
}
function chapters(list, seek) { // 章節目錄；mark(秒) 標出正在播的那一章
  const l = numbered(list), b = l.map(c => el('button', { type: 'button', onclick: () => seek(c.t) }, el('i', { ariaHidden: 'true' }, c.no || el('s')), el('span', {}, el('b', {}, c.name), el('small', {}, fmt(c.t))), el('em', {}, '播放中')));
  const box = el('div.chaps', { style: `--rows:${Math.ceil(l.length / 2)}` }, b); return { box, mark: t => { const k = l.findLastIndex(c => c.t <= t + .05); b.forEach((x, i) => { x.classList.toggle('on', i === k); i === k ? x.setAttribute('aria-current', 'true') : x.removeAttribute('aria-current'); }); } };
}
let toastT; function toast(m) { let t = $('#toast'); if (!t) document.body.append(t = el('div', { id: 'toast', role: 'status' })); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 3200); }
async function copy(s, m) { try { await navigator.clipboard.writeText(s); toast(m); } catch { ask('請複製這段文字', [{ id: 'c', label: '內容', type: 'textarea', rows: 8, value: s }], '關閉', async () => {}); } }
function ask(title, fields, ok, done, note) { // 共用的對話視窗；done 的第二個參數可以更新按鈕文字，關掉視窗時會通知取消
  const d = el('dialog'), stop = new AbortController(), err = el('p.err', { role: 'alert' }), go = el('button.btn', { type: 'submit' }, ok);
  const f = el('form', { onsubmit: async e => { e.preventDefault(); const o = {}; for (const x of fields) { const i = f.querySelector('#d-' + x.id); o[x.id] = x.type === 'checkbox' ? i.checked : x.type === 'file' ? i.files[0] : i.value; } go.disabled = true; err.textContent = ''; try { await done(o, { say: m => go.textContent = m, signal: stop.signal }); d.close(); } catch (x) { err.textContent = x.message; } go.textContent = ok; go.disabled = false; } },
    el('h2', {}, title), note && el('p.mut', {}, note),
    fields.map(x => { const a = { id: 'd-' + x.id, required: x.required, placeholder: x.placeholder || '', maxLength: x.max || 5000 };
      const i = x.type === 'textarea' ? el('textarea', { ...a, rows: x.rows || 5 }) : x.type === 'select' ? el('select', { id: a.id }, x.options.map(([v, n]) => el('option', { value: v }, n))) : el('input', x.type === 'checkbox' ? { id: a.id, type: 'checkbox' } : { ...a, type: x.type || 'text', ...(x.accept && { accept: x.accept }), onchange: x.change && (e => x.change(e.target, f)) });
      if (x.type === 'checkbox') i.checked = !!x.value; else if (x.value != null) i.value = x.value; return x.type === 'checkbox' ? el('label.check', {}, i, x.label) : el('label', {}, x.label, i); }),
    err, el('div.acts', {}, el('button.btn.ghost', { type: 'button', onclick: () => d.close() }, '取消'), go));
  d.append(f); d.addEventListener('close', () => { stop.abort(); d.remove(); }); document.body.append(d); d.showModal(); return d;
}
