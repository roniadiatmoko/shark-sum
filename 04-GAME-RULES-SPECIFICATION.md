# 04 — Game Rules Specification

**Project:** Math Shark  
**Document version:** 0.2  
**Status:** Draft — awaiting review and approval  
**Last updated:** 2026-11-27

## 1. Purpose

Dokumen ini menetapkan aturan inti permainan Math Shark sebagai acuan desain, implementasi, dan pengujian. Perubahan terhadap aturan yang telah disetujui harus dicatat melalui Design Decision Log (DDL).

## 2. Prinsip inti

1. Kemampuan berhitung adalah cara utama pemain bertahan hidup.
2. Tantangan meningkat berdasarkan level, bukan kecepatan atau akurasi pemain.
3. Satu jawaban benar mengalahkan tepat satu hiu.
4. Semua hiu aktif harus memiliki jawaban unik.
5. Satu wave harus selesai sebelum wave berikutnya dimulai.
6. Umpan balik harus jelas dan tidak mempermalukan pemain ketika salah.

## A. Player Rules

### GR-001 — Player Character
Pemain berperan sebagai satu orang penyelam yang harus bertahan dari serangan hiu.

### GR-002 — No Manual Attack
Penyelam tidak memiliki senjata atau tombol serangan manual. Pemain mengalahkan hiu dengan menjawab soal matematika.

### GR-003 — Input
Jawaban dimasukkan menggunakan keyboard angka. Kontrol gerakan penyelam bukan bagian dari gameplay inti.

### GR-004 — One Answer, One Kill
Satu jawaban benar hanya mengalahkan satu hiu, tidak pernah beberapa hiu sekaligus.

## B. Shark Rules

### GR-005 — One Question per Shark
Setiap hiu membawa tepat satu soal matematika yang terlihat jelas pada badannya.

### GR-006 — One Unambiguous Answer
Setiap soal harus memiliki tepat satu jawaban numerik yang benar dan tidak ambigu.

### GR-007 — Unique Active Answers
Semua hiu aktif dalam satu wave wajib memiliki jawaban berbeda. Generator memeriksa jawaban terhadap seluruh hiu aktif sebelum hiu baru dimunculkan.

Contoh diperbolehkan:
- `2 + 3` → 5
- `9 - 2` → 7
- `4 × 2` → 8

Contoh dilarang:
- `2 + 3` → 5
- `8 - 3` → 5

### GR-008 — Shark Movement
Hiu bergerak dari sisi kanan layar menuju penyelam di sisi kiri.

### GR-009 — Shark Reaches Diver
Jika hiu mencapai area penyelam:
- hiu menyerang penyelam;
- nyawa pemain berkurang satu;
- hiu dikeluarkan dari wave aktif agar tidak mengurangi nyawa berulang kali.

## C. Question and Math Rules

### GR-010 — Level-Based Difficulty
Kesulitan soal ditentukan oleh level yang sedang dimainkan. Kesulitan tidak disesuaikan berdasarkan kecepatan menjawab, akurasi, skor, combo, atau performa sebelumnya.

### GR-011 — Level-Specific Material
Generator hanya boleh membuat soal dari materi dan rentang angka yang ditetapkan untuk level tersebut. Level campuran menjadi pengecualian yang disengaja.

### GR-012 — Avoid Recent Repetition
Generator menyimpan riwayat soal yang baru muncul dan menghindari pengulangan dalam rentang riwayat yang ditentukan pada dokumen Math System.

### GR-013 — Canonical Question Format
Untuk penjumlahan dan perkalian, operand ditampilkan secara konsisten dengan angka yang lebih kecil di kiri. Pengurangan dan pembagian mengikuti urutan operand yang diperlukan agar soal valid.

Contoh:
- `3 + 5`, bukan `5 + 3`;
- `4 × 7`, bukan `7 × 4`.

### GR-014 — Valid Arithmetic
- Tidak menghasilkan hasil negatif pada level dasar, kecuali materi level mengizinkannya.
- Pembagian pada level dasar menghasilkan bilangan bulat.
- Batas angka dan kompleksitas mengikuti spesifikasi level.
- Setiap soal dapat dihitung dan diverifikasi secara deterministik.

## D. Wave Rules

### GR-015 — Four Waves per Level
Setiap level terdiri dari empat wave.

### GR-016 — Fixed Shark Count Per Wave
Jumlah hiu per wave ditetapkan berdasarkan level. Rancangan awal:

| Level | Hiu per wave |
|---|---:|
| Level pemula | 2–3 |
| Level berikutnya | 4 |
| Level lanjutan | 5 |

Jumlah final tiap level ditetapkan dalam dokumen Level Design.

### GR-017 — Simultaneous Wave Spawn
Seluruh hiu dalam satu wave dimunculkan sebagai satu kelompok. Tidak ada hiu tambahan dari wave yang sama setelah wave dimulai.

### GR-018 — Wave Lock
Wave berikutnya tidak boleh dimulai selama masih ada hiu dari wave saat ini yang belum selesai.

### GR-019 — Wave Completion
Wave selesai ketika semua hiu di dalamnya telah dikalahkan atau mencapai penyelam dan menyerang. Wave berikutnya hanya dimulai setelah seluruh hiu wave sebelumnya selesai diproses.

### GR-020 — Wave Briefing
Sebelum wave dimulai, game dapat menampilkan briefing singkat, misalnya nomor wave dan jumlah hiu. Durasi dan tampilan final ditentukan dalam dokumen UI/UX.

## E. Level Rules

### GR-021 — Four-Wave Level
Satu level terdiri dari tepat empat wave.

### GR-022 — Level Completion
Level selesai setelah keempat wave selesai diproses.

### GR-023 — Next Level
Setelah level selesai, pemain dapat melanjutkan ke level berikutnya. Materi dan kesulitan mengikuti definisi level berikutnya.

### GR-024 — Progression Count
Target awal progres adalah 20 hiu dikalahkan untuk satu level. Karena jumlah hiu pada level pemula dapat lebih sedikit, hubungan target 20 hiu dengan empat wave perlu diselaraskan dalam dokumen Level Design. Untuk sementara, penyelesaian empat wave menjadi penanda penyelesaian level.

## F. Input Rules

### GR-025 — Numeric Input
Input menerima angka sesuai format jawaban pada level. Tanda minus atau desimal hanya diaktifkan jika materi level memerlukannya.

### GR-026 — Submit Method
Rancangan awal: pemain mengetik jawaban lalu menekan Enter. Validasi otomatis belum ditetapkan dan dapat dievaluasi saat uji coba UX.

### GR-027 — Incorrect or Unmatched Answer
Jika jawaban tidak cocok dengan hiu mana pun:
- tidak ada hiu yang dikalahkan;
- nyawa tidak langsung berkurang;
- hiu tetap bergerak;
- input dapat dibersihkan setelah pengiriman;
- game memberi umpan balik ramah, misalnya “Coba lagi”.

### GR-028 — Matching Answer
Jika jawaban cocok dengan salah satu hiu aktif:
- hanya hiu dengan jawaban tersebut yang menjadi target;
- hiu masuk ke animasi terkena listrik;
- hiu dikeluarkan dari daftar hiu aktif setelah animasi yang sesuai;
- skor dan statistik diperbarui.

## G. Feedback and Scoring Rules

### GR-029 — Correct Answer Feedback
Jawaban benar memberikan umpan balik yang jelas, yang dapat mencakup efek listrik, animasi hiu kalah, suara, dan penambahan skor.

### GR-030 — Incorrect Answer Feedback
Jawaban salah tidak mengurangi nyawa secara langsung dan tidak menghentikan pergerakan hiu. Umpan balik harus singkat dan ramah.

### GR-031 — Scoring
Skor bertambah ketika pemain berhasil mengalahkan hiu. Nilai skor, bonus wave, dan aturan combo ditetapkan dalam dokumen Gameplay/Scoring terpisah.

## H. Game Over Rules

### GR-032 — Lives
Pemain memiliki sejumlah nyawa yang ditampilkan pada HUD. Jumlah awal nyawa ditentukan dalam balancing gameplay.

### GR-033 — Game Over
Permainan berakhir ketika seluruh nyawa penyelam habis.

### GR-034 — Game Over State
Saat Game Over, pergerakan gameplay dihentikan, tidak ada hiu baru dimunculkan, skor akhir dan statistik sesi ditampilkan, dan pemain dapat bermain lagi atau kembali ke menu.

## I. Explicitly Excluded Mechanics

### GR-035 — No Freeze-Time Mechanic
Tidak ada mekanik yang menghentikan atau memperlambat seluruh permainan setiap kali hiu berhasil dikalahkan. Efek listrik dan animasi kalah tetap boleh dimainkan, tetapi waktu permainan global tidak berhenti atau melambat sebagai bonus.

## 3. Design Decision Log

| ID | Keputusan | Status |
|---|---|---|
| DDL-001 | Skill First, Speed Later | Disetujui |
| DDL-002 | Free Target Selection — pemain bebas memilih hiu berdasarkan jawaban | Disetujui |
| DDL-003 | Canonical Question System — format operand konsisten | Disetujui |
| DDL-004 | Unique Answer Constraint — semua hiu aktif memiliki jawaban unik | Disetujui |
| DDL-005 | Level-Based Difficulty — kesulitan hanya berdasarkan level | Disetujui |
| DDL-006 | Level Never Mixes New Concepts — level fokus pada materi yang ditetapkan; level campuran merupakan pengecualian yang disengaja | Disetujui |
| DDL-007 | Progres level berdasarkan jumlah hiu dikalahkan; target awal 20 hiu per level | Disetujui, perlu penyelarasan dengan jumlah hiu per wave |
| DDL-008 | Wave-Based Gameplay — empat wave per level dan wave berikutnya menunggu wave sebelumnya selesai | Disetujui |
| DDL-009 | Fixed Shark Count Per Wave — pemula 2–3, level berikutnya 4–5 | Disetujui |
| DDL-010 | Wave Lock — hanya satu wave aktif pada satu waktu | Disetujui |
| DDL-011 | One Answer, One Kill — satu jawaban benar hanya mengalahkan satu hiu | Disetujui |

## 4. Items Requiring Later Specification

1. Kecepatan hiu dan jarak awal dari penyelam.
2. Jumlah nyawa awal.
3. Nilai skor, combo, dan bonus wave.
4. Durasi briefing dan jeda antar-wave.
5. Jumlah hiu final pada setiap level.
6. Penyelarasan target 20 hiu dengan empat wave, terutama pada level pemula.
7. Format input final: Enter atau validasi otomatis.
8. Durasi animasi listrik dan kapan hiu dianggap tidak aktif.

## 5. Acceptance Checklist

- [ ] Satu hiu hanya membawa satu soal.
- [ ] Setiap soal memiliki satu jawaban yang pasti.
- [ ] Tidak ada dua hiu aktif dengan jawaban sama.
- [ ] Satu jawaban benar hanya mengalahkan satu hiu.
- [ ] Hiu bergerak dari kanan menuju penyelam.
- [ ] Hiu yang mencapai penyelam mengurangi satu nyawa tepat satu kali.
- [ ] Kesulitan soal hanya mengikuti level.
- [ ] Materi soal sesuai dengan level.
- [ ] Tidak ada pengulangan soal yang terlalu dekat.
- [ ] Setiap level terdiri dari empat wave.
- [ ] Wave berikutnya menunggu wave sebelumnya selesai.
- [ ] Jumlah hiu per wave mengikuti konfigurasi level.
- [ ] Game Over terjadi ketika nyawa habis.
- [ ] Tidak ada mekanik freeze-time.

---

**Status dokumen:** Draft v0.2 — menunggu review pengguna.  
Dokumen belum final/frozen sampai disetujui.
