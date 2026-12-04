> Footer: VMS - Pertanyaan Konfirmasi Product Owner | Dokumen kerja, bukan baseline requirement

**PERTANYAAN KONFIRMASI PRODUCT OWNER - VMS STAGE 1**

Bahan review usulan requirement untuk persiapan Stage 2 | 3 Desember 2026

*Catatan: seluruh usulan berstatus Candidate dan menunggu keputusan Product Owner. Kolom jawaban disediakan untuk **pencatatan hasil review; dokumen SRS tetap belum disetujui/belum baselined.*

| **No** | **Item (ID keputusan/OI)** | **Masalah** | **Usulan saat ini** | **Pilihan jawaban** | **Jawaban Product Owner** |
| --- | --- | --- | --- | --- | --- |
| 1 | 1.254 | Assisted booking belum memiliki akun Customer. Apakah Staff/Manager boleh membuatkannya? | Akun Customer dibuat saat assisted booking dengan nama, email, telepon; Customer mengatur password lewat tautan; booking tetap terikat akun dan guest booking tidak didukung. | Setuju | <br> |
| 2 | 1.255 | Penyederhanaan tier cancellation dan perlakuan dana yang dibayar. | Usulan: >=24 jam seluruh pembayaran diterima menjadi Store Credit setelah Gateway Fee dikurangi; <24 jam DP hangus dan pembayaran tambahan di atas DP menjadi Store Credit; Gateway Fee tidak kembali. Apakah tier 48 jam memang sengaja disamakan dengan tier 24-48 jam? | Setuju; 48 jam sengaja digabung | <br> |
| 3 | 1.256 | Kapan resource hold dan timer DP mulai? | Keduanya dimulai bersamaan saat Order disubmit dengan status PENDING_PAYMENT; transaksi pembayaran pertama dibuat otomatis. Tidak ada hold tanpa timer. | Setuju | <br> |
| 4 | 1.257 | Apakah studio sama boleh muncul pada beberapa Child Booking dalam satu Order? | Boleh, selama jadwal Child Booking tidak overlap, termasuk buffer 2 jam setelah sesi. | Setuju | <br> |
| 5 | 1.258 | Bagaimana granularity jam mulai ditetapkan? | Manager mengatur granularity per studio; backend memvalidasi jam mulai. Contoh nilai 1, 15, 30, atau 60 menit; presisi teknis terkecil tetap menit. | Setuju | <br> |
| 6 | 1.259 | Bagaimana alokasi pool pembayaran dan sisa pembulatan? | Alokasi proporsional ke Child Booking dengan rupiah integer. Sisa ke nilai Child Booking terbesar; jika sama, jadwal paling awal. Total alokasi harus sama persis dengan pool. | Setuju | <br> |
| 7 | OI-06 | DP fixed amount diterapkan pada unit mana? | Cakupan DP fixed amount masih terbuka; keputusan 1.48 dan 1.233 menunggu konfirmasi. | DP per Child Booking | <br> |
| 8 | 1.263 | Bagaimana perubahan permission kritis saat approval workflow belum tersedia? | Sementara pada Fase A-C, hanya Super Admin boleh mengubah langsung; wajib dicatat di Audit Log; tanpa approval. FR-RBAC-08 sampai 16 nantinya menggantikan aturan sementara. | Setuju | <br> |
| 9 | 1.264 | Apakah assisted booking dapat selesai sebelum verifikasi email Customer? | Boleh. Akun tetap PENDING_VERIFICATION; Customer menerima tautan verifikasi dan pengaturan password; login menunggu verifikasi; notifikasi booking tetap dikirim. | Setuju | <br> |
| 10 | 1.265 | Apa perlakuan pembayaran tambahan jika pembatalan dilakukan >=24 jam? | Seluruh pembayaran yang sudah diterima (DP dan pembayaran tambahan), dikurangi Gateway Fee, menjadi Store Credit. Perlakuan <24 jam tidak berubah. | Setuju | <br> |
| 11 | 1.266 | Komponen apa yang dihitung sebagai nilai Child Booking untuk alokasi? | Subtotal studio + equipment berdasarkan Price Snapshot Child Booking; Gateway Fee tidak termasuk. | Setuju | <br> |
| 12 | OI-09 | Timezone ID tunggal untuk penyimpanan dan tampilan waktu. | Usulan: Asia/Jakarta (WIB). Masih menunggu konfirmasi Product Owner. | Asia/Jakarta (WIB) | <br> |
| 13 | OI-27 | Berapa nilai default granularity jam mulai per studio? | Nilai default masih terbuka; granularity per studio diatur Manager. | Ikut rekomendasi kamu | <br> |
| 14 | OI-28 | Berapa batas Order PENDING_PAYMENT aktif per Customer? | Batas jumlah Order PENDING_PAYMENT aktif per Customer belum ditetapkan. | Ikut rekomendasi kamu | <br> |
| 15 | OI-29 | Apakah Staff boleh mengesampingkan advance booking minimum 2 jam untuk walk-in? | Pengecualian walk-in terhadap aturan minimum 2 jam masih terbuka. | Tidak boleh | <br> |
| 16 | OI-30 | Siapa yang menerima sisa pembulatan alokasi? | Usulan saat ini: Child Booking bernilai terbesar; jika sama, jadwal paling awal. | Setuju | <br> |
| 17 | OI-31 | Apakah aturan sementara RBAC kritis untuk Fase A-C dapat diterapkan? | Selama FR-RBAC-08 sampai 16 belum tersedia, Super Admin mengubah langsung; Audit Log wajib; tanpa approval. | Setuju | <br> |
| 18 | OI-32 | Apakah pajak atau biaya layanan lain perlu masuk nilai Child Booking? | Masih terbuka apakah komponen selain subtotal studio + equipment perlu masuk nilai alokasi. | Tidak, tetap subtotal + equipment... | <br> |
