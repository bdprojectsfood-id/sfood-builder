# team-guardrails

Aturan yang selalu aktif untuk setiap tugas: hemat token, tidak mengarang fakta, dan hasil sesuai maksud.

Ini bukan skill. Skill hanya jalan kalau permintaan cocok dengan deskripsinya. Aturan ini harus selalu jalan, jadi tempatnya di instruksi yang dibaca setiap giliran.

## Cara pasang

Salin isi `CLAUDE-block.md` ke salah satu tempat ini:

- **Claude Code, untuk satu proyek:** tempel di `CLAUDE.md` di root repo.
- **Claude Code, untuk semua proyek Anda:** tempel di `~/.claude/CLAUDE.md`.
- **claude.ai:** tempel di Project instructions pada project yang dipakai tim.

## Skill pendukung (opsional)

Aturan tetap berlaku walau skill ini tidak terpasang. Kalau terpasang, Claude memakainya:

- `caveman`: balasan singkat. Hook-nya membuat skill ini selalu aktif.
- `context-mode`: membaca output panjang di sandbox, jadi tidak memenuhi konteks.
- `handoff`: menulis catatan serah terima untuk sesi baru.
- `caveman:investigate-first`, `caveman:verify-and-stop`, `caveman:lean-build`, `caveman:surgical-patch`: cari bukti dulu, buktikan hasil, jaga cakupan.

## Status

Draf. Belum dipasang di mana pun.
