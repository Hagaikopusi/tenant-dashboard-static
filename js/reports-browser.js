// File: js/laporan-browser.js
// PERUBAHAN: Fitur "Lompati Halaman" akan selalu muncul selama ada lebih dari 1 halaman.

document.addEventListener('DOMContentLoaded', function() {
    // --- Elemen DOM ---
    const tableBody = document.getElementById('browser-log-tbody');
    const promoFilter = document.getElementById('promo-filter');
    const dateStartFilter = document.getElementById('filter-date-start');
    const dateEndFilter = document.getElementById('filter-date-end');
    const filterBtn = document.getElementById('btn-filter');
    const resetBtn = document.getElementById('btn-reset-filter');
    const exportBtn = document.getElementById('btn-export-excel');
    const paginationControls = document.getElementById('pagination-controls');

    // --- State ---
    let filteredLogs = [];
    let currentPage = 1;
    const logsPerPage = 10;

    // --- Fungsi-fungsi ---

    async function populatePromoFilter() {
        try {
            const response = await fetch(`${window.LARAVEL_BASE}/admin/api/promos`, { credentials: 'same-origin' });
            const result = await response.json();
            if (result.success && result.data) {
                promoFilter.innerHTML = '<option value="">Semua Promo</option>';
                result.data.forEach(promo => {
                    const option = document.createElement('option');
                    option.value = promo.id;
                    option.textContent = `${promo.title} (ID: ${promo.id})`;
                    promoFilter.appendChild(option);
                });
            }
        } catch (error) {
            console.error('Gagal memuat daftar promo:', error);
        }
    }

    async function loadData() {
        const promoId = promoFilter.value;
        const startDate = dateStartFilter.value;
        const endDate = dateEndFilter.value;

        const params = new URLSearchParams();
        if (promoId) params.append('promo_id', promoId);
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        const queryString = params.toString();
        const apiUrl = `${window.LARAVEL_BASE}/admin/api/reports/browser${queryString ? '?' + queryString : ''}`;

        try {
            const response = await fetch(apiUrl, { credentials: 'same-origin' });
            const result = await response.json();

            if (result.success) {
                filteredLogs = result.logs || [];
                renderTable();
            } else {
                showAlert('Gagal memuat data: ' + (result.message || 'Error tidak diketahui'), 'error');
            }
        } catch (error) {
            showAlert('Terjadi kesalahan saat berkomunikasi dengan server: ' + error.message, 'error');
        }
    }

    function renderTable() {
        tableBody.innerHTML = '';
        
        const startIndex = (currentPage - 1) * logsPerPage;
        const endIndex = startIndex + logsPerPage;
        const logsToShow = filteredLogs.slice(startIndex, endIndex);

        if (filteredLogs.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="9" class="text-center">Tidak ada data yang cocok dengan filter Anda.</td></tr>';
        } else {
            logsToShow.forEach((log, index) => {
                const row = document.createElement('tr');
                const logNumber = startIndex + index + 1;
                
                const isPremium = log.is_premium_at_click == '1';
                const jenisPromoBadge = isPremium 
                    ? '<span class="badge badge-warning">Premium</span>' 
                    : '<span class="badge badge-info">Biasa</span>';

                row.innerHTML = `
                    <td>${logNumber}</td>
                    <td>${formatDate(log.click_timestamp)}</td>
                    <td>${log.ip_address || '-'}</td>
                    <td>${log.tenant_name || 'N/A'}</td>
                    <td>${log.promo_title || 'N/A'}</td>
                    <td>${jenisPromoBadge}</td>
                    <td>${log.browser || 'Unknown'}</td>
                    <td>${log.os || 'Unknown'}</td>
                    <td><small>${log.user_agent || '-'}</small></td>
                `;
                tableBody.appendChild(row);
            });
        }
        
        renderPagination();
    }

    // --- FUNGSI PAGINATION SEKARANG DILENGKAPI FITUR LOMPATI HALAMAN ---
    function renderPagination() {
        paginationControls.innerHTML = '';
        const totalPages = Math.ceil(filteredLogs.length / logsPerPage);

        if (totalPages <= 1) {
            return; // Tidak perlu pagination jika hanya ada 1 halaman atau kurang
        }

        const wrapper = document.createElement('div');
        wrapper.className = 'd-flex flex-wrap justify-content-center align-items-center';

        // Tombol "Sebelumnya"
        const prevButton = document.createElement('button');
        prevButton.textContent = 'Sebelumnya';
        prevButton.className = 'btn btn-outline-primary m-1';
        prevButton.disabled = currentPage === 1;
        prevButton.addEventListener('click', () => {
            if (currentPage > 1) {
                currentPage--;
                renderTable();
            }
        });
        wrapper.appendChild(prevButton);

        // Teks "Halaman X dari Y"
        const pageInfo = document.createElement('span');
        pageInfo.className = 'align-self-center mx-2 my-1';
        pageInfo.textContent = `Halaman ${currentPage} dari ${totalPages}`;
        wrapper.appendChild(pageInfo);

        // Tombol "Berikutnya"
        const nextButton = document.createElement('button');
        nextButton.textContent = 'Berikutnya';
        nextButton.className = 'btn btn-outline-primary m-1';
        nextButton.disabled = currentPage === totalPages;
        nextButton.addEventListener('click', () => {
            if (currentPage < totalPages) {
                currentPage++;
                renderTable();
            }
        });
        wrapper.appendChild(nextButton);

        // PERUBAHAN DI SINI: Kondisi if (totalPages > 2) dihapus
        // Fitur lompati halaman akan selalu muncul selama ada pagination.
        const jumpWrapper = document.createElement('div');
        jumpWrapper.className = 'input-group ml-3 my-1';
        jumpWrapper.style.width = '170px';

        const jumpInput = document.createElement('input');
        jumpInput.type = 'number';
        jumpInput.className = 'form-control';
        jumpInput.placeholder = 'Ke Halaman...';
        jumpInput.min = '1';
        jumpInput.max = totalPages;

        const jumpButtonDiv = document.createElement('div');
        jumpButtonDiv.className = 'input-group-append';
        
        const jumpButton = document.createElement('button');
        jumpButton.className = 'btn btn-primary';
        jumpButton.type = 'button';
        jumpButton.textContent = 'Lompati';

        jumpButtonDiv.appendChild(jumpButton);
        jumpWrapper.appendChild(jumpInput);
        jumpWrapper.appendChild(jumpButtonDiv);

        const handleJump = () => {
            const pageNum = parseInt(jumpInput.value, 10);
            if (pageNum >= 1 && pageNum <= totalPages) {
                currentPage = pageNum;
                renderTable();
            } else {
                alert(`Silakan masukkan nomor halaman antara 1 dan ${totalPages}.`);
            }
        };

        jumpButton.addEventListener('click', handleJump);
        jumpInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                handleJump();
            }
        });
        
        wrapper.appendChild(jumpWrapper);
        
        paginationControls.appendChild(wrapper);
    }

    function downloadExcel() {
        if (filteredLogs.length === 0) {
            alert('Tidak ada data untuk diunduh. Silakan filter data terlebih dahulu.');
            return;
        }

        const dataForSheet = filteredLogs.map(log => ({
            "Waktu Klik": formatDate(log.click_timestamp),
            "User IP": log.ip_address,
            "Nama Tenant": log.tenant_name,
            "Promo di Klik": log.promo_title,
            "Jenis Promo": log.is_premium_at_click == '1' ? 'Premium' : 'Biasa',
            "Browser": log.browser,
            "Sistem Operasi": log.os,
            "User Agent": log.user_agent
        }));

        const worksheet = XLSX.utils.json_to_sheet(dataForSheet);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan Browser");

        worksheet["!cols"] = [
            { wch: 20 }, { wch: 15 }, { wch: 25 }, { wch: 30 },
            { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 50 }
        ];

        XLSX.writeFile(workbook, "Laporan_Browser_Pengguna.xlsx");
    }

    function formatDate(dateString) {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleString('id-ID', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit'
        });
    }
    
    function showAlert(message, type = 'info') {
        alert(message);
    }

    // --- Event Listeners ---
    filterBtn.addEventListener('click', () => {
        currentPage = 1;
        loadData();
    });
    resetBtn.addEventListener('click', () => {
        promoFilter.value = '';
        dateStartFilter.value = '';
        dateEndFilter.value = '';
        currentPage = 1;
        loadData();
    });
    exportBtn.addEventListener('click', downloadExcel);

    // --- Inisialisasi ---
    populatePromoFilter();
    loadData();
});