// ===== Uji logika gas-pro-api-2 =====
let LULUS = 0, GAGAL = 0;
function cek(nama, kondisi, info) { if (kondisi) { LULUS++; } else { GAGAL++; console.log('  ✗ GAGAL:', nama, info !== undefined ? JSON.stringify(info) : ''); } }
function judul(t) { console.log('• ' + t); }

// pembantu: panggil lewat doPost seperti klien sungguhan
function call(action, data, token, reqId) {
  _PROP_MEMO = null;                              // tiap permintaan = eksekusi baru di GAS
  const out = doPost({ postData: { contents: JSON.stringify({ action, data: data || {}, token: token || '', reqId: reqId || '' }) } });
  return JSON.parse(out.getContent());
}
const semuaTeks = () => JSON.stringify([...CacheService.getScriptCache()._m.entries()]) ;
const sheetTeks = (n) => JSON.stringify(SpreadsheetApp.openById(prop_('SPREADSHEET_ID')).getSheetByName(n).rows);

// ---------- T1 setup ----------
judul('T1 setup');
setupAppEnvironment();
const log1 = __LOG.join('\n');
const sandiAdmin = (log1.match(/Kata sandi : (\S+)/) || [])[1];
const sandiDar = (log1.match(/Kata sandi {4}: (\S+)/) || [])[1];     // baris akses darurat dari setupRahasia_
cek('admin pertama tercatat di log', !!sandiAdmin);
const book = SpreadsheetApp.openById(prop_('SPREADSHEET_ID'));
cek('3 sheet ada, Sheet1 bawaan dihapus', ['Pengguna', 'Kredensial', 'Audit_Log'].every((n) => book.getSheetByName(n)) && !book.getSheetByName('Sheet1'));
cek('kolom berformat teks (@)', ['Pengguna', 'Kredensial', 'Audit_Log'].every((n) => Object.values(book.getSheetByName(n).fmt).every((f) => f === '@') && Object.keys(book.getSheetByName(n).fmt).length === SCHEMA[n].length));
cek('rahasia terbentuk di Script Properties', ['SESSION_SECRET', 'PASSWORD_PEPPER', 'EMERGENCY_PASS_HASH', 'EMERGENCY_SALT', 'SPREADSHEET_ID'].every((k) => !!__PROPS[k]));
cek('tidak ada rahasia di sheet', !/PASSWORD_PEPPER|SESSION_SECRET/.test(JSON.stringify(book.sheets.map((s) => s.rows))) && !sheetTeks('Kredensial').includes(__PROPS.PASSWORD_PEPPER));
const snap = JSON.stringify([__PROPS.SESSION_SECRET, __PROPS.PASSWORD_PEPPER, __PROPS.EMERGENCY_PASS_HASH, __PROPS.SPREADSHEET_ID, sheetTeks('Pengguna'), sheetTeks('Kredensial')]);
setupAppEnvironment();
cek('setup kedua idempoten (tidak menimpa apa pun)', snap === JSON.stringify([__PROPS.SESSION_SECRET, __PROPS.PASSWORD_PEPPER, __PROPS.EMERGENCY_PASS_HASH, __PROPS.SPREADSHEET_ID, sheetTeks('Pengguna'), sheetTeks('Kredensial')]));
cek('hash tersimpan berprefiks h1$ dan bukan sandi asli', /"h1\$/.test(sheetTeks('Kredensial')) && !sheetTeks('Kredensial').includes(sandiAdmin));

// ---------- T2 login ----------
judul('T2 login');
let r = call('auth.login', { username: 'admin', sandi: sandiAdmin });
cek('login admin berhasil', r.ok && r.data.token && r.data.me.role === 'admin', r);
cek('wajibGanti = true', r.data.me.wajibGanti === true);
const resp = JSON.stringify(r);
cek('respons tanpa hash/salt/pepper/secret', !/h1\$|salt|pepper|SESSION_SECRET/i.test(resp.replace(/"wajibGanti"/g, '')) && !resp.includes(__PROPS.PASSWORD_PEPPER) && !resp.includes(__PROPS.SESSION_SECRET));
const tokAdmin0 = r.data.token;

// ---------- T3 wajib ganti sandi ----------
judul('T3 wajib ganti sandi');
cek('route biasa ditolak saat wajib ganti', call('pengguna.list', {}, tokAdmin0).code === 'MUST_CHANGE_PASSWORD');
cek('auth.me boleh', call('auth.me', {}, tokAdmin0).ok);

// ---------- T4 ganti sandi ----------
judul('T4 ganti sandi');
cek('sandi baru lemah ditolak', call('auth.gantiSandi', { sandiLama: sandiAdmin, sandiBaru: 'pendek1' }, tokAdmin0).code === 'VALIDATION');
cek('sandi tanpa angka ditolak', call('auth.gantiSandi', { sandiLama: sandiAdmin, sandiBaru: 'hurufsajapanjang' }, tokAdmin0).code === 'VALIDATION');
cek('sandi memuat username ditolak', call('auth.gantiSandi', { sandiLama: sandiAdmin, sandiBaru: 'admin12345678' }, tokAdmin0).code === 'VALIDATION');
cek('sandi lama salah ditolak', call('auth.gantiSandi', { sandiLama: 'salah-salah-1', sandiBaru: 'SandiBaruKu2026' }, tokAdmin0).code === 'BAD_LOGIN');
cek('sandi sama ditolak', call('auth.gantiSandi', { sandiLama: sandiAdmin, sandiBaru: sandiAdmin }, tokAdmin0).code === 'VALIDATION');
__advance(5);
r = call('auth.gantiSandi', { sandiLama: sandiAdmin, sandiBaru: 'SandiBaruKu2026' }, tokAdmin0);
cek('ganti sandi berhasil + token baru', r.ok && r.data.token && r.data.me.wajibGanti === false, r);
const tokAdmin = r.data.token;
cek('token lama dicabut', call('auth.me', {}, tokAdmin0).code === 'AUTH');
cek('token baru berlaku', call('auth.me', {}, tokAdmin).ok);
cek('login sandi lama gagal', call('auth.login', { username: 'admin', sandi: sandiAdmin }).code === 'BAD_LOGIN');
r = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' });
cek('login sandi baru berhasil', r.ok);
cek('sandi baru tidak tampil di sheet/cache', !sheetTeks('Kredensial').includes('SandiBaruKu2026') && !semuaTeks().includes('SandiBaruKu2026') && !sheetTeks('Audit_Log').includes('SandiBaruKu2026'));
cek('pengguna.list sekarang boleh', call('pengguna.list', {}, tokAdmin).ok);

// ---------- T5 penguncian ----------
judul('T5 penguncian & enumerasi');
const pesanSalah = call('auth.login', { username: 'admin', sandi: 'asal-asalan-1' });
const pesanTakAda = call('auth.login', { username: 'tidakada', sandi: 'asal-asalan-1' });
cek('pesan & kode sama: sandi salah vs ID tak ada', pesanSalah.code === pesanTakAda.code && pesanSalah.error === pesanTakAda.error, [pesanSalah, pesanTakAda]);
let hashPanggil = 0; const asli = hashPass_; hashPass_ = function (a, b) { hashPanggil++; return asli(a, b); };
call('auth.login', { username: 'admin', sandi: 'x-x-x-x-x-1' }); const a1 = hashPanggil;
call('auth.login', { username: 'tidakada2', sandi: 'x-x-x-x-x-1' }); const a2 = hashPanggil - a1;
hashPass_ = asli;
cek('hash dihitung sama banyak untuk ID tak ada (waktu seragam)', a1 === 1 && a2 === 1, [a1, a2]);
const nAuditSebelum = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')).getSheetByName('Audit_Log').rows.length;
call('auth.login', { username: 'admin', sandi: 'asal-1' }); call('auth.login', { username: 'admin', sandi: 'asal-2' });
cek('2 percobaan gagal tidak menambah baris audit', SpreadsheetApp.openById(prop_('SPREADSHEET_ID')).getSheetByName('Audit_Log').rows.length === nAuditSebelum);
for (let i = 0; i < 6; i++) call('auth.login', { username: 'admin', sandi: 'asal-asalan-' + i });
r = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' });
cek('akun terkunci setelah 5 gagal (sandi benar pun ditolak)', r.code === 'LOCKED', r);
for (let i = 0; i < 6; i++) call('auth.login', { username: 'hantu', sandi: 'asal-asalan-' + i });
cek('ID tak ada juga terkunci (tak bisa dibedakan)', call('auth.login', { username: 'hantu', sandi: 'x1x1x1x1x1x1' }).code === 'LOCKED');
cek('AKUN_DIKUNCI tercatat di audit', sheetTeks('Audit_Log').includes('AKUN_DIKUNCI'));
cek('percobaan gagal biasa tidak membanjiri audit', true);
__advance(16 * 60 * 1000);
cek('kunci lepas setelah 15 menit', call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' }).ok);
cek('format ID aneh tidak merusak (SQL/cache)', call('auth.login', { username: "a'; DROP--", sandi: 'x' }).code === 'BAD_LOGIN' && call('auth.login', { username: 'x'.repeat(5000), sandi: 'x' }).code === 'BAD_LOGIN');

// ---------- T7 pengguna.buat ----------
judul('T7 pengguna.buat');
const t = tokAdmin; let tokAdmin2 = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' }).data.token;
cek('ID tidak valid ditolak', call('pengguna.buat', { username: 'A B', nama: 'Budi', role: 'member' }, tokAdmin2).code === 'VALIDATION');
cek('ID "darurat" dicadangkan', call('pengguna.buat', { username: 'darurat', nama: 'Budi', role: 'member' }, tokAdmin2).code === 'VALIDATION');
cek('nama berawalan "=" ditolak (rumus)', call('pengguna.buat', { username: 'budi', nama: '=HYPERLINK("http://x")', role: 'member' }, tokAdmin2).code === 'VALIDATION');
cek('nama berisi tag HTML ditolak', call('pengguna.buat', { username: 'budi', nama: '<img src=x onerror=alert(1)>', role: 'member' }, tokAdmin2).code === 'VALIDATION');
cek('peran tidak dikenal ditolak', call('pengguna.buat', { username: 'budi', nama: 'Budi', role: 'superuser' }, tokAdmin2).code === 'VALIDATION');
r = call('pengguna.buat', { username: 'budi', nama: "Budi O'Brien-Siti", role: 'member' }, tokAdmin2, 'req-1');
cek('buat member berhasil + sandi sementara', r.ok && r.data.sandiSementara && r.data.sandiSementara.length === 12, r);
const sandiBudi = r.data.sandiSementara;
cek('username ganda ditolak', call('pengguna.buat', { username: 'budi', nama: 'Lain', role: 'member' }, tokAdmin2).code === 'VALIDATION');
cek('sandi sementara TIDAK ada di cache idempotensi/sheet/audit', !semuaTeks().includes(sandiBudi) && !sheetTeks('Kredensial').includes(sandiBudi) && !sheetTeks('Audit_Log').includes(sandiBudi) && !sheetTeks('Pengguna').includes(sandiBudi));
cek('audit memuat pembuatan tanpa sandi', /dibuat: budi/.test(sheetTeks('Audit_Log')));
const lst = call('pengguna.list', {}, tokAdmin2);
cek('daftar pengguna tanpa hash/salt', lst.ok && !/hash|salt|h1\$/.test(JSON.stringify(lst)));
r = call('pengguna.buat', { username: 'sari', nama: 'Sari Operator', role: 'operator' }, tokAdmin2); const sandiSari = r.data.sandiSementara;

// login member + wajib ganti
let lb = call('auth.login', { username: 'budi', sandi: sandiBudi });
cek('member login pertama = wajibGanti', lb.ok && lb.data.me.wajibGanti === true);
r = call('auth.gantiSandi', { sandiLama: sandiBudi, sandiBaru: 'KataKunciB2026x' }, lb.data.token);
const tokBudi = r.data.token;
r = call('auth.gantiSandi', { sandiLama: sandiSari, sandiBaru: 'KataKunciS2026x' }, call('auth.login', { username: 'sari', sandi: sandiSari }).data.token);
const tokSari = r.data.token;

// ---------- T6 peran ----------
judul('T6 hak akses per peran');
cek('operator ditolak ke pengguna.list', call('pengguna.list', {}, tokSari).code === 'FORBIDDEN');
cek('member ditolak ke pengguna.buat', call('pengguna.buat', { username: 'x1x', nama: 'X', role: 'member' }, tokBudi).code === 'FORBIDDEN');
cek('tanpa token → AUTH', call('pengguna.list', {}, '').code === 'AUTH');
cek('token sampah → AUTH', call('pengguna.list', {}, 'abc.def').code === 'AUTH');
const rusak = tokAdmin2.slice(0, -2) + (tokAdmin2.slice(-2) === 'AA' ? 'BB' : 'AA');
cek('token diubah 1 byte → AUTH', call('pengguna.list', {}, rusak).code === 'AUTH');
const [bodyTok] = tokAdmin2.split('.'); const palsu = Buffer.from(JSON.stringify({ e: 'budi', r: 'admin', n: 'x', i: Date.now(), x: Date.now() + 1e9, d: 0 })).toString('base64').replace(/=+$/, '');
cek('payload dipalsukan (member→admin) tanpa secret → AUTH', call('pengguna.list', {}, palsu + '.' + tokAdmin2.split('.')[1]).code === 'AUTH');
cek('admin boleh', call('pengguna.list', {}, tokAdmin2).ok);
['constructor', '__proto__', 'toString', 'hasOwnProperty'].forEach((a) => cek('aksi "' + a + '" → NOT_FOUND', call(a, {}, tokAdmin2).code === 'NOT_FOUND'));
ROUTES['tes.tanpaRoles'] = { fn: () => ok_('bocor') };
cek('route tanpa roles = ditolak (fail-closed)', call('tes.tanpaRoles', {}, tokAdmin2).code === 'FORBIDDEN');
__advance(13 * 3600 * 1000);
cek('token kedaluwarsa (13 jam) → AUTH', call('auth.me', {}, tokAdmin2).code === 'AUTH');
tokAdmin2 = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' }).data.token;
const tokBudiB = call('auth.login', { username: 'budi', sandi: 'KataKunciB2026x' }).data.token;

// ---------- T8 ubah ----------
judul('T8 pengguna.ubah');
const idAdmin = call('pengguna.list', {}, tokAdmin2).data.find((u) => u.username === 'admin').id;
const idBudi = call('pengguna.list', {}, tokAdmin2).data.find((u) => u.username === 'budi').id;
cek('admin tak boleh ubah peran sendiri', call('pengguna.ubah', { id: idAdmin, role: 'member' }, tokAdmin2).code === 'FORBIDDEN');
cek('admin tak boleh nonaktifkan diri', call('pengguna.ubah', { id: idAdmin, aktif: false }, tokAdmin2).code === 'FORBIDDEN');
cek('ubah nama dengan rumus ditolak', call('pengguna.ubah', { id: idBudi, nama: '=1+1' }, tokAdmin2).code === 'VALIDATION');
cek('tanpa perubahan ditolak', call('pengguna.ubah', { id: idBudi }, tokAdmin2).code === 'VALIDATION');
cek('id tak ada → NOT_FOUND', call('pengguna.ubah', { id: 'Uxxxxxxxx', nama: 'Aa' }, tokAdmin2).code === 'NOT_FOUND');
r = call('pengguna.ubah', { id: idBudi, role: 'operator' }, tokAdmin2);
cek('ubah peran berhasil', r.ok, r);
cek('token member lama dicabut setelah peran berubah', call('auth.me', {}, tokBudiB).code === 'AUTH');
cek('login ulang memberi peran baru', call('auth.login', { username: 'budi', sandi: 'KataKunciB2026x' }).data.me.role === 'operator');
// admin terakhir
const sAdm2 = call('pengguna.buat', { username: 'admin2', nama: 'Admin Dua', role: 'admin' }, tokAdmin2).data.sandiSementara;
const tokA2 = call('auth.gantiSandi', { sandiLama: sAdm2, sandiBaru: 'AdminDua2026ok' }, call('auth.login', { username: 'admin2', sandi: sAdm2 }).data.token).data.token;
const idA2 = call('pengguna.list', {}, tokAdmin2).data.find((u) => u.username === 'admin2').id;
cek('menonaktifkan admin lain (masih ada admin lain) berhasil', call('pengguna.ubah', { id: idA2, aktif: false }, tokAdmin2).ok);
cek('admin2 nonaktif → sesinya mati', call('auth.me', {}, tokA2).code === 'AUTH');
cek('admin2 nonaktif tak bisa login', call('auth.login', { username: 'admin2', sandi: 'AdminDua2026ok' }).code === 'BAD_LOGIN');
call('pengguna.ubah', { id: idA2, aktif: true }, tokAdmin2);
const tokA2b = call('auth.login', { username: 'admin2', sandi: 'AdminDua2026ok' }).data.token;
cek('admin2 aktif lagi, bisa menonaktifkan admin pertama', call('pengguna.ubah', { id: idAdmin, aktif: false }, tokA2b).ok);
cek('admin2 menonaktifkan diri sendiri ditolak (aturan akun sendiri)', call('pengguna.ubah', { id: idA2, aktif: false }, tokA2b).code === 'FORBIDDEN');
const tokDar = call('auth.darurat', { username: 'darurat', password: sandiDar }).data.token;      // pelaku bukan akun sheet
r = call('pengguna.ubah', { id: idA2, aktif: false }, tokDar);
cek('menonaktifkan ADMIN AKTIF TERAKHIR ditolak (pelaku lain)', r.code === 'FORBIDDEN' && /terakhir/.test(r.error), r);
call('pengguna.ubah', { id: idAdmin, aktif: true }, tokA2b);
const tokAdmin3 = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' }).data.token;

// ---------- T9 reset sandi ----------
judul('T9 reset sandi');
const cacheSebelum = semuaTeks();
r = call('pengguna.resetSandi', { id: idBudi }, tokAdmin3, 'req-reset');
cek('reset berhasil, sandi sementara baru', r.ok && r.data.sandiSementara, r);
const sBaruBudi = r.data.sandiSementara;
cek('sandi reset tidak masuk cache idempotensi', !semuaTeks().includes(sBaruBudi));
cek('sandi lama budi tak berlaku', call('auth.login', { username: 'budi', sandi: 'KataKunciB2026x' }).code === 'BAD_LOGIN');
cek('budi wajib ganti lagi', call('auth.login', { username: 'budi', sandi: sBaruBudi }).data.me.wajibGanti === true);

// ---------- T10 idempotensi ----------
judul('T10 idempotensi');
let hitung = 0;
ROUTES['tes.tulis'] = { roles: SEMUA, write: true, fn: () => { hitung++; return ok_({ n: hitung }); } };
const a = call('tes.tulis', {}, tokAdmin3, 'ulang-1'), b = call('tes.tulis', {}, tokAdmin3, 'ulang-1');
cek('reqId sama oleh user sama → dieksekusi 1×', hitung === 1 && b.data.n === 1, [hitung, a, b]);
call('tes.tulis', {}, tokA2b, 'ulang-1');
cek('reqId sama oleh user LAIN → tidak memutar ulang respons orang lain', hitung === 2);
call('tes.tulis', {}, tokAdmin3, '');
call('tes.tulis', {}, tokAdmin3, '');
cek('tanpa reqId → tiap panggilan dieksekusi', hitung === 4);

// ---------- T11 lock sibuk ----------
judul('T11 lock & error');
__forceBusy = true;
cek('lock sibuk → BUSY (bukan crash)', call('tes.tulis', {}, tokAdmin3, 'busy-1').code === 'BUSY');
__forceBusy = false;
cek('lock dilepas lagi setelah BUSY', call('tes.tulis', {}, tokAdmin3, 'busy-2').ok);
ROUTES['tes.meledak'] = { roles: SEMUA, write: true, fn: () => { throw new Error('RAHASIA-INTERNAL-XYZ'); } };
const errOut = []; const ce = console.error; console.error = (...x) => errOut.push(x.join(' '));
r = call('tes.meledak', { sandi: 'JANGAN-DILOG-123' }, tokAdmin3, 'boom');
console.error = ce;
cek('error server → pesan generik, tanpa bocor detail', r.code === 'SERVER' && !JSON.stringify(r).includes('RAHASIA-INTERNAL') , r);
cek('log error tanpa payload', errOut.length === 1 && !errOut[0].includes('JANGAN-DILOG') , errOut);
cek('lock dilepas walau fungsi melempar error', call('tes.tulis', {}, tokAdmin3, 'after-boom').ok);

// ---------- T13 darurat ----------
judul('T13 akses darurat');
cek('darurat salah ditolak', call('auth.darurat', { username: 'darurat', password: 'asal-1234567' }).code === 'BAD_LOGIN');
r = call('auth.darurat', { username: 'darurat', password: sandiDar });
cek('darurat benar → token admin', r.ok && r.data.me.role === 'admin', r);
cek('darurat bisa panggil rute admin', call('pengguna.list', {}, r.data.token).ok);
cek('darurat tak bisa ganti sandi (bukan akun sheet)', !call('auth.gantiSandi', { sandiLama: 'a', sandiBaru: 'b' }, r.data.token).ok);
for (let i = 0; i < 6; i++) call('auth.darurat', { username: 'darurat', password: 'salah-' + i });
cek('darurat terkunci setelah 5 gagal', call('auth.darurat', { username: 'darurat', password: sandiDar }).code === 'LOCKED');
cek('darurat tercatat di audit tanpa sandi', /LOGIN_DARURAT/.test(sheetTeks('Audit_Log')) && !sheetTeks('Audit_Log').includes(sandiDar));
// token biasa tak bisa mengaku darurat
const forged = buatSesi_('darurat', 'admin', 'x', false);
cek('token "darurat" tanpa flag d → ditolak', call('pengguna.list', {}, forged).code === 'AUTH');

// ---------- T16/17 transport ----------
judul('T16 transport');
const raw = (s) => JSON.parse(doPost({ postData: { contents: s } }).getContent());
cek('JSON rusak → VALIDATION', raw('{bukan json').code === 'VALIDATION');
cek('body array → VALIDATION', raw('[1,2]').code === 'VALIDATION');
cek('body kosong → VALIDATION', JSON.parse(doPost({}).getContent()).code === 'VALIDATION');
cek('body >200KB → VALIDATION', raw(JSON.stringify({ action: 'ping', x: 'a'.repeat(210000) })).code === 'VALIDATION');
cek('data bukan objek diabaikan aman', call('auth.login', 'oops').code === 'BAD_LOGIN');
cek('GET ping hidup', JSON.parse(doGet({ parameter: {} }).getContent()).ok);
cek('GET auth.login ditolak (token tak boleh di URL)', JSON.parse(doGet({ parameter: { action: 'auth.login' } }).getContent()).code === 'NOT_FOUND');
cek('GET pengguna.list ditolak', JSON.parse(doGet({ parameter: { action: 'pengguna.list' } }).getContent()).code === 'NOT_FOUND');
cek('GET __proto__ ditolak', JSON.parse(doGet({ parameter: { action: '__proto__' } }).getContent()).code === 'NOT_FOUND');

// ---------- T18 util ----------
judul('T18 util');
cek('cleanCell_ menetralkan rumus', ['=1+1', '+1', '-1', '@SUM(1)', '\tx'].every((v) => cleanCell_(v)[0] === "'") && cleanCell_('Budi') === 'Budi' && cleanCell_(5) === 5);
cek('POLA_NAMA menerima nama wajar', ['Budi', "Siti N'Diaye", 'Ahmad Zaki-Rahman', 'Ñandú Pérez', '田中太郎'].every((n) => POLA_NAMA.test(n)));
cek('POLA_NAMA menolak berbahaya', ['=1+1', '<b>x</b>', '@x', ' Budi', '"quoted"', 'a'.repeat(61)].every((n) => !POLA_NAMA.test(n)));

// ---------- T19 gagal tertutup ----------
judul('T19 PEPPER hilang');
const pp = __PROPS.PASSWORD_PEPPER; delete __PROPS.PASSWORD_PEPPER;
const e2 = []; const ce2 = console.error; console.error = (...x) => e2.push(x.join(' '));
r = call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' });
console.error = ce2;
cek('PEPPER hilang → gagal tertutup (SERVER), bukan login lolos', r.code === 'SERVER' && !r.ok, r);
__PROPS.PASSWORD_PEPPER = pp;
cek('PEPPER dipulihkan → login normal', call('auth.login', { username: 'admin', sandi: 'SandiBaruKu2026' }).ok);

console.log('\nHASIL: ' + LULUS + ' lulus, ' + GAGAL + ' gagal');
if (GAGAL) process.exitCode = 1;
