document.addEventListener('DOMContentLoaded', () => {
    const promoForm = document.getElementById('promo-form');
    const titleInput = document.getElementById('title');
    const clickQuotaInput = document.getElementById('click-quota');
    const priceDisplay = document.getElementById('price-display');
    const imageUploadInput = document.getElementById('image-upload');
    const fileInputText = document.getElementById('file-input-text');
    const imagePreview = document.getElementById('image-preview');
    const promoStatusTbody = document.getElementById('promo-status-tbody');
    const reviseNotification = document.getElementById('revise-notification');
    const tenantWelcome = document.getElementById('tenant-welcome');
    const submitPromoButton = document.getElementById('submit-promo-button');
    const downloadReportBtn = document.getElementById('download-excel-btn');
    const formPromoModalLabel = document.getElementById('formPromoModalLabel');
    const logoutBtn = document.querySelector('a[href="#"][data-target="#logoutModal"]');
    
    // Elements untuk kategori promo
    const categoryRadios = document.querySelectorAll('input[name="promo-category"]');
    const tanggalFields = document.getElementById('tanggal-fields');
    const jamFields = document.getElementById('jam-fields');
    const klikFields = document.getElementById('klik-fields');
    
    // Elements untuk estimasi biaya
    const tanggalPriceDisplay = document.getElementById('tanggal-price-display');
    const jamPriceDisplay = document.getElementById('jam-price-display');

    let currentEditPromoId = null;
    let clickPackages = [];
    let tenantPromos = [];
    let tenantPromoLogs = [];
    const PROMOS_API = 'api/promos.php';
    const SETTINGS_API = 'api/settings.php';
    const LOGOUT_API = 'api/logout.php';
    const IMAGE_DIR = 'data_image/'; // Definisikan direktori gambar
    let isRevisiMode = false;
    
    // Tambahan variabel global untuk log perubahan
    let promoChangeLogs = [];
    let currentChangePromoId = null;
    
    // Variabel global untuk paginasi
    let currentPromoPage = 1;
    let currentChangeLogPage = 1;
    const itemsPerPage = 5;
    
    const formatRupiah = (number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(number);

    async function checkTenantSession() {
        try {
            const response = await fetch('api/session.php');
            const session = await response.json();
            if (!session.loggedIn || session.role !== 'tenant') {
                alert('Sesi Anda telah berakhir atau tidak valid. Silakan login kembali.');
                window.location.href = 'login.html';
                return false;
            }
            if (tenantWelcome) tenantWelcome.textContent = `Halo, ${session.tenantName}!`;
            return true;
        } catch (error) {
            window.location.href = 'login.html';
            return false;
        }
    }

    async function populateClickQuotaOptions() {
        if (!clickQuotaInput) return;
        try {
            const selectedPromoType = document.querySelector('input[name="promo-type"]:checked')?.value;
            const isPremium = selectedPromoType === 'premium';
            
            const type = isPremium ? 'packages_premium' : 'packages';
            const response = await fetch(`${SETTINGS_API}?type=${type}`);
            const result = await response.json();
            if (result.success) {
                clickPackages = isPremium ? result.packagesPremium : result.packages;
                clickQuotaInput.innerHTML = '<option value="" disabled selected>Pilih kuota...</option>';
                clickPackages.forEach(pkg => {
                    const option = document.createElement('option');
                    option.value = pkg.quota;
                    option.dataset.price = pkg.price;
                    option.textContent = `${parseInt(pkg.quota).toLocaleString('id-ID')} Klik (${formatRupiah(pkg.price)})`;
                    clickQuotaInput.appendChild(option);
                });
            }
        } catch (error) {
            console.error("Failed to load click packages:", error);
        }
    }

    async function loadPromoSubmissions() {
        if (!promoStatusTbody) return;
        try {
            const response = await fetch(PROMOS_API);
            const result = await response.json();
            if (result.success) {
                tenantPromos = result.data;
                tenantPromoLogs = result.logs || [];
                renderPromoStatusTable();
            }
        } catch (error) {
            console.error("Failed to load promo submissions:", error);
        }
    }
    
    function renderPromoStatusTable() {
        promoStatusTbody.innerHTML = '';
        const latestLogMap = new Map();
        tenantPromoLogs.forEach(log => {
            const key = String(log.promo_id);
            if (!latestLogMap.has(key) || Number(log.id) > Number(latestLogMap.get(key).id)) {
                latestLogMap.set(key, log);
            }
        });

        const rows = [];
        latestLogMap.forEach(log => {
            rows.push({...log, _from: 'log'});
        });
        
        tenantPromos.forEach(p => {
            if (!latestLogMap.has(String(p.id))) {
                rows.push({...p, _from: 'promo'});
            }
        });
        
        // PERUBAHAN: Mengubah colspan menjadi 10 jika tidak ada data (ditambah kolom Jenis Promo)
        if (rows.length === 0) {
            promoStatusTbody.innerHTML = '<tr><td colspan="10" class="text-center text-muted">Anda belum pernah mengajukan promo.</td></tr>';
            renderPromoPagination(0);
            return;
        }

        // Paginasi: Hitung total halaman dan data yang akan ditampilkan
        const totalPages = Math.ceil(rows.length / itemsPerPage);
        const startIndex = (currentPromoPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const currentRows = rows.slice(startIndex, endIndex);

        currentRows.forEach(row => {
            // Cari data promo terkait jika row dari log
            let promoData = null;
            if (row._from === 'log') {
                promoData = tenantPromos.find(p => String(p.id) === String(row.promo_id));
            } else {
                promoData = row;
            }
            
            // --- Tambahan: cek jika ada perubahan judul/gambar yang sudah di-approve ---
            let finalTitle = row.title;
            let finalImagePath = row.image_path;
            if (window.promoChangeLogs && Array.isArray(window.promoChangeLogs)) {
                const approvedChange = window.promoChangeLogs.find(
                    log => String(log.promo_id) === String(row.promo_id || row.id) && log.status === 'approved'
                );
                if (approvedChange) {
                    finalTitle = approvedChange.new_title || finalTitle;
                    finalImagePath = approvedChange.new_image_path || finalImagePath;
                }
            }
            // PERBAIKAN: Jika finalImagePath kosong, ambil dari promoData
            if (!finalImagePath && promoData && promoData.image_path) {
                finalImagePath = promoData.image_path;
            }
            // Jika tetap kosong, gunakan placeholder
            let imageSrc = finalImagePath ? (finalImagePath.startsWith('http') ? finalImagePath : '/back-end/data_image/' + finalImagePath) : 'https://placehold.co/80x80/EEE/31343C?text=No+Image';
            
            // Gunakan data dari log, jika kosong fallback ke promoData
            let promoType = row.promo_type || (promoData ? promoData.promo_type : null);
            let startDate = row.start_date || (promoData ? promoData.start_date : null);
            let endDate = row.end_date || (promoData ? promoData.end_date : null);
            let startTime = row.start_time || (promoData ? promoData.start_time : null);
            let endTime = row.end_time || (promoData ? promoData.end_time : null);

            let statusText = '', statusClass = '', actionButtonsHTML = '';
            let rejectionReason = row.review_message || '-';
            
            // Fungsi untuk parsing waktu dengan fallback detik
            function parseDateTime(dateStr, timeStr, fallbackTime) {
                if (!dateStr) return null;
                let time = timeStr || fallbackTime || '00:00:00';
                // Jika time hanya 5 digit (HH:MM), tambahkan :00
                if (/^\d{2}:\d{2}$/.test(time)) {
                    time += ':00';
                }
                return new Date(dateStr + 'T' + time);
            }
            // Fungsi untuk mengecek apakah promo sudah waktunya mulai
            function isPromoTimeStarted(promoData) {
                if (!promoData.promo_type || promoData.promo_type === 'klik') {
                    return true; // Promo klik selalu dianggap sudah mulai
                }
                const now = new Date();
                let started = true;
                if (promoData.promo_type === 'tanggal') {
                    if (!promoData.start_date) return true;
                    const startDate = parseDateTime(promoData.start_date, null, '00:00:00');
                    started = now >= startDate;
                    console.log('[DEBUG] isPromoTimeStarted (tanggal):', now, '>=', startDate, '=>', started);
                    return started;
                } else if (promoData.promo_type === 'jam') {
                    if (!promoData.start_date || !promoData.start_time) return true;
                    const startDateTime = parseDateTime(promoData.start_date, promoData.start_time, '00:00:00');
                    started = now >= startDateTime;
                    console.log('[DEBUG] isPromoTimeStarted (jam):', now, '>=', startDateTime, '=>', started);
                    return started;
                }
                return true;
            }
            // Fungsi untuk mengecek apakah promo sudah waktunya selesai
            function isPromoTimeFinished(promoData) {
                if (!promoData.promo_type || promoData.promo_type === 'klik') {
                    // PERUBAHAN: Gunakan data clicks_achieved dari promoData untuk data terbaru
                    const currentClicksAchieved = promoData ? (parseInt(promoData.clicks_achieved) || 0) : (parseInt(row.clicks_achieved) || 0);
                    const isFinished = currentClicksAchieved >= parseInt(row.click_quota);
                    return isFinished;
                }
                const now = new Date();
                let finished = false;
                if (promoData.promo_type === 'tanggal') {
                    if (!promoData.end_date) return false;
                    const endDate = parseDateTime(promoData.end_date, null, '23:59:59');
                    finished = now > endDate;
                    console.log('[DEBUG] isPromoTimeFinished (tanggal):', now, '>', endDate, '=>', finished);
                    return finished;
                } else if (promoData.promo_type === 'jam') {
                    if (!promoData.end_date || !promoData.end_time) return false;
                    const endDateTime = parseDateTime(promoData.end_date, promoData.end_time, '23:59:59');
                    finished = now > endDateTime;
                    console.log('[DEBUG] isPromoTimeFinished (jam):', now, '>', endDateTime, '=>', finished);
                    return finished;
                }
                return false;
            }
            
            if(row._from === 'log') {
                if (row.status === 'rejected') {
                    statusText = 'Ditolak';
                    statusClass = 'badge badge-danger';
                    actionButtonsHTML = `<button class="btn btn-sm btn-info revise-btn" data-id="${row.promo_id}" title="Revisi">Revisi</button>`;
                } else {
                    switch (row.status) {
                        case 'pending': 
                            statusText = 'Menunggu'; 
                            statusClass = 'badge badge-warning'; 
                            actionButtonsHTML = `<button class="btn btn-sm btn-danger delete-promo-btn" data-id="${row.promo_id}" title="Hapus"><i class="fas fa-trash"></i></button>`; 
                            break;
                        case 'menunggu pembayaran':
                            statusText = 'Menunggu Pembayaran'; 
                            statusClass = 'badge badge-info'; 
                            actionButtonsHTML = `<button class="btn btn-sm btn-primary payment-detail-btn" data-id="${row.promo_id}" title="Detail Pembayaran">Detail Pembayaran</button>`; 
                            break;
                        case 'approved': 
                        case 'completed': 
                        case 'finished': 
                            // Cek apakah promo sudah waktunya mulai dan selesai
                            if (promoData && !isPromoTimeStarted(promoData)) {
                                statusText = 'Coming Soon!'; 
                                statusClass = 'badge badge-info'; 
                            } else if (promoData && isPromoTimeFinished(promoData)) {
                                statusText = 'Selesai'; 
                                statusClass = 'badge badge-secondary'; 
                            } else {
                                statusText = 'Aktif'; 
                                statusClass = 'badge badge-success'; 
                            }
                            actionButtonsHTML = '<i>-</i>'; 
                            break;
                        default: 
                            statusText = 'Diarsipkan'; 
                            statusClass = 'badge badge-dark'; 
                            actionButtonsHTML = '<i>-</i>'; 
                            break;
                    }
                }
            } else {
                if (row.status === 'rejected') {
                    statusText = 'Ditolak';
                    statusClass = 'badge badge-danger';
                    actionButtonsHTML = `<button class="btn btn-sm btn-info revise-btn" data-id="${row.id}" title="Revisi">Revisi</button>`;
                } else {
                    switch (row.status) {
                        case 'pending':
                            statusText = 'Menunggu'; 
                            statusClass = 'badge badge-warning';
                            actionButtonsHTML = `<button class="btn btn-sm btn-danger delete-promo-btn" data-id="${row.id}" title="Hapus"><i class="fas fa-trash"></i></button>`;
                            break;
                        case 'menunggu pembayaran':
                            statusText = 'Menunggu Pembayaran'; 
                            statusClass = 'badge badge-info';
                            actionButtonsHTML = `<button class="btn btn-sm btn-primary payment-detail-btn" data-id="${row.id}" title="Detail Pembayaran">Detail Pembayaran</button>`;
                            break;
                        case 'approved':
                        case 'completed':
                        case 'finished':
                            // Cek apakah promo sudah waktunya mulai dan selesai
                            if (!isPromoTimeStarted(row)) {
                                statusText = 'Coming Soon!'; 
                                statusClass = 'badge badge-info'; 
                            } else if (isPromoTimeFinished(row)) {
                                statusText = 'Selesai'; 
                                statusClass = 'badge badge-secondary'; 
                            } else {
                                statusText = 'Aktif'; 
                                statusClass = 'badge badge-success'; 
                            }
                            actionButtonsHTML = '<i>-</i>';
                            break;
                        default:
                            statusText = 'Diarsipkan'; 
                            statusClass = 'badge badge-dark';
                            actionButtonsHTML = '<i>-</i>';
                            break;
                    }
                }
            }
            // Jika payment_status = 'paid', override status menjadi Aktif
            if ((row.payment_status === 'paid' || (promoData && promoData.payment_status === 'paid')) && statusText !== 'Selesai') {
                statusText = 'Aktif';
                statusClass = 'badge badge-success';
                if (!actionButtonsHTML.includes('change-promo-btn')) {
                    actionButtonsHTML += ` <button class="btn btn-sm btn-warning change-promo-btn" data-id="${row.promo_id || row.id}" title="Ganti Judul & Gambar">Ganti</button>`;
                }
                // Tampilkan tombol Detail Pembayaran hanya satu kali
                if (!actionButtonsHTML.includes('payment-detail-btn')) {
                    actionButtonsHTML += `<br><button class="btn btn-sm btn-primary payment-detail-btn mt-2" data-id="${row.promo_id || row.id}" title="Detail Pembayaran">Detail Pembayaran</button>`;
                }
            }
            // Tentukan jenis promo dan waktu promo untuk ditampilkan
            let promoTypeText = 'Klik';
            let waktuPromoText = '-';
            if (promoType === 'tanggal') {
                promoTypeText = 'Tanggal';
                waktuPromoText = `${startDate || '-'} s/d ${endDate || '-'}`;
            } else if (promoType === 'jam') {
                promoTypeText = 'Jam';
                waktuPromoText = `${startDate || '-'} ${startTime || ''} s/d ${endDate || '-'} ${endTime || ''}`;
            }
            
            // Tentukan jenis promo (biasa/premium)
            let promoTypeCategory = row.promo_type_category || (promoData ? promoData.promo_type_category : 'biasa');
            let promoTypeCategoryText = promoTypeCategory === 'premium' ? 'Premium' : 'Biasa';
            let promoTypeCategoryClass = promoTypeCategory === 'premium' ? 'badge badge-warning' : 'badge badge-secondary';
            
            // Tentukan isi kolom Paket Klik dan Sisa Klik
            let paketKlikText = '-';
            let sisaKlikText = '-';
            let clickQuota = row._from === 'log' ? (parseInt(row.click_quota) || 0) : (parseInt(row.click_quota) || 0);
            let clicksAchieved = promoData ? (parseInt(promoData.clicks_achieved) || 0) : (parseInt(row.clicks_achieved) || 0);
            let remainingClicks = 0;
            if (!isNaN(clickQuota) && !isNaN(clicksAchieved)) {
                remainingClicks = Math.max(0, clickQuota - clicksAchieved);
            }
            if (promoType === 'klik') {
                paketKlikText = `${clickQuota.toLocaleString('id-ID')} Klik`;
                sisaKlikText = `${remainingClicks.toLocaleString('id-ID')}`;
            }
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${finalTitle}</td>
                <td><img src="${imageSrc}" style="width:80px;height:80px;object-fit:cover;" onerror="this.onerror=null;this.src='https://placehold.co/80x80/EEE/31343C?text=Error';"></td>
                <td><span class="${promoTypeCategoryClass}">${promoTypeCategoryText}</span></td>
                <td><span class="badge badge-info">${promoTypeText}</span></td>
                <td>${waktuPromoText}</td>
                <td><span class="${statusClass}">${statusText}</span></td>
                <td><small class="text-muted">${rejectionReason}</small></td>
                <td>${formatRupiah(row.price)}</td>
                <td class="text-center">${paketKlikText}</td>
                <td class="text-center">${clicksAchieved.toLocaleString('id-ID')}</td>
                <td class="text-center">${sisaKlikText}</td>
                <td>${actionButtonsHTML}</td>
            `;
            promoStatusTbody.appendChild(tr);
        });
        renderPromoPagination(totalPages);
    }

    // Fungsi untuk render paginasi tabel promo
    function renderPromoPagination(totalPages) {
        const paginationContainer = document.getElementById('promo-pagination');
        if (!paginationContainer) return;
        
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let paginationHTML = `
            <div class="d-flex justify-content-between align-items-center">
                <div class="text-muted">
                    Halaman ${currentPromoPage} dari ${totalPages}
                </div>
                <div class="btn-group" role="group">
        `;
        
        // Tombol Previous
        if (currentPromoPage > 1) {
            paginationHTML += `
                <button type="button" class="btn btn-outline-primary btn-sm" onclick="changePromoPage(${currentPromoPage - 1})">
                    <i class="fas fa-chevron-left"></i> Previous
                </button>
            `;
        } else {
            paginationHTML += `
                <button type="button" class="btn btn-outline-secondary btn-sm" disabled>
                    <i class="fas fa-chevron-left"></i> Previous
                </button>
            `;
        }
        
        // Tombol Next
        if (currentPromoPage < totalPages) {
            paginationHTML += `
                <button type="button" class="btn btn-outline-primary btn-sm" onclick="changePromoPage(${currentPromoPage + 1})">
                    Next <i class="fas fa-chevron-right"></i>
                </button>
            `;
        } else {
            paginationHTML += `
                <button type="button" class="btn btn-outline-secondary btn-sm" disabled>
                    Next <i class="fas fa-chevron-right"></i>
                </button>
            `;
        }
        
        paginationHTML += `
                </div>
            </div>
        `;
        
        paginationContainer.innerHTML = paginationHTML;
    }

    // Fungsi untuk ganti halaman promo
    function changePromoPage(page) {
        currentPromoPage = page;
        renderPromoStatusTable();
    }

    const promoDescriptionInput = document.getElementById('promo-description');

    function resetAndPrepareForm(mode = 'new', promoData = null) {
        promoForm.reset();
        imagePreview.style.display = 'none';
        imagePreview.src = '#';
        imageUploadInput.value = '';
        fileInputText.textContent = 'Pilih file...';
        reviseNotification.style.display = 'none';
        priceDisplay.textContent = formatRupiah(0);
        if (tanggalPriceDisplay) tanggalPriceDisplay.textContent = formatRupiah(0);
        if (jamPriceDisplay) jamPriceDisplay.textContent = formatRupiah(0);
        isRevisiMode = false;
        if (promoDescriptionInput) promoDescriptionInput.value = '';
        // Reset kategori promo ke default (klik)
        document.getElementById('category-klik').checked = true;
        showCategoryFields('klik');
        
        if (mode === 'revise' && promoData) {
            formPromoModalLabel.textContent = 'Revisi Pengajuan Promo';
            submitPromoButton.textContent = 'Update';
            isRevisiMode = true;
            titleInput.value = promoData.title;
            if(promoData.image_path) {
                imagePreview.src = IMAGE_DIR + promoData.image_path;
                imagePreview.style.display = 'block';
            }
            currentEditPromoId = promoData.id;
            reviseNotification.innerHTML = `<strong>Pesan Revisi:</strong> ${promoData.review_message || 'Silakan perbaiki.'}`;
            reviseNotification.style.display = 'block';
            if (promoDescriptionInput && promoData.description) promoDescriptionInput.value = promoData.description;
            // Set kategori promo sesuai data yang ada
            if (promoData.promo_type) {
                document.getElementById(`category-${promoData.promo_type}`).checked = true;
                showCategoryFields(promoData.promo_type);
            }
            
            // Set jenis promo sesuai data yang ada
            if (promoData.promo_type_category) {
                document.getElementById(`promo-type-${promoData.promo_type_category}`).checked = true;
            }
        } else {
            formPromoModalLabel.textContent = 'Formulir Pengajuan Promo';
            submitPromoButton.textContent = 'Kirim untuk Persetujuan';
            currentEditPromoId = null;
        }
    }
    
    // Function untuk menampilkan field sesuai kategori yang dipilih
    function showCategoryFields(category) {
        // Sembunyikan semua field kategori
        tanggalFields.style.display = 'none';
        jamFields.style.display = 'none';
        klikFields.style.display = 'none';
        
        // Tampilkan field sesuai kategori
        switch(category) {
            case 'tanggal':
                tanggalFields.style.display = 'block';
                break;
            case 'jam':
                jamFields.style.display = 'block';
                break;
            case 'klik':
                klikFields.style.display = 'block';
                break;
        }
    }
    
    // Function untuk mengambil harga per menit dari settings
    async function getPricePerMinute(isPremium = false) {
        try {
            const response = await fetch(`${SETTINGS_API}?type=all`);
            const result = await response.json();
            if (isPremium) {
                return result.success ? (result.pricePerMinutePremium || 2000) : 2000;
            } else {
                return result.success ? (result.pricePerMinute || 1000) : 1000;
            }
        } catch (error) {
            console.error('Error fetching price per minute:', error);
            return isPremium ? 2000 : 1000; // Default fallback
        }
    }
    
    // Function untuk mengambil harga per hari dari settings
    async function getPricePerDay(isPremium = false) {
        try {
            const response = await fetch(`${SETTINGS_API}?type=all`);
            const result = await response.json();
            if (isPremium) {
                return result.success ? (result.pricePerDayPremium || 100000) : 100000;
            } else {
                return result.success ? (result.pricePerDay || 50000) : 50000;
            }
        } catch (error) {
            console.error('Error fetching price per day:', error);
            return isPremium ? 100000 : 50000; // Default fallback
        }
    }
    
    // Function untuk menghitung dan menampilkan harga otomatis
    async function calculateAndDisplayPrice() {
        const selectedCategory = document.querySelector('input[name="promo-category"]:checked')?.value;
        const selectedPromoType = document.querySelector('input[name="promo-type"]:checked')?.value;
        const isPremium = selectedPromoType === 'premium';
        
        if (selectedCategory === 'tanggal') {
            const startDate = document.getElementById('start-date').value;
            const endDate = document.getElementById('end-date').value;
            
            if (startDate && endDate && new Date(startDate) < new Date(endDate)) {
                const start = new Date(startDate);
                const end = new Date(endDate);
                const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
                const pricePerDay = await getPricePerDay(isPremium);
                const totalPrice = daysDiff * pricePerDay;
                tanggalPriceDisplay.textContent = formatRupiah(totalPrice);
            } else {
                tanggalPriceDisplay.textContent = formatRupiah(0);
            }
        } else if (selectedCategory === 'jam') {
            const startDate = document.getElementById('jam-start-date').value;
            const endDate = document.getElementById('jam-end-date').value;
            const startTime = document.getElementById('start-time').value;
            const endTime = document.getElementById('end-time').value;
            
            if (startDate && endDate && startTime && endTime) {
                const startDateTime = new Date(startDate + ' ' + startTime);
                const endDateTime = new Date(endDate + ' ' + endTime);
                
                if (endDateTime > startDateTime) {
                    const minutesDiff = Math.ceil((endDateTime - startDateTime) / (1000 * 60));
                    const pricePerMinute = await getPricePerMinute(isPremium);
                    const totalPrice = minutesDiff * pricePerMinute;
                    jamPriceDisplay.textContent = formatRupiah(totalPrice);
                } else {
                    jamPriceDisplay.textContent = formatRupiah(0);
                }
            } else {
                jamPriceDisplay.textContent = formatRupiah(0);
            }
        } else if (selectedCategory === 'klik') {
            // Harga klik tetap seperti sebelumnya
            const selectedOption = clickQuotaInput.options[clickQuotaInput.selectedIndex];
            priceDisplay.textContent = formatRupiah(selectedOption?.dataset.price || 0);
        }
    }
    
    if (promoForm) {
        document.getElementById('add-promo-btn')?.addEventListener('click', () => resetAndPrepareForm('new'));

        // Event listener untuk perubahan kategori promo
        categoryRadios.forEach(radio => {
            radio.addEventListener('change', (e) => {
                showCategoryFields(e.target.value);
                calculateAndDisplayPrice(); // Update harga saat kategori berubah
            });
        });
        
        // Event listener untuk perubahan jenis promo (biasa/premium)
        document.querySelectorAll('input[name="promo-type"]').forEach(radio => {
            radio.addEventListener('change', () => {
                calculateAndDisplayPrice(); // Update harga saat jenis promo berubah
                populateClickQuotaOptions(); // Update paket klik saat jenis promo berubah
            });
        });
        
        // Event listener untuk perubahan tanggal (kategori tanggal)
        document.getElementById('start-date')?.addEventListener('change', calculateAndDisplayPrice);
        document.getElementById('end-date')?.addEventListener('change', calculateAndDisplayPrice);
        
        // Event listener untuk perubahan tanggal dan jam (kategori jam)
        document.getElementById('jam-start-date')?.addEventListener('change', calculateAndDisplayPrice);
        document.getElementById('jam-end-date')?.addEventListener('change', calculateAndDisplayPrice);
        document.getElementById('start-time')?.addEventListener('change', calculateAndDisplayPrice);
        document.getElementById('end-time')?.addEventListener('change', calculateAndDisplayPrice);

        clickQuotaInput.addEventListener('change', (e) => {
            const selectedOption = e.target.options[e.target.selectedIndex];
            priceDisplay.textContent = formatRupiah(selectedOption.dataset.price || 0);
        });

        imageUploadInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                fileInputText.textContent = file.name;
                const reader = new FileReader();
                reader.onload = (e) => { imagePreview.src = e.target.result; imagePreview.style.display = 'block'; };
                reader.readAsDataURL(file);
            }
        });

        submitPromoButton.addEventListener('click', async () => {
            const title = titleInput.value.trim();
            const description = promoDescriptionInput ? promoDescriptionInput.value.trim() : '';
            if (!description) { alert('Deskripsi promo wajib diisi!'); return; }
            const selectedCategory = document.querySelector('input[name="promo-category"]:checked').value;
            const selectedPromoType = document.querySelector('input[name="promo-type"]:checked').value;
            const imageSrc = imagePreview.src;
            let oldImagePath = null;
            
            if (isRevisiMode && currentEditPromoId) {
                let promoData = tenantPromos.find(p => p.id == currentEditPromoId);
                if (!promoData) {
                    promoData = tenantPromoLogs.find(log => log.promo_id == currentEditPromoId);
                }
                if (promoData && promoData.image_path) {
                    oldImagePath = promoData.image_path;
                }
            }
            
            // Validasi berdasarkan kategori
            let promoData = {
                id: currentEditPromoId,
                title,
                description,
                promoType: selectedCategory,
                promoTypeCategory: selectedPromoType, // Tambahkan jenis promo (biasa/premium)
                imageData: imageSrc.startsWith('data:image') ? imageSrc : null,
                oldImagePath: oldImagePath
            };
            
            if (selectedCategory === 'tanggal') {
                const startDate = document.getElementById('start-date').value;
                const endDate = document.getElementById('end-date').value;
                if (!title || !startDate || !endDate) {
                    alert('Judul, tanggal mulai, dan tanggal selesai wajib diisi!'); return;
                }
                if (new Date(startDate) >= new Date(endDate)) {
                    alert('Tanggal selesai harus lebih besar dari tanggal mulai!'); return;
                }
                
                // Hitung jumlah hari
                const start = new Date(startDate);
                const end = new Date(endDate);
                const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
                
                // Ambil harga per hari dari settings
                const pricePerDay = await getPricePerDay(selectedPromoType === 'premium');
                const totalPrice = daysDiff * pricePerDay;
                
                promoData.startDate = startDate;
                promoData.endDate = endDate;
                promoData.clickQuota = 0; // Tidak ada batasan klik
                promoData.price = totalPrice;
            } else if (selectedCategory === 'jam') {
                const startDate = document.getElementById('jam-start-date').value;
                const endDate = document.getElementById('jam-end-date').value;
                const startTime = document.getElementById('start-time').value;
                const endTime = document.getElementById('end-time').value;
                if (!title || !startDate || !endDate || !startTime || !endTime) {
                    alert('Judul, tanggal, dan jam mulai/selesai wajib diisi!'); return;
                }
                if (new Date(startDate + ' ' + startTime) >= new Date(endDate + ' ' + endTime)) {
                    alert('Waktu selesai harus lebih besar dari waktu mulai!'); return;
                }
                
                // Hitung jumlah menit
                const startDateTime = new Date(startDate + ' ' + startTime);
                const endDateTime = new Date(endDate + ' ' + endTime);
                const minutesDiff = Math.ceil((endDateTime - startDateTime) / (1000 * 60));
                
                // Ambil harga per menit dari settings
                const pricePerMinute = await getPricePerMinute(selectedPromoType === 'premium');
                const totalPrice = minutesDiff * pricePerMinute;
                
                promoData.startDate = startDate;
                promoData.endDate = endDate;
                promoData.startTime = startTime;
                promoData.endTime = endTime;
                promoData.clickQuota = 0; // Tidak ada batasan klik
                promoData.price = totalPrice;
            } else if (selectedCategory === 'klik') {
                const clickQuota = clickQuotaInput.value;
                if (!title || !clickQuota) {
                    alert('Judul dan kuota klik wajib diisi!'); return;
                }
                const selectedPackage = clickPackages.find(p => p.quota == clickQuota);
                const priceAtSubmission = selectedPackage ? selectedPackage.price : 0;
                promoData.clickQuota = Number(clickQuota);
                promoData.price = priceAtSubmission;
            }
            
            if (!currentEditPromoId && !imageSrc.startsWith('data:image')) {
                alert('Silakan upload gambar promo!'); return;
            }
            try {
                const response = await fetch(PROMOS_API, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(promoData)
                });
                const result = await response.json();
                if (result.success) {
                    loadPromoSubmissions();
                    $('#formPromoModal').modal('hide');
                    isRevisiMode = false;
                } else {
                    alert(`Gagal: ${result.message}`);
                }
            } catch(error) {
                console.error("Submit promo error:", error);
            }
        });

        promoStatusTbody.addEventListener('click', async (e) => {
            const reviseButton = e.target.closest('.revise-btn');
            const deleteButton = e.target.closest('.delete-promo-btn');
            const changeBtn = e.target.closest('.change-promo-btn');
            if (reviseButton) {
                const promoId = reviseButton.dataset.id;
                let promoToEdit = tenantPromos.find(p => p.id == promoId);
                if (!promoToEdit) {
                    const logEntry = tenantPromoLogs.find(log => log.promo_id == promoId);
                    if (logEntry) {
                        promoToEdit = {
                            id: logEntry.promo_id,
                            title: logEntry.title,
                            click_quota: logEntry.click_quota,
                            price: logEntry.price,
                            image_path: logEntry.image_path,
                            review_message: logEntry.review_message || '',
                            promo_type: logEntry.promo_type,
                            promo_type_category: logEntry.promo_type_category,
                            start_date: logEntry.start_date,
                            end_date: logEntry.end_date,
                            start_time: logEntry.start_time,
                            end_time: logEntry.end_time
                        };
                    }
                }
                if (promoToEdit) {
                    resetAndPrepareForm('revise', promoToEdit);
                    // Isi field kategori sesuai data yang ada
                    if (promoToEdit.promo_type === 'tanggal') {
                        document.getElementById('start-date').value = promoToEdit.start_date || '';
                        document.getElementById('end-date').value = promoToEdit.end_date || '';
                        setTimeout(() => calculateAndDisplayPrice(), 100);
                    } else if (promoToEdit.promo_type === 'jam') {
                        document.getElementById('jam-start-date').value = promoToEdit.start_date || '';
                        document.getElementById('jam-end-date').value = promoToEdit.end_date || '';
                        document.getElementById('start-time').value = promoToEdit.start_time || '';
                        document.getElementById('end-time').value = promoToEdit.end_time || '';
                        setTimeout(() => calculateAndDisplayPrice(), 100);
                    } else if (promoToEdit.promo_type === 'klik') {
                        if (clickQuotaInput) {
                            clickQuotaInput.value = promoToEdit.click_quota || '';
                            const selectedOption = clickQuotaInput.options[clickQuotaInput.selectedIndex];
                            if (selectedOption) {
                                priceDisplay.textContent = formatRupiah(selectedOption.dataset.price || 0);
                            }
                        }
                    }
                    $('#formPromoModal').modal('show');
                }
            } else if (deleteButton) {
                const promoId = deleteButton.dataset.id;
                if (confirm('Anda yakin ingin menghapus pengajuan promo ini?')) {
                    await fetch(`${PROMOS_API}?id=${promoId}`, { method: 'DELETE' });
                    loadPromoSubmissions();
                }
            } else if (changeBtn) {
                const promoId = changeBtn.dataset.id;
                // Cari data promo aktif
                let promo = tenantPromos.find(p => String(p.id) === String(promoId));
                if (!promo) return;
                currentChangePromoId = promo.id;
                document.getElementById('change-title').value = promo.title;
                document.getElementById('change-image-preview').style.display = 'none';
                document.getElementById('change-image-preview').src = '#';
                document.getElementById('change-image-upload').value = '';
                document.getElementById('change-file-input-text').textContent = 'Pilih file...';
                document.getElementById('change-error-message').textContent = '';
                $('#changePromoModal').modal('show');
            }
        });
    }

    if(logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await fetch(LOGOUT_API);
            window.location.href = 'login.html';
        });
    }
    
    async function initializePage() {
        const session = await checkTenantSession();
        if (session) {
            await populateClickQuotaOptions();
            await loadPromoSubmissions();
            await loadPromoChangeLogs();
            
            // PERUBAHAN: Auto-refresh data setiap 30 detik agar data klik selalu terbaru
            setInterval(async () => {
                await loadPromoSubmissions();
            }, 30000); // Refresh setiap 30 detik
            

        }
    }
    
    initializePage();
    
    if (downloadReportBtn) {
        downloadReportBtn.addEventListener('click', () => {
            const promoIds = new Set(tenantPromos.map(p => p.id));
            const allRows = [...tenantPromos.map(p => ({...p, _from:'promo'}))];
            tenantPromoLogs.forEach(log => {
                if (!promoIds.has(log.promo_id)) {
                    allRows.push({...log, _from:'log'});
                }
            });

            if (allRows.length === 0) {
                alert('Tidak ada data log untuk diunduh.');
                return;
            }

            const headers = [
                "Judul Promo", "Jenis Promo", "Kategori", "Waktu Promo", "Status", "Alasan Penolakan", "Harga (Rp)", "Paket Klik", "Klik Tercapai", "Sisa Klik"
            ];
            const csvRows = allRows.map(row => {
                // Cari data promo terkait jika row dari log
                let promoData = null;
                if (row._from === 'log') {
                    promoData = tenantPromos.find(p => String(p.id) === String(row.promo_id));
                } else {
                    promoData = row;
                }
                
                // --- Tambahan: cek jika ada perubahan judul/gambar yang sudah di-approve ---
                let finalTitle = row.title;
                if (window.promoChangeLogs && Array.isArray(window.promoChangeLogs)) {
                    const approvedChange = window.promoChangeLogs.find(
                        log => String(log.promo_id) === String(row.promo_id || row.id) && log.status === 'approved'
                    );
                    if (approvedChange) {
                        finalTitle = approvedChange.new_title || finalTitle;
                    }
                }
                
                // Gunakan data dari log, jika kosong fallback ke promoData
                let promoType = row.promo_type || (promoData ? promoData.promo_type : null);
                let startDate = row.start_date || (promoData ? promoData.start_date : null);
                let endDate = row.end_date || (promoData ? promoData.end_date : null);
                let startTime = row.start_time || (promoData ? promoData.start_time : null);
                let endTime = row.end_time || (promoData ? promoData.end_time : null);
                
                let statusText = '';
                let rejectionReason = row.review_message || '-';
                
                // Fungsi untuk parsing waktu dengan fallback detik
                function parseDateTime(dateStr, timeStr, fallbackTime) {
                    if (!dateStr) return null;
                    let time = timeStr || fallbackTime || '00:00:00';
                    // Jika time hanya 5 digit (HH:MM), tambahkan :00
                    if (/^\d{2}:\d{2}$/.test(time)) {
                        time += ':00';
                    }
                    return new Date(dateStr + 'T' + time);
                }
                
                // Fungsi untuk mengecek apakah promo sudah waktunya mulai (untuk export)
                function isPromoTimeStartedForExport(promoData) {
                    if (!promoData.promo_type || promoData.promo_type === 'klik') {
                        return true; // Promo klik selalu dianggap sudah mulai
                    }
                    
                    const now = new Date();
                    
                    if (promoData.promo_type === 'tanggal') {
                        if (!promoData.start_date) return true;
                        const startDate = parseDateTime(promoData.start_date, null, '00:00:00');
                        return now >= startDate;
                    } else if (promoData.promo_type === 'jam') {
                        if (!promoData.start_date || !promoData.start_time) return true;
                        const startDateTime = parseDateTime(promoData.start_date, promoData.start_time, '00:00:00');
                        return now >= startDateTime;
                    }
                    
                    return true;
                }
                
                // Fungsi untuk mengecek apakah promo sudah waktunya selesai (untuk export)
                function isPromoTimeFinishedForExport(promoData) {
                    if (!promoData.promo_type || promoData.promo_type === 'klik') {
                        const currentClicksAchieved = promoData ? (parseInt(promoData.clicks_achieved) || 0) : (parseInt(row.clicks_achieved) || 0);
                        const isFinished = currentClicksAchieved >= parseInt(row.click_quota);
                        return isFinished;
                    }
                    
                    const now = new Date();
                    
                    if (promoData.promo_type === 'tanggal') {
                        if (!promoData.end_date) return false;
                        const endDate = parseDateTime(promoData.end_date, null, '23:59:59');
                        return now > endDate;
                    } else if (promoData.promo_type === 'jam') {
                        if (!promoData.end_date || !promoData.end_time) return false;
                        const endDateTime = parseDateTime(promoData.end_date, promoData.end_time, '23:59:59');
                        return now > endDateTime;
                    }
                    
                    return false;
                }
                
                // Tentukan status sesuai logika yang sama dengan tabel
                if(row._from === 'log') {
                    if (row.status === 'rejected') {
                        statusText = 'Ditolak';
                    } else {
                        switch (row.status) {
                            case 'pending': 
                                statusText = 'Menunggu'; 
                                break;
                            case 'menunggu pembayaran':
                                statusText = 'Menunggu Pembayaran'; 
                                break;
                            case 'approved': 
                            case 'completed': 
                            case 'finished': 
                                // Cek apakah promo sudah waktunya mulai dan selesai
                                if (promoData && !isPromoTimeStartedForExport(promoData)) {
                                    statusText = 'Coming Soon!'; 
                                } else if (promoData && isPromoTimeFinishedForExport(promoData)) {
                                    statusText = 'Selesai'; 
                                } else {
                                    statusText = 'Aktif'; 
                                }
                                break;
                            default: 
                                statusText = 'Diarsipkan'; 
                                break;
                        }
                    }
                } else {
                    if (row.status === 'rejected') {
                        statusText = 'Ditolak';
                    } else {
                        switch (row.status) {
                            case 'pending':
                                statusText = 'Menunggu'; 
                                break;
                            case 'menunggu pembayaran':
                                statusText = 'Menunggu Pembayaran'; 
                                break;
                            case 'approved':
                            case 'completed':
                            case 'finished':
                                // Cek apakah promo sudah waktunya mulai dan selesai
                                if (!isPromoTimeStartedForExport(row)) {
                                    statusText = 'Coming Soon!'; 
                                } else if (isPromoTimeFinishedForExport(row)) {
                                    statusText = 'Selesai'; 
                                } else {
                                    statusText = 'Aktif'; 
                                }
                                break;
                            default:
                                statusText = 'Diarsipkan'; 
                                break;
                        }
                    }
                }
                
                // Jika payment_status = 'paid', override status menjadi Aktif
                if ((row.payment_status === 'paid' || (promoData && promoData.payment_status === 'paid')) && statusText !== 'Selesai') {
                    statusText = 'Aktif';
                }
                
                // Tentukan jenis promo dan waktu promo untuk ditampilkan
                let promoTypeText = 'Klik';
                let waktuPromoText = '-';
                if (promoType === 'tanggal') {
                    promoTypeText = 'Tanggal';
                    waktuPromoText = `${startDate || '-'} s/d ${endDate || '-'}`;
                } else if (promoType === 'jam') {
                    promoTypeText = 'Jam';
                    waktuPromoText = `${startDate || '-'} ${startTime || ''} s/d ${endDate || '-'} ${endTime || ''}`;
                }
                
                // Tentukan jenis promo (biasa/premium)
                let promoTypeCategory = row.promo_type_category || (promoData ? promoData.promo_type_category : 'biasa');
                let promoTypeCategoryText = promoTypeCategory === 'premium' ? 'Premium' : 'Biasa';
                
                // Tentukan isi kolom Paket Klik dan Sisa Klik
                let paketKlikText = '-';
                let sisaKlikText = '-';
                let clickQuota = row._from === 'log' ? (parseInt(row.click_quota) || 0) : (parseInt(row.click_quota) || 0);
                let clicksAchieved = promoData ? (parseInt(promoData.clicks_achieved) || 0) : (parseInt(row.clicks_achieved) || 0);
                let remainingClicks = 0;
                if (!isNaN(clickQuota) && !isNaN(clicksAchieved)) {
                    remainingClicks = Math.max(0, clickQuota - clicksAchieved);
                }
                if (promoType === 'klik') {
                    paketKlikText = `${clickQuota.toLocaleString('id-ID')} Klik`;
                    sisaKlikText = `${remainingClicks.toLocaleString('id-ID')}`;
                }
                
                return [
                    `"${finalTitle || ''}"`,
                    `"${promoTypeCategoryText}"`,
                    `"${promoTypeText}"`,
                    `"${waktuPromoText}"`,
                    `"${statusText}"`,
                    `"${rejectionReason}"`,
                    `${row.price || 0}`,
                    `"${paketKlikText}"`,
                    `${clicksAchieved.toLocaleString('id-ID')}`,
                    `"${sisaKlikText}"`
                ].join(',');
            });

            const csvContent = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", "log_pengajuan_promo.csv");
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }

    // --- Export Excel untuk Log Perubahan Promo ---
    const downloadChangeLogReportBtn = document.getElementById('download-change-log-excel-btn');
    if (downloadChangeLogReportBtn) {
        downloadChangeLogReportBtn.addEventListener('click', () => {
            if (!promoChangeLogs || promoChangeLogs.length === 0) {
                alert('Tidak ada data log perubahan untuk diunduh.');
                return;
            }

            const headers = [
                "Judul Lama", "Judul Baru", "Status", "Waktu Pengajuan", "Waktu Approve/Reject", "Alasan Penolakan"
            ];
            const csvRows = promoChangeLogs.map(log => {
                let statusText = '';
                switch (log.status) {
                    case 'pending':
                        statusText = 'Menunggu';
                        break;
                    case 'approved':
                        statusText = 'Disetujui';
                        break;
                    case 'rejected':
                        statusText = 'Ditolak';
                        break;
                    default:
                        statusText = 'Diarsipkan';
                        break;
                }
                
                return [
                    `"${log.old_title || '-'}"`,
                    `"${log.new_title || '-'}"`,
                    `"${statusText}"`,
                    `"${log.request_time || '-'}"`,
                    `"${log.approve_time || '-'}"`,
                    `"${log.reject_reason || '-'}"`
                ].join(',');
            });

            const csvContent = [headers.join(','), ...csvRows].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", "log_perubahan_promo.csv");
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }

    // --- Penghitung karakter Judul Utama Promo ---
    if (titleInput) {
        const titleCounter = document.getElementById('title-counter');
        const updateTitleCounter = () => {
            const len = titleInput.value.length;
            titleCounter.textContent = `${len}/41 karakter`;
        };
        titleInput.addEventListener('input', updateTitleCounter);
        // Update counter saat form reset atau revisi
        const origResetAndPrepareForm = resetAndPrepareForm;
        resetAndPrepareForm = function(...args) {
            origResetAndPrepareForm.apply(this, args);
            updateTitleCounter();
        };
        updateTitleCounter();
    }

    // Preview gambar baru di modal ganti
    const changeImageUploadInput = document.getElementById('change-image-upload');
    const changeFileInputText = document.getElementById('change-file-input-text');
    const changeImagePreview = document.getElementById('change-image-preview');
    if (changeImageUploadInput) {
        changeImageUploadInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                changeFileInputText.textContent = file.name;
                const reader = new FileReader();
                reader.onload = (e) => {
                    changeImagePreview.src = e.target.result;
                    changeImagePreview.style.display = 'block';
                };
                reader.readAsDataURL(file);
            }
        });
    }

    // Submit perubahan judul & gambar
    const submitChangePromoButton = document.getElementById('submit-change-promo-button');
    if (submitChangePromoButton) {
        submitChangePromoButton.addEventListener('click', async () => {
            const newTitle = document.getElementById('change-title').value.trim();
            const imageSrc = changeImagePreview.src;
            if (!newTitle) {
                document.getElementById('change-error-message').textContent = 'Judul wajib diisi!';
                return;
            }
            if (!imageSrc || imageSrc === '#' || !imageSrc.startsWith('data:image')) {
                document.getElementById('change-error-message').textContent = 'Silakan upload gambar promo baru!';
                return;
            }
            try {
                const response = await fetch(PROMOS_API + '?change=1', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        promo_id: currentChangePromoId,
                        new_title: newTitle,
                        new_image_data: imageSrc
                    })
                });
                const result = await response.json();
                if (result.success) {
                    $('#changePromoModal').modal('hide');
                    loadPromoSubmissions();
                    loadPromoChangeLogs();
                } else {
                    document.getElementById('change-error-message').textContent = result.message || 'Gagal mengajukan perubahan.';
                }
            } catch (error) {
                document.getElementById('change-error-message').textContent = 'Gagal mengajukan perubahan.';
            }
        });
    }

    // Fungsi untuk load log perubahan dari backend
    async function loadPromoChangeLogs() {
        try {
            const response = await fetch(PROMOS_API + '?change_log=1');
            const result = await response.json();
            if (result.success) {
                promoChangeLogs = result.logs || [];
                window.promoChangeLogs = promoChangeLogs; // <-- Tambahan agar bisa diakses renderPromoStatusTable
                renderPromoChangeLogTable();
                renderPromoStatusTable(); // <-- Render ulang tabel utama jika ada perubahan
            }
        } catch (error) {
            // Kosongkan tabel jika gagal
            document.getElementById('promo-change-log-tbody').innerHTML = '<tr><td colspan="8" class="text-center text-muted">Gagal memuat log perubahan.</td></tr>';
        }
    }

    // Render tabel log perubahan
    function renderPromoChangeLogTable() {
        const tbody = document.getElementById('promo-change-log-tbody');
        if (!tbody) return;
        if (!promoChangeLogs.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">Belum ada log perubahan.</td></tr>';
            renderChangeLogPagination(0);
            return;
        }
        
        // Paginasi: Hitung total halaman dan data yang akan ditampilkan
        const totalPages = Math.ceil(promoChangeLogs.length / itemsPerPage);
        const startIndex = (currentChangeLogPage - 1) * itemsPerPage;
        const endIndex = startIndex + itemsPerPage;
        const currentLogs = promoChangeLogs.slice(startIndex, endIndex);
        
        tbody.innerHTML = '';
        currentLogs.forEach(log => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${log.old_title || '-'}</td>
                <td><img src="${log.old_image_path ? IMAGE_DIR + log.old_image_path : 'https://placehold.co/80x80/EEE/31343C?text=N/A'}" style="width:80px;height:80px;object-fit:cover;"></td>
                <td>${log.new_title || '-'}</td>
                <td><img src="${log.new_image_path ? IMAGE_DIR + log.new_image_path : 'https://placehold.co/80x80/EEE/31343C?text=N/A'}" style="width:80px;height:80px;object-fit:cover;"></td>
                <td><span class="badge ${log.status === 'approved' ? 'badge-success' : log.status === 'rejected' ? 'badge-danger' : 'badge-warning'}">${log.status}</span></td>
                <td>${log.request_time || '-'}</td>
                <td>${log.approve_time || '-'}</td>
                <td>${log.reject_reason || '-'}</td>
            `;
            tbody.appendChild(tr);
        });
        
        renderChangeLogPagination(totalPages);
    }

    // Fungsi untuk render paginasi tabel log perubahan
    function renderChangeLogPagination(totalPages) {
        const paginationContainer = document.getElementById('change-log-pagination');
        if (!paginationContainer) return;
        
        if (totalPages <= 1) {
            paginationContainer.innerHTML = '';
            return;
        }
        
        let paginationHTML = `
            <div class="d-flex justify-content-between align-items-center">
                <div class="text-muted">
                    Halaman ${currentChangeLogPage} dari ${totalPages}
                </div>
                <div class="btn-group" role="group">
        `;
        
        // Tombol Previous
        if (currentChangeLogPage > 1) {
            paginationHTML += `
                <button type="button" class="btn btn-outline-primary btn-sm" onclick="changeChangeLogPage(${currentChangeLogPage - 1})">
                    <i class="fas fa-chevron-left"></i> Previous
                </button>
            `;
        } else {
            paginationHTML += `
                <button type="button" class="btn btn-outline-secondary btn-sm" disabled>
                    <i class="fas fa-chevron-left"></i> Previous
                </button>
            `;
        }
        
        // Tombol Next
        if (currentChangeLogPage < totalPages) {
            paginationHTML += `
                <button type="button" class="btn btn-outline-primary btn-sm" onclick="changeChangeLogPage(${currentChangeLogPage + 1})">
                    Next <i class="fas fa-chevron-right"></i>
                </button>
            `;
        } else {
            paginationHTML += `
                <button type="button" class="btn btn-outline-secondary btn-sm" disabled>
                    Next <i class="fas fa-chevron-right"></i>
                </button>
            `;
        }
        
        paginationHTML += `
                </div>
            </div>
        `;
        
        paginationContainer.innerHTML = paginationHTML;
    }

    // Fungsi untuk ganti halaman log perubahan
    function changeChangeLogPage(page) {
        currentChangeLogPage = page;
        renderPromoChangeLogTable();
    }

    // Counter karakter untuk judul di modal ganti promo
    const changeTitleInput = document.getElementById('change-title');
    const changeTitleCounter = document.getElementById('change-title-counter');
    if (changeTitleInput && changeTitleCounter) {
        const updateChangeTitleCounter = () => {
            const len = changeTitleInput.value.length;
            changeTitleCounter.textContent = `${len}/41 karakter`;
        };
        changeTitleInput.addEventListener('input', updateChangeTitleCounter);
        // Update counter saat modal dibuka/reset
        $('#changePromoModal').on('shown.bs.modal', updateChangeTitleCounter);
    }
    
    // Fungsi global untuk paginasi (agar bisa diakses dari onclick)
    window.changePromoPage = changePromoPage;
    window.changeChangeLogPage = changeChangeLogPage;
    
    // Inisialisasi halaman
    initializePage();
    
    // Event listener untuk tombol detail pembayaran
    document.addEventListener('click', async function(e) {
        if (e.target.classList.contains('payment-detail-btn')) {
            const promoId = e.target.dataset.id;
            await showPaymentDetail(promoId);
        }
    });
    
    // Event listener untuk tombol bayar sekarang
    document.addEventListener('click', async function(e) {
        if (e.target && e.target.id === 'pay-now-btn') {
            const promoId = e.target.dataset.promoId;
            try {
                const response = await fetch('/back-end/api/payment.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        action: 'create_payment',
                        promo_id: promoId
                    })
                });
                const result = await response.json();
                if (result.success && result.invoice_url) {
                    window.location.href = result.invoice_url;
                    return;
                }
                alert('Gagal membuat pembayaran: ' + (result.message || 'Unknown error'));
            } catch (error) {
                alert('Gagal membuat pembayaran: ' + (error && error.message ? error.message : error));
            }
        }
    });
    
    // Event listener untuk download receipt
    document.addEventListener('click', async function(e) {
        if (e.target.id === 'download-receipt-btn') {
            await downloadPaymentReceipt();
        }
    });
    
    // Fungsi untuk menampilkan detail pembayaran
    async function showPaymentDetail(promoId) {
        try {
            // Tampilkan modal
            $('#paymentDetailModal').modal('show');
            // Reset modal content
            document.getElementById('payment-loading').style.display = 'block';
            document.getElementById('payment-content').style.display = 'none';
            document.getElementById('payment-success').style.display = 'none';
            // Cek apakah sudah ada pembayaran
            const response = await fetch(`/back-end/api/payment.php?action=get_payment_details&promo_id=${promoId}`);
            const text = await response.text();
            let result;
            try {
                result = JSON.parse(text);
            } catch (e) {
                // Cek jika pesan error mengandung 'tidak ditemukan', baru buat pembayaran
                if (text.includes('Data pembayaran tidak ditemukan')) {
                    await createPayment(promoId, 'Otomatis membuat pembayaran baru...');
                    return;
                }
                alert('Gagal memuat detail pembayaran (bukan JSON valid): ' + text);
                return;
            }
            if (result.success) {
                // Jika status sudah paid, tampilkan detail pembayaran
                if (result.payment && result.payment.payment_status === 'paid') {
                    displayPaymentDetails(result.payment);
                    return;
                }
                // Jika status masih pending dan ada xendit_invoice_url, redirect ke Xendit
                if (result.payment && result.payment.payment_status === 'pending' && result.payment.xendit_invoice_url) {
                    window.location.href = result.payment.xendit_invoice_url;
                    return;
                }
                // Jika status lain, tetap tampilkan detail pembayaran
                displayPaymentDetails(result.payment);
            } else {
                // Jika gagal, coba buat payment baru
                await createPayment(promoId, result.message);
            }
        } catch (error) {
            alert('Gagal memuat detail pembayaran: ' + (error && error.message ? error.message : error));
            console.error('Error showing payment detail:', error);
        }
    }
    
    // Fungsi untuk membuat pembayaran baru
    async function createPayment(promoId, prevErrorMsg) {
        try {
            const response = await fetch('/back-end/api/payment.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_payment',
                    promo_id: promoId
                })
            });
            const result = await response.json();
            if (result.success && result.invoice_url) {
                window.location.href = result.invoice_url;
                return;
            }
            if (!result.success) {
                alert('Gagal membuat pembayaran: ' + (result.message || 'Unknown error'));
                return;
            }
        } catch (error) {
            alert('Gagal membuat pembayaran: ' + (error && error.message ? error.message : error));
            console.error('Error creating payment:', error);
        }
    }
    
    // Fungsi untuk menampilkan detail pembayaran
    function displayPaymentDetails(payment) {
        // Validasi data
        if (!payment || typeof payment !== 'object' || typeof payment.title === 'undefined') {
            alert('Data pembayaran belum tersedia atau belum lengkap. Silakan refresh atau cek kembali setelah pembayaran berhasil.');
            return;
        }
        // Sembunyikan loading
        document.getElementById('payment-loading').style.display = 'none';
        document.getElementById('payment-content').style.display = 'block';
        // Isi informasi promo
        document.getElementById('payment-promo-title').textContent = payment.title || '-';
        document.getElementById('payment-promo-type').textContent = payment.promo_type ? payment.promo_type.charAt(0).toUpperCase() + payment.promo_type.slice(1) : '-';
        document.getElementById('payment-promo-category').textContent = payment.promo_type_category ? payment.promo_type_category.charAt(0).toUpperCase() + payment.promo_type_category.slice(1) : '-';
        document.getElementById('payment-amount').textContent = formatRupiah(payment.amount);
        // Update status pembayaran
        const statusBadge = document.getElementById('payment-status-badge');
        const expiryTime = document.getElementById('payment-expiry-time');
        if (payment.payment_status === 'paid') {
            statusBadge.className = 'badge badge-success';
            statusBadge.textContent = 'Lunas';
            document.getElementById('payment-action-section').style.display = 'none';
            document.getElementById('payment-success').style.display = 'block';
            expiryTime.textContent = '-';
        } else if (payment.payment_status === 'expired') {
            statusBadge.className = 'badge badge-danger';
            statusBadge.textContent = 'Expired';
            document.getElementById('payment-action-section').style.display = 'none';
            expiryTime.textContent = 'Pembayaran sudah expired';
        } else {
            statusBadge.className = 'badge badge-warning';
            statusBadge.textContent = 'Menunggu Pembayaran';
            document.getElementById('payment-action-section').style.display = 'block';
            document.getElementById('payment-success').style.display = 'none';
            // Format expiry time
            if (payment.expiry_timestamp) {
                const expiryDate = new Date(payment.expiry_timestamp);
                expiryTime.textContent = expiryDate.toLocaleString('id-ID');
            }
        }
        // Simpan promo ID untuk pembayaran
        document.getElementById('pay-now-btn').dataset.promoId = payment.promo_id;
        document.getElementById('download-receipt-btn').dataset.promoId = payment.promo_id;
    }
    
    // Fungsi untuk download receipt
    async function downloadPaymentReceipt() {
        const promoId = document.getElementById('download-receipt-btn').dataset.promoId;
        
        try {
            const response = await fetch(`/back-end/api/generate_payment_pdf.php?promo_id=${promoId}`);
            const result = await response.json();
            
            if (result.success) {
                // Untuk demo, kita akan menampilkan HTML di tab baru
                const newWindow = window.open('', '_blank');
                newWindow.document.write(result.html);
                newWindow.document.close();
            } else {
                throw new Error(result.message);
            }
            
        } catch (error) {
            console.error('Error downloading receipt:', error);
            alert('Gagal download bukti pembayaran: ' + error.message);
        }
    }
});