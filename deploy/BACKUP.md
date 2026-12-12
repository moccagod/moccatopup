# Backup PostgreSQL offsite

Backup berjalan di VPS melalui systemd, sehingga komputer lokal boleh mati. `restic` mengenkripsi dump PostgreSQL sebelum mengirimnya ke bucket S3 compatible. Jadwal harian pukul 02.15 WIB menyimpan 14 harian, 8 mingguan, dan 12 bulanan. Jadwal Minggu pukul 03.30 WIB mengambil snapshot terbaru dari bucket dan memulihkannya ke database sementara. Kedua timer memakai `Persistent=true` agar jadwal yang terlewat saat VPS mati dijalankan setelah hidup kembali.

## Prasyarat pemilik

Sediakan bucket S3 compatible di akun terpisah dari VPS, dengan endpoint, region, nama bucket, access key, dan secret key. Kredensial hanya perlu izin membaca, menulis, dan menghapus objek di prefix backup khusus. Aktifkan versioning atau Object Lock di bucket jika penyedia mendukungnya, dengan retensi yang sesuai. Simpan password restic dan kredensial di pengelola sandi; tanpa password restic, backup tidak dapat dipulihkan. Jangan kirim nilainya melalui chat atau commit ke repo.

## Pemasangan di VPS

Jalankan sebagai root setelah bucket tersedia dan repo di VPS telah diperbarui:

```bash
apt-get update && apt-get install -y restic
install -d -m 0700 /var/lib/mocca-backup /var/cache/mocca-backup/restic
install -m 0600 /dev/null /etc/mocca-backup.env
install -m 0600 /dev/null /etc/mocca-backup.password
# Isi kedua file dengan editor interaktif; jangan masukkan secret dalam riwayat shell.
install -o root -g root -m 0700 /opt/mocca-topup/current/deploy/backup-postgres.sh /usr/local/sbin/mocca-backup-postgres
install -o root -g root -m 0700 /opt/mocca-topup/current/deploy/verify-backup.sh /usr/local/sbin/mocca-verify-backup
install -m 0644 /opt/mocca-topup/current/deploy/mocca-backup.service.example /etc/systemd/system/mocca-backup.service
install -m 0644 /opt/mocca-topup/current/deploy/mocca-backup.timer.example /etc/systemd/system/mocca-backup.timer
install -m 0644 /opt/mocca-topup/current/deploy/mocca-backup-verify.service.example /etc/systemd/system/mocca-backup-verify.service
install -m 0644 /opt/mocca-topup/current/deploy/mocca-backup-verify.timer.example /etc/systemd/system/mocca-backup-verify.timer
systemctl daemon-reload
```

Isi `/etc/mocca-backup.env` dengan format systemd `EnvironmentFile`:

```ini
RESTIC_REPOSITORY=s3:https://ENDPOINT/BUCKET/moccatopup-postgres
RESTIC_PASSWORD_FILE=/etc/mocca-backup.password
AWS_ACCESS_KEY_ID=ISI_DI_VPS
AWS_SECRET_ACCESS_KEY=ISI_DI_VPS
AWS_DEFAULT_REGION=REGION
```

Isi `/etc/mocca-backup.password` dengan password acak panjang. Pastikan kedua file hanya dapat dibaca root. Periksa sintaks unit dan jadwal, lalu inisialisasi repositori dan lakukan satu siklus penuh sebelum mengaktifkan timer:

```bash
systemd-analyze verify /etc/systemd/system/mocca-backup*.service /etc/systemd/system/mocca-backup*.timer
systemd-analyze calendar '*-*-* 02:15:00 Asia/Jakarta'
systemctl start mocca-backup.service
systemctl start mocca-backup-verify.service
journalctl -u mocca-backup.service -u mocca-backup-verify.service -n 100 --no-pager
systemctl enable --now mocca-backup.timer mocca-backup-verify.timer
systemctl list-timers 'mocca-backup*'
```

Sebelum `systemctl start mocca-backup.service` pertama kali, jalankan `set -a; . /etc/mocca-backup.env; set +a; restic init` di shell root. Jangan menampilkan isi file di terminal yang direkam. Jika repositori sudah ada, jangan inisialisasi ulang. Service harus gagal bila upload atau restore gagal; pantau `systemctl --failed` dan jurnal kedua unit secara berkala.

## Pemulihan darurat

Pulihkan snapshot dari bucket ke direktori kosong pada server pemulihan yang memiliki PostgreSQL dan `restic`, menggunakan password dan kredensial yang sama. Verifikasi `pg_restore --list` pada dump, lalu pulihkan ke database baru dengan `pg_restore --exit-on-error --no-owner --no-acl`. Jangan menimpa database produksi sebelum aplikasi dihentikan, snapshot dipilih, dan prosedur pemulihan disetujui. Timer verifikasi mingguan melakukan restore ke database sementara tanpa menyentuh produksi.
