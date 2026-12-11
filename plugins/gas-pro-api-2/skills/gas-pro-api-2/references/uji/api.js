// js/config.js — satu-satunya nilai di frontend (URL /exec bukan rahasia)
window.APP_CONFIG = { GAS_URL: 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOYMENT/exec' };

// js/api.js — klien API: token di body POST, reqId untuk aksi tulis, retry aman
(function () {
  const KUNCI = 'app_sesi';

  // Escape HTML — WAJIB untuk setiap data dari server yang dimasukkan ke innerHTML
  window.esc = function (s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"'`]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c];
    });
  };

  // Sesi: token berumur pendek & bisa dicabut server, jadi boleh di localStorage
  window.Sesi = {
    get: function () {
      try { const s = JSON.parse(localStorage.getItem(KUNCI) || 'null'); return s && s.token && s.exp > Date.now() ? s : null; } catch (e) { return null; }
    },
    set: function (data) { try { localStorage.setItem(KUNCI, JSON.stringify({ token: data.token, exp: data.exp, me: data.me })); } catch (e) {} },
    hapus: function () { try { localStorage.removeItem(KUNCI); } catch (e) {} }
  };

  function reqId_() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2); }
  function tidur_(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // api('pengguna.list')  |  api('data.simpan', {...}, { write: true })
  window.api = async function (action, data, opt) {
    opt = opt || {};
    const url = (window.APP_CONFIG || {}).GAS_URL || '';
    if (!url || /GANTI|XXXX/.test(url)) return { ok: false, code: 'CONFIG', error: 'Konfigurasi belum lengkap (GAS_URL).' };
    const reqId = opt.write ? reqId_() : '';              // sama untuk semua percobaan ulang → server tidak menggandakan
    const maks = opt.write ? 3 : 1;
    let out = null;
    for (let i = 0; i < maks; i++) {
      const s = window.Sesi.get();
      const ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, opt.timeout || 30000);
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // bukan application/json → tanpa preflight CORS
          body: JSON.stringify({ action: action, data: data || {}, token: s ? s.token : '', reqId: reqId }),
          signal: ctl.signal
        });
        out = await res.json();
        clearTimeout(timer);
        break;
      } catch (e) {
        clearTimeout(timer);
        out = { ok: false, code: 'NETWORK', error: e && e.name === 'AbortError' ? 'Koneksi lambat. Coba lagi.' : 'Tidak bisa terhubung ke server.' };
        if (i < maks - 1) await tidur_(600 * (i + 1));
      }
    }
    if (out && out.code === 'AUTH') { window.Sesi.hapus(); window.dispatchEvent(new Event('sesi-berakhir')); }
    if (out && out.code === 'MUST_CHANGE_PASSWORD') window.dispatchEvent(new Event('wajib-ganti-sandi'));
    return out;
  };

  // Menu per peran — HANYA kosmetik. Penjaga sebenarnya ada di server (roles pada ROUTES).
  window.menuUntuk = function (menu, role) { return menu.filter(function (m) { return !m.roles || m.roles.indexOf(role) !== -1; }); };
})();
