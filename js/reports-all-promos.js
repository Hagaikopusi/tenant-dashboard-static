// File: js/laporan-semua-promo.js
// Logika untuk halaman laporan semua promo (LOG AKTIVITAS)

document.addEventListener('DOMContentLoaded', function() {
    // --- Elemen DOM ---
    const tableBody = document.getElementById('table-body');
    const btnExport = document.getElementById('btn-export');
    const searchTenant = document.getElementById('search-tenant');
    const filterDateStart = document.getElementById('filter-date-start');
    const filterDateEnd = document.getElementById('filter-date-end');
    const btnFilter = document.getElementById('btn-filter');
    const btnResetFilter = document.getElementById('btn-reset-filter');
    // --- Variabel State ---
    let allLogs = [];
    let filteredLogs = [];
    // --- Fungsi-fungsi ---
    async function loadData() {
        try {
            const response = await fetch(`${window.LARAVEL_BASE}/admin/api/reports/all-promos`, { credentials: 'same-origin' });
            const result = await response.json();
            if (result.success) {
                allLogs = result.logs || [];
                filteredLogs = [...allLogs];
                renderTable();
            } else {
                showAlert('Gagal memuat data log', 'error');
            }
        } catch (error) {
            showAlert('Terjadi kesalahan saat memuat data log', 'error');
        }
    }
    function applyFilter() {
        filteredLogs = allLogs.filter(log => {
            // Search tenant (case-insensitive substring)
            if (searchTenant.value && (!log.tenant_name || !log.tenant_name.toLowerCase().includes(searchTenant.value.toLowerCase()))) return false;
            // Filter tanggal (hanya tanggal, abaikan jam)
            if (filterDateStart.value) {
                const logDate = log.log_timestamp.substr(0, 10); // YYYY-MM-DD
                if (logDate < filterDateStart.value) return false;
            }
            if (filterDateEnd.value) {
                const logDate = log.log_timestamp.substr(0, 10); // YYYY-MM-DD
                if (logDate > filterDateEnd.value) return false;
            }
            return true;
        });
        renderTable();
    }
    function resetFilter() {
        searchTenant.value = '';
        filterDateStart.value = '';
        filterDateEnd.value = '';
        filteredLogs = [...allLogs];
        renderTable();
    }
    function renderTable() {
        tableBody.innerHTML = '';
        if (filteredLogs.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="10" class="text-center">Tidak ada data log ditemukan</td></tr>';
            return;
        }
        filteredLogs.forEach((log, index) => {
            let jenisPromo = (log.is_premium == 1) ? 'Premium' : 'Biasa';
            let kategoriPromo = '-';
            let waktuPromo = '-';
            if (log.promo_type === 'tanggal') {
                kategoriPromo = 'Tanggal';
                waktuPromo = `${log.start_date || '-'} s/d ${log.end_date || '-'}`;
            } else if (log.promo_type === 'jam') {
                kategoriPromo = 'Jam';
                waktuPromo = `${log.start_date || '-'} ${log.start_time || ''} s/d ${log.end_date || '-'} ${log.end_time || ''}`;
            } else if (log.promo_type === 'klik' || !log.promo_type) {
                kategoriPromo = 'Klik';
                const clicksAchieved = parseInt(log.clicks_achieved) || 0;
                const clickQuota = parseInt(log.click_quota) || 0;
                if (clickQuota > 0) {
                    waktuPromo = `${clicksAchieved.toLocaleString()} / ${clickQuota.toLocaleString()}`;
                } else {
                    waktuPromo = `${clicksAchieved.toLocaleString()} / -`;
                }
            }
            // LOGIKA STATUS BENAR-BENAR SINKRON DENGAN DASHBOARD
            let statusText = log.status || '-';
            const now = new Date();
            if (log.status === 'pending') {
                statusText = 'Menunggu';
            } else if (log.status === 'rejected') {
                statusText = 'Ditolak';
            } else if (log.status === 'menunggu pembayaran') {
                statusText = 'Menunggu Pembayaran';
            } else if (log.status === 'approved') {
                if (log.payment_status && log.payment_status !== 'paid') {
                    statusText = 'Menunggu Pembayaran';
                } else {
                    // Jika promo belum mulai, tampilkan Coming Soon!
                    if (log.promo_type === 'tanggal' && log.start_date && log.end_date) {
                        const startDate = new Date(log.start_date + 'T00:00:00');
                        if (now < startDate) statusText = 'Coming Soon!';
                        else statusText = 'Aktif';
                    } else if (log.promo_type === 'jam' && log.start_date && log.start_time) {
                        const startDateTime = new Date(log.start_date + 'T' + log.start_time);
                        if (now < startDateTime) statusText = 'Coming Soon!';
                        else statusText = 'Aktif';
                    } else {
                        statusText = 'Aktif';
                    }
                }
            } else if (log.status === 'finished' || log.status === 'completed') {
                statusText = 'Selesai';
            } else if (log.status === 'premium') {
                statusText = 'Premium Aktif';
            } else if (log.status === 'premium_finished') {
                statusText = 'Premium Selesai';
            }
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${index + 1}</td>
                <td>${log.tenant_name || '-'}</td>
                <td>${log.title || '-'}</td>
                <td>${jenisPromo}</td>
                <td>${kategoriPromo}</td>
                <td>${waktuPromo}</td>
                <td>${formatRupiah(log.price || 0)}</td>
                <td>${statusText}</td>
                <td>${formatDate(log.log_timestamp)}</td>
                <td>${(log.clicks_achieved || 0).toLocaleString()}</td>
                <td>${(log.click_quota || 0).toLocaleString()}</td>
            `;
            tableBody.appendChild(row);
        });
    }
    function formatDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('id-ID', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    function formatRupiah(number) {
        return new Intl.NumberFormat('id-ID', { 
            style: 'currency', 
            currency: 'IDR', 
            minimumFractionDigits: 0 
        }).format(number);
    }
    function showAlert(message, type = 'info') {
        alert(message);
    }
    function formatPremiumDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString.replace(' ', 'T'));
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        const hour = String(date.getHours()).padStart(2, '0');
        const minute = String(date.getMinutes()).padStart(2, '0');
        return `${day}/${month}/${year} ${hour}.${minute}`;
    }
    // --- Event Listeners ---
    searchTenant.addEventListener('input', applyFilter);
    btnFilter.addEventListener('click', applyFilter);
    btnResetFilter.addEventListener('click', resetFilter);
    btnExport.addEventListener('click', function() {
        if (filteredLogs.length === 0) {
            alert('Tidak ada data untuk diunduh. Silakan filter data terlebih dahulu.');
            return;
        }
        const dataForSheet = filteredLogs.map((log, idx) => {
            let statusText = log.status || '-';
            const now = new Date();
            if (log.status === 'pending') statusText = 'Menunggu';
            else if (log.status === 'rejected') statusText = 'Ditolak';
            else if (log.status === 'menunggu pembayaran') statusText = 'Menunggu Pembayaran';
            else if (log.status === 'approved') {
                if (log.payment_status && log.payment_status !== 'paid') {
                    statusText = 'Menunggu Pembayaran';
                } else {
                    if (log.promo_type === 'tanggal' && log.start_date && log.end_date) {
                        const startDate = new Date(log.start_date + 'T00:00:00');
                        if (now < startDate) statusText = 'Coming Soon!';
                        else statusText = 'Aktif';
                    } else if (log.promo_type === 'jam' && log.start_date && log.start_time) {
                        const startDateTime = new Date(log.start_date + 'T' + log.start_time);
                        if (now < startDateTime) statusText = 'Coming Soon!';
                        else statusText = 'Aktif';
                    } else {
                        statusText = 'Aktif';
                    }
                }
            } else if (log.status === 'finished' || log.status === 'completed') statusText = 'Selesai';
            else if (log.status === 'premium') statusText = 'Premium Aktif';
            else if (log.status === 'premium_finished') statusText = 'Premium Selesai';
            return {
                'No': idx + 1,
                'Tenant': log.tenant_name || '-',
                'Judul Promo': log.title || '-',
                'Jenis Promo': (log.is_premium == 1) ? 'Premium' : 'Biasa',
                'Kategori Promo': (log.promo_type === 'tanggal') ? 'Tanggal' : (log.promo_type === 'jam') ? 'Jam' : 'Klik',
                'Waktu Promo': (log.promo_type === 'tanggal') ? `${log.start_date || '-'} s/d ${log.end_date || '-'}` : (log.promo_type === 'jam') ? `${log.start_date || '-'} ${log.start_time || ''} s/d ${log.end_date || '-'} ${log.end_time || ''}` : (() => { const ca = parseInt(log.clicks_achieved)||0, cq = parseInt(log.click_quota)||0; return cq > 0 ? `${ca.toLocaleString()} / ${cq.toLocaleString()}` : `${ca.toLocaleString()} / -`; })(),
                'Biaya': formatRupiah(log.price || 0),
                'Status': statusText,
                'Tanggal Log': formatDate(log.log_timestamp),
                'Total Klik': (log.clicks_achieved || 0),
                'Kuota': (log.click_quota || 0)
            };
        });
        const worksheet = XLSX.utils.json_to_sheet(dataForSheet);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Log Semua Promo');
        worksheet['!cols'] = [
            { wch: 5 }, { wch: 20 }, { wch: 25 }, { wch: 10 }, { wch: 15 }, { wch: 25 }, { wch: 15 }, { wch: 18 }, { wch: 22 }, { wch: 12 }, { wch: 10 }
        ];
        XLSX.writeFile(workbook, 'Log_Semua_Promo.xlsx');
    });
    // --- Inisialisasi ---
    loadData();
}); 