/* =========================================================
   API + NOTIFIKASI + NAVIGASI
   Semua panggilan ke Apps Script melalui callApi sahaja:
   POST, Content-Type text/plain (tiada preflight / CORS).
   ========================================================= */

async function callApi(action, payload) {
  try {
    const res = await fetch(CONFIG.WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action }, payload || {}))
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } catch (err) {
    console.error('callApi', action, err);
    return { ok: false, message: 'Gagal sambungan ke pelayan. Sila cuba lagi.' };
  }
}

const notify = {
  ok:   (msg, title) => iziToast.success({ title: title || 'Berjaya', message: msg, position: 'topRight', timeout: 4000 }),
  err:  (msg, title) => iziToast.error({ title: title || 'Ralat', message: msg, position: 'topRight', timeout: 6000 }),
  info: (msg, title) => iziToast.info({ title: title || 'Makluman', message: msg, position: 'topRight', timeout: 4000 })
};

/* Elak teks pengguna dibaca sebagai HTML */
function esc(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function setBusy(btn, busy, label) {
  if (!btn) return;
  if (busy) {
    btn.dataset.html = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="loader" style="width:16px;height:16px;border-width:2px"></span> ' + (label || 'Sila tunggu...');
  } else {
    btn.disabled = false;
    if (btn.dataset.html) btn.innerHTML = btn.dataset.html;
  }
}

/* ---------- Navigasi paparan ---------- */
const VIEWS = ['intro', 'manual', 'borang', 'login', 'admin'];

function showView(name) {
  if (name === 'admin' && !Session.get()) name = 'login';
  VIEWS.forEach(v => document.getElementById('view-' + v).classList.toggle('hidden', v !== name));
  const navKey = (name === 'login') ? 'admin' : name;
  document.querySelectorAll('.nav-link').forEach(b => b.classList.toggle('active', b.dataset.view === navKey));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (name === 'admin' && typeof Admin !== 'undefined') Admin.open();
}

/* ---------- Sesi log masuk ---------- */
const Session = {
  get() {
    try { return JSON.parse(sessionStorage.getItem('permit_sesi') || 'null'); } catch (e) { return null; }
  },
  set(s) { sessionStorage.setItem('permit_sesi', JSON.stringify(s)); },
  clear() { sessionStorage.removeItem('permit_sesi'); }
};

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-link').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
  document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => showView(b.dataset.go)));
  showView('intro');
});
