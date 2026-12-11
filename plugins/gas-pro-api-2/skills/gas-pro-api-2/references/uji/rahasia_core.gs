const PROPS = PropertiesService.getScriptProperties();
let _PROP_MEMO = null;                                   // dibaca sekali per eksekusi (hemat kuota)
function prop_(key, def) {
  if (!_PROP_MEMO) _PROP_MEMO = PROPS.getProperties();
  const v = _PROP_MEMO[key];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProp_(key, val) { PROPS.setProperty(key, String(val)); if (_PROP_MEMO) _PROP_MEMO[key] = String(val); }
function setProps_(obj) { PROPS.setProperties(obj); if (_PROP_MEMO) Object.keys(obj).forEach(function (k) { _PROP_MEMO[k] = String(obj[k]); }); }
function delProp_(key) { PROPS.deleteProperty(key); if (_PROP_MEMO) delete _PROP_MEMO[key]; }

function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { const s = acak_(n || 16); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }

function hashPass_(pass, salt) {                         // HMAC-SHA256 iteratif (lambat disengaja)
  let h = String(pass);
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {                               // perbandingan waktu-konstan
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }

const SESI_JAM = 12;
function secret_() {
  let s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function signToken_(p) { const body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, ''); return body + '.' + hmac_(body); }
function buatSesi_(email, role, nama, darurat) {
  const now = Date.now();
  return signToken_({ e: email, r: role, n: nama || '', i: now, x: now + SESI_JAM * 3600e3, d: darurat ? 1 : 0 });
}
function verifyToken_(t) {
  try {
    const parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    let b = parts[0]; while (b.length % 4) b += '=';
    const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    const rev = Number(CacheService.getScriptCache().get('rev_' + p.e) || prop_('REV_' + p.e) || 0);
    if (p.i < rev) return null;                          // dicabut ("keluar dari semua perangkat")
    return { email: p.e, role: p.r, nama: p.n || '', exp: p.x, darurat: !!p.d };
  } catch (e) { return null; }
}
function revokeAll_(email) { const t = String(Date.now()); setProp_('REV_' + email, t); CacheService.getScriptCache().put('rev_' + email, t, 21600); }
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua sesi berakhir.'); }

const POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin)/i;
function redaksi_(o, d) {
  d = d || 0;
  if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.map(function (x) { return redaksi_(x, d + 1); });
  const out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], d + 1); });
  return out;
}
// Ringkasan payload untuk Audit_Log bila handler tidak memberi auditDetail sendiri
function ringkasData_(d) { try { const s = JSON.stringify(redaksi_(d || {})); return s.length > 300 ? s.slice(0, 297) + '…' : s; } catch (e) { return ''; } }

function setupRahasia_() {
  secret_();                                             // SESSION_SECRET otomatis bila belum ada
  if (!prop_('EMERGENCY_PASS_HASH')) {
    const sandi = sandiAcak_(16), salt = Utilities.getUuid();
    setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(sandi, salt) });
    Logger.log('🔐 AKSES DARURAT (catat sekarang — hanya tampil sekali, rotasi setelah login pertama)');
    Logger.log('   Nama pengguna : darurat');
    Logger.log('   Kata sandi    : ' + sandi);
  }
}
function resetAksesDarurat() {                           // jalankan manual dari editor bila sandi hilang
  const p = sandiAcak_(16), salt = Utilities.getUuid();
  setProps_({ EMERGENCY_USER: 'darurat', EMERGENCY_SALT: salt, EMERGENCY_PASS_HASH: hashPass_(p, salt) });
  delProp_('DARURAT_KUNCI_SAMPAI'); revokeAll_('darurat');
  Logger.log('🔐 Akses darurat baru → darurat / ' + p);
}
// Di setupAppEnvironment(): cari/buat spreadsheet & folder, lalu
//   setProps_({ SPREADSHEET_ID: ss.getId(), DRIVE_ROOT_FOLDER_ID: root.getId(), FOLDER_…: … });
//   setupRahasia_();
// Opsional: cerminkan HANYA Kelas B ke sheet AppConfig sebagai catatan baca-saja.
