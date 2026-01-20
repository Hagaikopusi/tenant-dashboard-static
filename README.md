# Hagai Project - Static Tenant Dashboard (Proyek Mahasiswa)

Dashboard Tenant statis untuk platform "Promosi Tenant" (Self-Service Ads).
**Disclaimer:** Proyek ini adalah tugas akhir mahasiswa dan dikelola secara perorangan (bukan perusahaan).

## 📁 Struktur Folder
```
hagai_project/
├── index.html          # Halaman utama dashboard
├── promos.html         # Halaman pengajuan promo
├── services.html       # Halaman daftar layanan & harga
├── css/                # Stylesheet (SB Admin 2, custom styles)
├── js/                 # JavaScript files
│   ├── mock-data.js    # Data dummy untuk dashboard
│   ├── dashboard-static.js  # Logic dashboard
│   └── promos-static.js     # Logic halaman promo
├── vendor/             # Dependencies (jQuery, Bootstrap, Chart.js, etc.)
├── img/                # Icons dan gambar
└── .gitignore
```

## ✨ Features
- **Dashboard Overview** dengan statistik promo dummy
- **Grafik Klik Harian** menggunakan Chart.js
- **Pengajuan Promo** dengan form simulasi dan mock payment
- **Daftar Layanan & Harga** untuk compliance payment gateway
- **Responsive Design** dengan SB Admin 2 theme
- **No Database Required** - semua data di-hardcode dalam `js/mock-data.js`

## 🚀 Cara Deploy ke Vercel

### 1. Push ke GitHub
```bash
cd c:/xampp/htdocs/back-end-laravel/hagai_project
git init
git add .
git commit -m "Initial commit - Static Tenant Dashboard"
git remote add origin https://github.com/YOUR_USERNAME/tenant-dashboard.git
git branch -M main
git push -u origin main
```

### 2. Deploy di Vercel
1. Login ke [vercel.com](https://vercel.com)
2. Klik **Add New Project**
3. Import repository `tenant-dashboard`
4. Klik **Deploy**

## 📝 Cara Edit Data
Edit file `js/mock-data.js` untuk mengubah:
- Nama tenant
- Data promo (judul, klik, quota)
- Data grafik (tanggal & jumlah klik)

## 🎨 Customization
- **Theme**: Edit `css/custom-tenant.css`
- **Colors**: Edit variabel di `css/sb-admin-2.min.css`
- **Sidebar**: Tambah menu di `index.html` bagian `<ul class="sidebar">`
