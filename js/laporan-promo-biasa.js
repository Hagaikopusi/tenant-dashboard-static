// File: js/laporan-promo-biasa.js
// Logika untuk halaman laporan promo biasa (hanya promo non-premium)

document.addEventListener('DOMContentLoaded', function() {
    const tableBody = document.getElementById('table-body');
    const btnExport = document.getElementById('btn-export');
    // --- Variabel State ---
    let allLogs = [];
    let filteredLogs = [];
    // --- Fungsi-fungsi ---
    async function loadData() {
        try {
            const response = await fetch('/back-end/api/tenant_log.php');
            const result = await response.json();
            if (result.success) {
                // Hanya promo biasa (is_premium == 0)
                allLogs = (result.logs || []).filter(log => String(log.is_premium) !== '1');
                filteredLogs = [...allLogs];
                renderTable();
            } else {
                showAlert('Gagal memuat data log', 'error');
            }
        } catch (error) {
            showAlert('Terjadi kesalahan saat memuat data log', 'error');
        }
    }
    function renderTable() {
        tableBody.innerHTML = '';
        if (filteredLogs.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="11" class="text-center">Tidak ada data promo biasa ditemukan</td></tr>';
            return;
        }
        filteredLogs.forEach((log, index) => {
            // Kolom Jenis Promo: Biasa
            let jenisPromo = 'Biasa';
            // Kolom Kategori Promo: Klik/Tanggal/Jam
            let kategoriPromo = 'Klik';
            if (log.promo_type === 'tanggal') kategoriPromo = 'Tanggal';
            else if (log.promo_type === 'jam') kategoriPromo = 'Jam';
            // Kolom waktu promo
            let waktuPromo = '-';
            if (log.promo_type === 'tanggal') {
                waktuPromo = `${log.start_date || '-'} s/d ${log.end_date || '-'}`;
            } else if (log.promo_type === 'jam') {
                waktuPromo = `${log.start_date || '-'} ${log.start_time || ''} s/d ${log.end_date || '-'} ${log.end_time || ''}`;
            }
            // Sinkronkan status (logic sama seperti laporan semua promo)
            let statusText = log.status || '-';
            const now = new Date();
            if (log.status === 'pending') {
                statusText = 'Menunggu';
            } else if (log.status === 'rejected') {
                statusText = 'Ditolak';
            } else if (
                log.status === 'approved' ||
                log.status === 'completed' ||
                log.status === 'finished'
            ) {
                if (log.promo_type === 'tanggal' && log.start_date && log.end_date) {
                    const startDate = new Date(log.start_date + 'T00:00:00');
                    const endDate = new Date(log.end_date + 'T23:59:59');
                    if (now < startDate) {
                        statusText = 'Coming Soon!';
                    } else if (now >= startDate && now <= endDate) {
                        statusText = 'Aktif';
                    } else {
                        statusText = 'Selesai';
                    }
                } else if (log.promo_type === 'jam' && log.start_date && log.end_date && log.start_time && log.end_time) {
                    const startDateTime = new Date(log.start_date + 'T' + log.start_time);
                    const endDateTime = new Date(log.end_date + 'T' + log.end_time);
                    if (now < startDateTime) {
                        statusText = 'Coming Soon!';
                    } else if (now >= startDateTime && now <= endDateTime) {
                        statusText = 'Aktif';
                    } else {
                        statusText = 'Selesai';
                    }
                } else if (log.promo_type === 'klik' || !log.promo_type) {
                    const clicksAchieved = parseInt(log.clicks_achieved) || 0;
                    const clickQuota = parseInt(log.click_quota) || 0;
                    if (clicksAchieved >= clickQuota && clickQuota > 0) {
                        statusText = 'Selesai';
                    } else {
                        statusText = 'Aktif';
                    }
                } else {
                    statusText = 'Aktif';
                }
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
    btnExport.addEventListener('click', function() {
        if (filteredLogs.length === 0) {
            alert('Tidak ada data untuk diunduh. Silakan filter data terlebih dahulu.');
            return;
        }
        const dataForSheet = filteredLogs.map((log, idx) => ({
            'No': idx + 1,
            'Tenant': log.tenant_name || '-',
            'Judul Promo': log.title || '-',
            'Jenis Promo': 'Biasa',
            'Kategori Promo': (log.promo_type === 'tanggal') ? 'Tanggal' : (log.promo_type === 'jam') ? 'Jam' : 'Klik',
            'Waktu Promo': (log.promo_type === 'tanggal') ? `${log.start_date || '-'} s/d ${log.end_date || '-'}` : (log.promo_type === 'jam') ? `${log.start_date || '-'} ${log.start_time || ''} s/d ${log.end_date || '-'} ${log.end_time || ''}` : (() => { const ca = parseInt(log.clicks_achieved)||0, cq = parseInt(log.click_quota)||0; return cq > 0 ? `${ca.toLocaleString()} / ${cq.toLocaleString()}` : `${ca.toLocaleString()} / -`; })(),
            'Biaya': formatRupiah(log.price || 0),
            'Status': (() => {
                let statusText = log.status || '-';
                const now = new Date();
                if (log.status === 'pending') statusText = 'Menunggu';
                else if (log.status === 'rejected') statusText = 'Ditolak';
                else if (['approved','completed','finished'].includes(log.status)) {
                    if (log.promo_type === 'tanggal' && log.start_date && log.end_date) {
                        const startDate = new Date(log.start_date + 'T00:00:00');
                        const endDate = new Date(log.end_date + 'T23:59:59');
                        if (now < startDate) statusText = 'Coming Soon!';
                        else if (now >= startDate && now <= endDate) statusText = 'Aktif';
                        else statusText = 'Selesai';
                    } else if (log.promo_type === 'jam' && log.start_date && log.end_date && log.start_time && log.end_time) {
                        const startDateTime = new Date(log.start_date + 'T' + log.start_time);
                        const endDateTime = new Date(log.end_date + 'T' + log.end_time);
                        if (now < startDateTime) statusText = 'Coming Soon!';
                        else if (now >= startDateTime && now <= endDateTime) statusText = 'Aktif';
                        else statusText = 'Selesai';
                    } else if (log.promo_type === 'klik' || !log.promo_type) {
                        const ca = parseInt(log.clicks_achieved)||0, cq = parseInt(log.click_quota)||0;
                        if (ca >= cq && cq > 0) statusText = 'Selesai';
                        else statusText = 'Aktif';
                    } else statusText = 'Aktif';
                } else if (log.status === 'premium') statusText = 'Premium Aktif';
                else if (log.status === 'premium_finished') statusText = 'Premium Selesai';
                return statusText;
            })(),
            'Tanggal Log': formatDate(log.log_timestamp),
            'Total Klik': (log.clicks_achieved || 0),
            'Kuota': (log.click_quota || 0)
        }));
        const worksheet = XLSX.utils.json_to_sheet(dataForSheet);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Log Promo Biasa');
        worksheet['!cols'] = [
            { wch: 5 }, { wch: 20 }, { wch: 25 }, { wch: 10 }, { wch: 15 }, { wch: 25 }, { wch: 15 }, { wch: 18 }, { wch: 22 }, { wch: 12 }, { wch: 10 }
        ];
        XLSX.writeFile(workbook, 'Log_Promo_Biasa.xlsx');
    });
    // --- Inisialisasi ---
    loadData();
}); 