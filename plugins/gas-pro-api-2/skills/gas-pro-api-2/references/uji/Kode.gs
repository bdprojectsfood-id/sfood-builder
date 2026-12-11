// ============================================================
// KODE.GS — GAS-PRO-API-2 (REST + login + peran)
// Helper rahasia (prop_, acak_, hashPass_, samaAman_, buatSesi_,
// verifyToken_, revokeAll_, redaksi_, setupRahasia_) diambil APA ADANYA
// dari skill gas-rahasia-script-properties. Jangan ditulis ulang.
// ============================================================

// ---------- KONFIGURASI ----------
const NAMA_APP = 'Nama Aplikasi';              // ganti sesuai PRD
const VERSI_APP = '1.0.0';
const ROLES = ['admin', 'operator', 'member'];  // peran tetap (ganti sesuai PRD)
const ADM = ['admin'];
const STAF = ['admin', 'operator'];
const SEMUA = ROLES;

const SCHEMA = {
  Pengguna:   ['id', 'username', 'nama', 'role', 'aktif', 'wajib_ganti', 'dibuat', 'login_terakhir'],
  Kredensial: ['id', 'salt', 'hash', 'diubah'],        // TIDAK PERNAH dikirim ke frontend
  Audit_Log:  ['waktu', 'pelaku', 'aksi', 'entitas', 'detail']
};
const POLA_USERNAME = /^[a-z0-9._-]{3,30}$/;
const POLA_NAMA = /^[\p{L}\p{N}][\p{L}\p{N} .,'’-]{0,59}$/u;
const LOGIN_MAKS_GAGAL = 5;
const LOGIN_KUNCI_DETIK = 900;                 // 15 menit
const USER_CACHE_DETIK = 300;

// ---------- RESPONS (envelope) ----------
// { ok, success, data, message }  atau  { ok:false, success:false, error, message, code }
// `success` hanya alias agar kode lama gas-pro-api tetap jalan.
function ok_(data, message) {
  return { ok: true, success: true, data: data === undefined ? null : data, message: message || '' };
}
function fail_(message, extra) {
  const o = { ok: false, success: false, error: message, message: message, code: 'ERROR' };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
function kirim_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- RUTE ----------
// publik:true  → tanpa login | roles:[...] → daftar peran yang boleh (WAJIB; tanpa roles = ditolak)
// write:true   → dijalankan di dalam kunci + idempotensi (reqId)
// audit:true   → tercatat di Audit_Log (payload disamarkan)
// tanpaIdem:true → hasil TIDAK disimpan di cache idempotensi (wajib bila respons memuat rahasia)
// bolehWajibGanti:true → boleh dipanggil saat akun masih wajib ganti kata sandi
const ROUTES = {
  'ping':                { publik: true, get: true, fn: apiPing_ },
  'auth.login':          { publik: true, fn: apiLogin_ },
  'auth.darurat':        { publik: true, fn: apiDarurat_ },
  'auth.me':             { roles: SEMUA, bolehWajibGanti: true, fn: apiMe_ },
  'auth.gantiSandi':     { roles: SEMUA, bolehWajibGanti: true, write: true, tanpaIdem: true, fn: apiGantiSandi_ },
  'auth.keluarSemua':    { roles: SEMUA, bolehWajibGanti: true, fn: apiKeluarSemua_ },
  'pengguna.list':       { roles: ADM, fn: apiPenggunaList_ },
  'pengguna.buat':       { roles: ADM, write: true, audit: true, tanpaIdem: true, fn: apiPenggunaBuat_ },
  'pengguna.ubah':       { roles: ADM, write: true, audit: true, fn: apiPenggunaUbah_ },
  'pengguna.resetSandi': { roles: ADM, write: true, audit: true, tanpaIdem: true, fn: apiPenggunaResetSandi_ }
  // === TAMBAHKAN RUTE APLIKASI DI SINI. Bila fungsinya ada di berkas .gs lain, bungkus agar aman dari urutan muat berkas: ===
  // 'data.list':   { roles: SEMUA, fn: function (c, d) { return apiDataList_(c, d); } },
  // 'data.simpan': { roles: STAF, write: true, audit: true, fn: function (c, d) { return apiDataSimpan_(c, d); } },
};

// ---------- ENTRY POINT ----------
function doGet(e) {
  const action = String((e && e.parameter && e.parameter.action) || 'ping');
  const r = ownRoute_(action);
  if (!r || !r.get || !r.publik) return kirim_(fail_('Aksi tidak dikenal.', { code: 'NOT_FOUND' }));   // GET hanya rute publik
  return kirim_(jalankan_({ action: action, data: {} }));
}

function doPost(e) {
  let body;
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (!raw || raw.length > 200000) return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' }));
    body = JSON.parse(raw);
  } catch (err) { return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' })); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return kirim_(fail_('Permintaan tidak valid.', { code: 'VALIDATION' }));
  return kirim_(jalankan_(body));
}

function ownRoute_(a) { return Object.prototype.hasOwnProperty.call(ROUTES, a) ? ROUTES[a] : null; }

// ---------- DISPATCHER ----------
function jalankan_(body) {
  const action = String(body.action || '');
  const r = ownRoute_(action);
  if (!r) return fail_('Aksi tidak dikenal.', { code: 'NOT_FOUND' });
  const ctx = { action: action, session: null, user: null, reqId: String(body.reqId || '').slice(0, 64), after: [], pelaku: '' };
  try {
    if (!r.publik) {                                       // fail-closed: tanpa roles = ditolak
      ctx.session = verifyToken_(body.token);
      ctx.user = ctx.session ? userDariSesi_(ctx.session) : null;
      if (!ctx.user) return fail_('Sesi berakhir. Silakan masuk lagi.', { code: 'AUTH' });
      if (ctx.user.wajibGanti && !r.bolehWajibGanti) return fail_('Anda harus mengganti kata sandi dulu.', { code: 'MUST_CHANGE_PASSWORD' });
      if (!r.roles || r.roles.indexOf(ctx.user.role) === -1) return fail_('Anda tidak punya akses ke fitur ini.', { code: 'FORBIDDEN' });
    }
    const data = (body.data && typeof body.data === 'object' && !Array.isArray(body.data)) ? body.data : {};
    let out;
    if (!r.write) {
      out = r.fn(ctx, data);
    } else {
      const idemKey = (!r.tanpaIdem && ctx.reqId && ctx.user) ? 'idem_' + ctx.user.username + '_' + ctx.reqId : '';
      out = denganKunci_(function () {
        const c = CacheService.getScriptCache();
        const hit = idemKey && c.get(idemKey);
        if (hit) return JSON.parse(hit);                   // permintaan ulang → hasil sama, tidak dobel
        const o = r.fn(ctx, data);
        if (idemKey && o && o.ok) { const s = JSON.stringify(o); if (s.length < 90000) c.put(idemKey, s, 21600); }
        if (o && o.ok && r.audit) ctx.auditBaru = true;
        return o;
      });
    }
    if (!out || typeof out !== 'object') out = fail_('Terjadi kesalahan di server. Coba lagi.', { code: 'SERVER' });
    const aEnt = out.auditEntitas, aDet = out.auditDetail;
    delete out.auditEntitas; delete out.auditDetail;
    if (ctx.auditBaru) ctx.after.push(function () { audit_(ctx, action, aEnt || action, aDet || ringkasData_(data)); });
    ctx.after.forEach(function (fn) { try { fn(); } catch (e) { console.error('after: ' + e.message); } });   // di luar kunci
    return out;
  } catch (err) {
    console.error('[' + action + '] ' + (err && err.message));   // hanya pesan; tanpa payload
    return fail_('Terjadi kesalahan di server. Coba lagi.', { code: 'SERVER' });
  }
}

function denganKunci_(fn) {
  const lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (e) { return fail_('Server sibuk. Coba lagi sebentar.', { code: 'BUSY' }); }
  try { return fn(); } finally { lock.releaseLock(); }
}

// ---------- VALIDASI ----------
function ringkasData_(d) { try { const s = JSON.stringify(redaksi_(d || {})); return s.length > 300 ? s.slice(0, 297) + '…' : s; } catch (e) { return ''; } }
function teks_(v, maks) { return String(v === undefined || v === null ? '' : v).trim().slice(0, maks || 200); }
// Untuk teks bebas dari pengguna yang ditulis ke sheet DATA APLIKASI (bukan 3 sheet di atas, yang berformat teks biasa)
function cleanCell_(v) { return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }
function cekKekuatanSandi_(sandi, username) {
  if (sandi.length < 10) return 'Kata sandi minimal 10 karakter.';
  if (sandi.length > 200) return 'Kata sandi terlalu panjang.';
  if (!/[A-Za-z]/.test(sandi) || !/\d/.test(sandi)) return 'Kata sandi harus berisi huruf dan angka.';
  if (username && sandi.toLowerCase().indexOf(String(username).toLowerCase()) !== -1) return 'Kata sandi tidak boleh memuat ID masuk.';
  return '';
}

// ---------- DATA (Sheets) ----------
const DB = {
  sheet: function (n) { return SpreadsheetApp.openById(prop_('SPREADSHEET_ID')).getSheetByName(n); },
  all: function (n) {
    const v = this.sheet(n).getDataRange().getValues(); if (v.length < 2) return [];
    const h = v[0];
    return v.slice(1).map(function (r) { const o = {}; h.forEach(function (k, j) { o[k] = r[j] === null || r[j] === undefined ? '' : String(r[j]); }); return o; });
  },
  append: function (n, obj) {                               // appendRow = atomik; kolom berformat teks (lihat setup)
    const s = this.sheet(n), h = SCHEMA[n];
    s.appendRow(h.map(function (k) { return obj[k] === undefined ? '' : obj[k]; }));
  },
  patchById: function (n, id, obj) {                        // cari baris segar berdasar id (kolom A), bukan nomor baris lama
    const s = this.sheet(n), h = SCHEMA[n], last = s.getLastRow();
    if (last < 2) return false;
    const ids = s.getRange(1, 1, last, 1).getValues();
    for (let i = 1; i < ids.length; i++) {
      if (String(ids[i][0]) === String(id)) {
        Object.keys(obj).forEach(function (k) { const j = h.indexOf(k); if (j > -1) s.getRange(i + 1, j + 1).setValue(String(obj[k])); });
        return true;
      }
    }
    return false;
  }
};

// ---------- AUDIT ----------
function audit_(ctx, aksi, entitas, detail) {
  try {
    DB.append('Audit_Log', { waktu: new Date().toISOString(), pelaku: (ctx.user && ctx.user.username) || ctx.pelaku || '-', aksi: aksi, entitas: entitas || '', detail: String(detail || '').slice(0, 300) });
  } catch (e) { console.error('audit gagal: ' + e.message); }   // audit tidak boleh menggagalkan aksi
}

// ---------- PENGGUNA & KREDENSIAL ----------
function cariUser_(username) {
  username = String(username || '').toLowerCase();
  if (!POLA_USERNAME.test(username)) return null;
  const c = CacheService.getScriptCache(), k = 'usr_' + username, hit = c.get(k);
  if (hit) return hit === '-' ? null : JSON.parse(hit);
  const u = DB.all('Pengguna').filter(function (x) { return x.username === username; })[0] || null;
  c.put(k, u ? JSON.stringify(u) : '-', USER_CACHE_DETIK);
  return u;
}
function hapusCacheUser_(username) { CacheService.getScriptCache().remove('usr_' + String(username).toLowerCase()); }

// Pengguna pada sesi HARUS masih ada, aktif, dan perannya sama dengan di token
function userDariSesi_(sesi) {
  if (sesi.darurat) return sesi.email === 'darurat' ? { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', role: 'admin', wajibGanti: false, darurat: true } : null;
  const u = cariUser_(sesi.email);
  if (!u || u.aktif !== 'Y' || u.role !== sesi.role) return null;
  return { id: u.id, username: u.username, nama: u.nama, role: u.role, wajibGanti: u.wajib_ganti === 'Y', darurat: false };
}
function publik_(u) {
  return { id: u.id, username: u.username, nama: u.nama, role: u.role, aktif: u.aktif === 'Y', wajibGanti: u.wajib_ganti === 'Y', dibuat: u.dibuat, loginTerakhir: u.login_terakhir };
}

function pepper_() {
  const p = prop_('PASSWORD_PEPPER');
  if (!p) throw new Error('PASSWORD_PEPPER belum ada. Jalankan setupAppEnvironment().');   // gagal tertutup
  return p;
}
// Hash sandi = hashPass_ (iteratif) dengan salt + PEPPER rahasia. Isi sheet Kredensial tidak berguna tanpa PEPPER.
function hashSandi_(sandi, salt) { return 'h1$' + hashPass_(sandi, salt + pepper_()); }
function saltBaru_() { return 's' + Utilities.getUuid().replace(/-/g, ''); }
function kredensialDari_(id) { return DB.all('Kredensial').filter(function (x) { return x.id === id; })[0] || null; }

// Pembatas percobaan per ID masuk (GAS tidak memberi IP klien, jadi pembatasan hanya per akun)
function sedangDikunci_(username) { return !!CacheService.getScriptCache().get('lk_' + username); }
function catatGagal_(username, ctx) {                       // true bila akun baru saja terkunci
  const c = CacheService.getScriptCache(), n = Number(c.get('lf_' + username) || 0) + 1;
  c.put('lf_' + username, String(n), LOGIN_KUNCI_DETIK);
  Utilities.sleep(400);
  if (n >= LOGIN_MAKS_GAGAL) {
    c.put('lk_' + username, '1', LOGIN_KUNCI_DETIK); c.remove('lf_' + username);
    ctx.pelaku = username; audit_(ctx, 'AKUN_DIKUNCI', 'Keamanan', 'Terlalu banyak percobaan gagal');
    return true;
  }
  return false;
}
function bersihGagal_(username) { const c = CacheService.getScriptCache(); c.remove('lf_' + username); c.remove('lk_' + username); }

// ---------- API: AUTH ----------
function apiPing_() { return ok_({ app: NAMA_APP, versi: VERSI_APP }); }

function apiLogin_(ctx, d) {
  const username = teks_(d.username, 40).toLowerCase(), sandi = String(d.sandi || '').slice(0, 200);
  const formatOk = POLA_USERNAME.test(username);
  if (formatOk && sedangDikunci_(username)) return fail_('Akun dikunci sementara karena terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
  const u = formatOk ? cariUser_(username) : null;
  const kred = u ? kredensialDari_(u.id) : null;
  const hitung = hashSandi_(sandi, kred ? kred.salt : 'sTIDAKADA');   // selalu dihitung → waktu tidak membocorkan "ID ada/tidak"
  const benar = !!(u && kred && u.aktif === 'Y' && samaAman_(hitung, kred.hash));
  if (!benar) {
    if (formatOk && catatGagal_(username, ctx)) return fail_('Akun dikunci sementara karena terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
    return fail_('ID masuk atau kata sandi salah.', { code: 'BAD_LOGIN' });   // pesan sama untuk semua sebab
  }
  bersihGagal_(username);
  ctx.pelaku = username; ctx.after.push(function () { DB.patchById('Pengguna', u.id, { login_terakhir: new Date().toISOString() }); audit_(ctx, 'LOGIN', 'Sesi', ''); });
  return ok_({ token: buatSesi_(u.username, u.role, u.nama, false), exp: Date.now() + SESI_JAM * 3600e3, me: publik_(u) });
}

function apiDarurat_(ctx, d) {                              // pola gas-rahasia-script-properties §5, peran = admin
  const c = CacheService.getScriptCache(), kunci = Number(prop_('DARURAT_KUNCI_SAMPAI') || 0);
  if (kunci > Date.now()) return fail_('Akses darurat dikunci sementara.', { code: 'LOCKED' });
  const user = prop_('EMERGENCY_USER'), hash = prop_('EMERGENCY_PASS_HASH'), salt = prop_('EMERGENCY_SALT');
  if (!user || !hash || !salt) return fail_('Akses darurat belum dikonfigurasi.', { code: 'ERROR' });
  const benar = samaAman_(String(d.username || ''), user) && samaAman_(hashPass_(String(d.password || ''), salt), hash);
  if (!benar) {
    const n = Number(c.get('darurat_gagal') || 0) + 1; c.put('darurat_gagal', String(n), 900);
    if (n >= LOGIN_MAKS_GAGAL) { setProp_('DARURAT_KUNCI_SAMPAI', String(Date.now() + 15 * 60000)); c.remove('darurat_gagal'); }
    ctx.pelaku = 'darurat'; audit_(ctx, 'LOGIN_DARURAT_GAGAL', 'Keamanan', 'Percobaan ke-' + n);
    Utilities.sleep(600);
    return fail_('Nama pengguna atau kata sandi salah.', { code: 'BAD_LOGIN' });
  }
  c.remove('darurat_gagal');
  ctx.pelaku = 'darurat'; audit_(ctx, 'LOGIN_DARURAT', 'Keamanan', 'Akses darurat dipakai');
  const me = { id: 'darurat', username: 'darurat', nama: 'Akses Darurat', role: 'admin', aktif: true, wajibGanti: false };
  return ok_({ token: buatSesi_('darurat', 'admin', 'Akses Darurat', true), exp: Date.now() + SESI_JAM * 3600e3, me: me });
}

function apiMe_(ctx) { return ok_({ username: ctx.user.username, nama: ctx.user.nama, role: ctx.user.role, wajibGanti: ctx.user.wajibGanti }); }

function apiKeluarSemua_(ctx) {
  if (ctx.user.darurat) return fail_('Sesi darurat dicabut lewat rotasi kredensial darurat.');
  revokeAll_(ctx.user.username);
  ctx.after.push(function () { audit_(ctx, 'KELUAR_SEMUA', 'Sesi', ''); });
  return ok_(null, 'Semua perangkat sudah dikeluarkan.');
}

function apiGantiSandi_(ctx, d) {
  if (ctx.user.darurat) return fail_('Akun darurat tidak punya kata sandi di sini. Rotasi lewat resetAksesDarurat().');
  const u = ctx.user, lama = String(d.sandiLama || ''), baru = String(d.sandiBaru || '');
  if (sedangDikunci_(u.username)) return fail_('Terlalu banyak percobaan. Coba lagi ±15 menit.', { code: 'LOCKED' });
  const kred = kredensialDari_(u.id);
  if (!kred || !samaAman_(hashSandi_(lama, kred.salt), kred.hash)) { catatGagal_(u.username, ctx); return fail_('Kata sandi lama salah.', { code: 'BAD_LOGIN' }); }
  const msg = cekKekuatanSandi_(baru, u.username); if (msg) return fail_(msg, { code: 'VALIDATION' });
  if (baru === lama) return fail_('Kata sandi baru harus berbeda dari yang lama.', { code: 'VALIDATION' });
  const salt = saltBaru_();
  DB.patchById('Kredensial', u.id, { salt: salt, hash: hashSandi_(baru, salt), diubah: new Date().toISOString() });
  DB.patchById('Pengguna', u.id, { wajib_ganti: 'N' });
  hapusCacheUser_(u.username); bersihGagal_(u.username);
  revokeAll_(u.username);                                   // semua token lama mati...
  ctx.pelaku = u.username; ctx.after.push(function () { audit_(ctx, 'GANTI_SANDI', 'Sesi', ''); });
  const p = cariUser_(u.username);                          // ...lalu terbitkan token baru
  return ok_({ token: buatSesi_(p.username, p.role, p.nama, false), exp: Date.now() + SESI_JAM * 3600e3, me: publik_(p) }, 'Kata sandi diganti.');
}

// ---------- API: PENGGUNA (admin) ----------
function apiPenggunaList_() {
  return ok_(DB.all('Pengguna').map(publik_));
}

function apiPenggunaBuat_(ctx, d) {
  const username = teks_(d.username, 40).toLowerCase(), nama = teks_(d.nama, 80), role = teks_(d.role, 20);
  if (!POLA_USERNAME.test(username) || username === 'darurat') return fail_('ID masuk harus 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.', { code: 'VALIDATION' });
  if (!POLA_NAMA.test(nama)) return fail_('Nama tidak valid (maks. 60 karakter, tanpa simbol di awal).', { code: 'VALIDATION' });
  if (ROLES.indexOf(role) === -1) return fail_('Peran tidak dikenal.', { code: 'VALIDATION' });
  if (DB.all('Pengguna').some(function (x) { return x.username === username; })) return fail_('ID masuk sudah dipakai.', { code: 'VALIDATION' });
  const id = 'U' + acak_(8, 'abcdefghjkmnpqrstuvwxyz23456789'), sandi = sandiAcak_(12), salt = saltBaru_(), now = new Date().toISOString();
  DB.append('Pengguna', { id: id, username: username, nama: nama, role: role, aktif: 'Y', wajib_ganti: 'Y', dibuat: now, login_terakhir: '' });
  DB.append('Kredensial', { id: id, salt: salt, hash: hashSandi_(sandi, salt), diubah: now });
  hapusCacheUser_(username);
  const res = ok_({ id: id, username: username, role: role, sandiSementara: sandi }, 'Pengguna dibuat. Sampaikan kata sandi sementara secara aman; hanya tampil sekali.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'dibuat: ' + username + ' (' + role + ')';
  return res;
}

function jumlahAdminAktif_(kecualiId) {
  return DB.all('Pengguna').filter(function (x) { return x.role === 'admin' && x.aktif === 'Y' && x.id !== kecualiId; }).length;
}

function apiPenggunaUbah_(ctx, d) {
  const id = teks_(d.id, 20), target = DB.all('Pengguna').filter(function (x) { return x.id === id; })[0];
  if (!target) return fail_('Pengguna tidak ditemukan.', { code: 'NOT_FOUND' });
  const patch = {};
  if (d.nama !== undefined) { const n = teks_(d.nama, 80); if (!POLA_NAMA.test(n)) return fail_('Nama tidak valid.', { code: 'VALIDATION' }); patch.nama = n; }
  if (d.role !== undefined) { const r = teks_(d.role, 20); if (ROLES.indexOf(r) === -1) return fail_('Peran tidak dikenal.', { code: 'VALIDATION' }); patch.role = r; }
  if (d.aktif !== undefined) patch.aktif = (d.aktif === true || d.aktif === 'Y') ? 'Y' : 'N';
  if (!Object.keys(patch).length) return fail_('Tidak ada perubahan.', { code: 'VALIDATION' });
  const ubahHak = (patch.role !== undefined && patch.role !== target.role) || (patch.aktif !== undefined && patch.aktif !== target.aktif);
  if (ubahHak && target.id === ctx.user.id) return fail_('Anda tidak boleh mengubah peran atau status akun sendiri.', { code: 'FORBIDDEN' });
  const jadiBukanAdmin = target.role === 'admin' && target.aktif === 'Y' && ((patch.role && patch.role !== 'admin') || patch.aktif === 'N');
  if (jadiBukanAdmin && jumlahAdminAktif_(target.id) === 0) return fail_('Tidak boleh: ini admin aktif terakhir.', { code: 'FORBIDDEN' });
  DB.patchById('Pengguna', id, patch);
  hapusCacheUser_(target.username);
  if (ubahHak) revokeAll_(target.username);                 // peran/status berubah → sesi lama mati
  const res = ok_({ id: id }, 'Pengguna diperbarui.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'ubah: ' + ringkasData_(patch);
  return res;
}

function apiPenggunaResetSandi_(ctx, d) {
  const id = teks_(d.id, 20), target = DB.all('Pengguna').filter(function (x) { return x.id === id; })[0];
  if (!target) return fail_('Pengguna tidak ditemukan.', { code: 'NOT_FOUND' });
  const sandi = sandiAcak_(12), salt = saltBaru_();
  DB.patchById('Kredensial', id, { salt: salt, hash: hashSandi_(sandi, salt), diubah: new Date().toISOString() });
  DB.patchById('Pengguna', id, { wajib_ganti: 'Y' });
  hapusCacheUser_(target.username); bersihGagal_(target.username); revokeAll_(target.username);
  const res = ok_({ username: target.username, sandiSementara: sandi }, 'Kata sandi sementara dibuat. Hanya tampil sekali.');
  res.auditEntitas = 'Pengguna:' + id; res.auditDetail = 'reset sandi: ' + target.username;
  return res;
}

// ---------- SETUP (aman dijalankan ulang) ----------
function setupAppEnvironment() {
  let ss, baru = false;
  const sid = prop_('SPREADSHEET_ID');
  if (sid) ss = SpreadsheetApp.openById(sid);
  else { ss = SpreadsheetApp.create('Database — ' + NAMA_APP); setProp_('SPREADSHEET_ID', ss.getId()); baru = true; }
  const bawaan = ss.getSheets()[0];
  Object.keys(SCHEMA).forEach(function (n) {
    let s = ss.getSheetByName(n);
    if (!s) { s = ss.insertSheet(n); s.appendRow(SCHEMA[n]); s.setFrozenRows(1); }
    s.getRange('A:' + String.fromCharCode(64 + SCHEMA[n].length)).setNumberFormat('@');   // seluruh kolom (termasuk baris baru) = teks biasa
  });
  if (baru && bawaan && !SCHEMA[bawaan.getName()]) ss.deleteSheet(bawaan);
  setupRahasia_();                                          // SESSION_SECRET + akses darurat (tidak menimpa yang ada)
  if (!prop_('PASSWORD_PEPPER')) setProp_('PASSWORD_PEPPER', acak_(64));   // JANGAN dirotasi: semua sandi jadi tidak valid
  if (!DB.all('Pengguna').length) {
    const sandi = sandiAcak_(14), salt = saltBaru_(), id = 'U' + acak_(8, 'abcdefghjkmnpqrstuvwxyz23456789'), now = new Date().toISOString();
    DB.append('Pengguna', { id: id, username: 'admin', nama: 'Administrator', role: 'admin', aktif: 'Y', wajib_ganti: 'Y', dibuat: now, login_terakhir: '' });
    DB.append('Kredensial', { id: id, salt: salt, hash: hashSandi_(sandi, salt), diubah: now });
    Logger.log('🔐 ADMIN PERTAMA (catat sekarang — hanya tampil sekali, wajib diganti saat login pertama)');
    Logger.log('   ID masuk   : admin');
    Logger.log('   Kata sandi : ' + sandi);
  }
  Logger.log('✅ Setup selesai. Spreadsheet: ' + ss.getUrl());
}
