document.addEventListener('DOMContentLoaded', () => {
    // CSRF Token Helper
    function getCsrfToken() {
        const metaTag = document.querySelector('meta[name="csrf-token"]');
        return metaTag ? metaTag.getAttribute('content') : null;
    }

    function getCsrfHeaders() {
        const token = getCsrfToken();
        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['X-CSRF-TOKEN'] = token;
        return headers;
    }

    const statsPending = document.getElementById('stats-pending');
    const statsPremiumActive = document.getElementById('stats-premium-active');
    const statsPremiumExpired = document.getElementById('stats-premium-expired');
    const statsRegularActive = document.getElementById('stats-regular-active');
    const statsRegularExpired = document.getElementById('stats-regular-expired');
    const statsTenants = document.getElementById('stats-tenants');
    const pendingList = document.getElementById('pending-list');
    const approvedList = document.getElementById('approved-list');
    const mainContainer = document.querySelector('.container-fluid');
    const dateElement = document.getElementById('current-date');
    const logTableBody = document.getElementById('log-table-body');
    const downloadLogBtn = document.getElementById('download-log-btn');
    const searchInput = document.getElementById('log-search-input');
    const startDateFilterInput = document.getElementById('start-date');
    const endDateFilterInput = document.getElementById('end-date');
    const resetFilterBtn = document.getElementById('reset-filter-btn');

    const PROMOS_API = `${window.LARAVEL_BASE}/admin/api/promos`;
    const DASHBOARD_API = `${window.LARAVEL_BASE}/admin/dashboard/data`;
    const IMAGE_DIR = `${window.LARAVEL_BASE}/data_image/`; // Definisikan direktori gambar

    let allPromos = [];
    let allLogs = [];
    let currentLogPage = 1;
    const logsPerPage = 5;

    // State paginasi
    let currentPagePending = 1;
    let currentPageApproved = 1;
    const promosPerPage = 3;
    const pendingPagination = document.getElementById('pending-pagination');
    const approvedPagination = document.getElementById('approved-pagination');

    const formatRupiah = (number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(number);

    function displayCurrentDate() {
        if (dateElement) dateElement.textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }

    async function loadStats() {
        try {
            let response = await fetch(DASHBOARD_API, { credentials: 'same-origin' });
            
            // Handle session expired
            if (typeof checkAuthResponse === 'function') {
                const checkedResponse = await checkAuthResponse(response);
                if (!checkedResponse) return; // Redirected to login
                response = checkedResponse;
            } else if (response.status === 401 || response.status === 403) {
                if (typeof handleAuthError === 'function') {
                    await handleAuthError(response, 'Sesi anda habis. Silakan login kembali.');
                    return;
                }
            }
            
            const result = await response.json();
            if (result.success && result.stats) {
                if (statsPending) statsPending.textContent = result.stats.pending || 0;
                if (statsPremiumActive) statsPremiumActive.textContent = result.stats.premium_active || 0;
                if (statsPremiumExpired) statsPremiumExpired.textContent = result.stats.premium_expired || 0;
                if (statsRegularActive) statsRegularActive.textContent = result.stats.regular_active || 0;
                if (statsRegularExpired) statsRegularExpired.textContent = result.stats.regular_expired || 0;
                if (statsTenants) statsTenants.textContent = result.stats.tenants || 0;
                // Hitung promo mendatang
                const upcomingCount = allPromos.filter(p => {
                    // PERBAIKAN: Tambahkan status 'aktif' ke filter
                    if (p.status !== 'approved' && p.status !== 'aktif') return false;
                    if (p.promo_type === 'tanggal' && p.start_date) {
                        return new Date(p.start_date) > now;
                    }
                    if (p.promo_type === 'jam' && p.start_date && p.start_time) {
                        return new Date(p.start_date + 'T' + p.start_time) > now;
                    }
                    return false;
                }).length;
                const statsUpcoming = document.getElementById('stats-upcoming');
                if (statsUpcoming) statsUpcoming.textContent = upcomingCount;
                
                // Tampilkan informasi promo premium yang sedang aktif
                const activePremium = allPromos.find(promo => {
                    // PERBAIKAN: Tambahkan status 'aktif' ke filter
                    if (promo.is_premium != 1 || (promo.status !== 'approved' && promo.status !== 'aktif')) return false;
                    
                    if (promo.premium_start_date && promo.premium_end_date) {
                        const now = new Date();
                        const startDate = new Date(promo.premium_start_date);
                        const endDate = new Date(promo.premium_end_date);
                        return now >= startDate && now <= endDate;
                    }
                    
                    return false;
                });
                
                // Tambahkan atau update info premium di dashboard
                let premiumInfo = document.getElementById('premium-info');
                if (!premiumInfo) {
                    premiumInfo = document.createElement('div');
                    premiumInfo.id = 'premium-info';
                    premiumInfo.className = 'alert alert-info mb-3';
                    const dashboardContainer = document.querySelector('.container-fluid');
                    if (dashboardContainer) {
                        dashboardContainer.insertBefore(premiumInfo, dashboardContainer.firstChild);
                    }
                }
                
                if (activePremium) {
                    const endDate = new Date(activePremium.premium_end_date);
                    premiumInfo.innerHTML = `
                        <i class="fas fa-star text-warning"></i>
                        <strong>Promo Premium Aktif:</strong> "${activePremium.title}" 
                        (Tenant: ${activePremium.tenant_name}) - 
                        Selesai: ${endDate.toLocaleDateString('id-ID')} ${endDate.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})}
                    `;
                    premiumInfo.style.display = 'block';
                } else {
                    premiumInfo.style.display = 'none';
                }
            }
        } catch (error) {
            console.error('Failed to load stats:', error);
        }
    }
    
    function renderPromoLists() {
        if (!pendingList || !approvedList) return;

        // --- Pending ---
        pendingList.innerHTML = '';
        const pendingPromos = allPromos.filter(p => p.status === 'pending');
        const totalPending = pendingPromos.length;
        const totalPendingPages = Math.ceil(totalPending / promosPerPage) || 1;
        if (currentPagePending > totalPendingPages) currentPagePending = totalPendingPages;
        const startPending = (currentPagePending - 1) * promosPerPage;
        const endPending = startPending + promosPerPage;
        const pendingToShow = pendingPromos.slice(startPending, endPending);
        if (pendingToShow.length === 0) {
            pendingList.innerHTML = '<p class="empty-message col-12">Tidak ada promo yang menunggu persetujuan.</p>';
        } else {
            pendingToShow.forEach(promo => pendingList.appendChild(createPromoCard(promo, 'pending')));
        }
        // Paginasi Pending
        if (pendingPagination) {
            pendingPagination.innerHTML = '';
            if (totalPendingPages > 1) {
                const prevBtn = document.createElement('button');
                prevBtn.textContent = 'Previous';
                prevBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                prevBtn.disabled = currentPagePending === 1;
                prevBtn.onclick = () => { currentPagePending--; renderPromoLists(); };
                const nextBtn = document.createElement('button');
                nextBtn.textContent = 'Next';
                nextBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                nextBtn.disabled = currentPagePending === totalPendingPages;
                nextBtn.onclick = () => { currentPagePending++; renderPromoLists(); };
                pendingPagination.appendChild(prevBtn);
                const pageInfo = document.createElement('span');
                pageInfo.textContent = ` Halaman ${currentPagePending} dari ${totalPendingPages} `;
                pendingPagination.appendChild(pageInfo);
                pendingPagination.appendChild(nextBtn);
            }
        }

        // --- Approved (semua yang sudah disetujui, baik masih aktif maupun sudah selesai) ---
        approvedList.innerHTML = '';
        // Tampilkan semua promo yang statusnya 'approved', 'aktif', atau 'finished'
        const now = new Date();
        const approvedPromos = allPromos.filter(p => {
            // PERBAIKAN: Tambahkan status 'aktif' ke filter
            if (!(p.status === 'approved' || p.status === 'aktif' || p.status === 'finished')) return false;
            // Jika promo mendatang, exclude dari approved
            if (p.status === 'approved' || p.status === 'aktif') {
                if (p.promo_type === 'tanggal' && p.start_date && new Date(p.start_date) > now) return false;
                if (p.promo_type === 'jam' && p.start_date && p.start_time && new Date(p.start_date + 'T' + p.start_time) > now) return false;
            }
            return true;
        });
        const totalApproved = approvedPromos.length;
        const totalApprovedPages = Math.ceil(totalApproved / promosPerPage) || 1;
        if (currentPageApproved > totalApprovedPages) currentPageApproved = totalApprovedPages;
        const startApproved = (currentPageApproved - 1) * promosPerPage;
        const endApproved = startApproved + promosPerPage;
        const approvedToShow = approvedPromos.slice(startApproved, endApproved);
        if (approvedToShow.length === 0) {
            approvedList.innerHTML = '<p class="empty-message col-12">Belum ada promo yang disetujui.</p>';
        } else {
            approvedToShow.sort((a,b) => new Date(b.approval_timestamp) - new Date(a.approval_timestamp));
            approvedToShow.forEach(promo => approvedList.appendChild(createPromoCard(promo, 'approved')));
        }
        // Paginasi Approved
        if (approvedPagination) {
            approvedPagination.innerHTML = '';
            if (totalApprovedPages > 1) {
                const prevBtn = document.createElement('button');
                prevBtn.textContent = 'Previous';
                prevBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                prevBtn.disabled = currentPageApproved === 1;
                prevBtn.onclick = () => { currentPageApproved--; renderPromoLists(); };
                const nextBtn = document.createElement('button');
                nextBtn.textContent = 'Next';
                nextBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                nextBtn.disabled = currentPageApproved === totalApprovedPages;
                nextBtn.onclick = () => { currentPageApproved++; renderPromoLists(); };
                approvedPagination.appendChild(prevBtn);
                const pageInfo = document.createElement('span');
                pageInfo.textContent = ` Halaman ${currentPageApproved} dari ${totalApprovedPages} `;
                approvedPagination.appendChild(pageInfo);
                approvedPagination.appendChild(nextBtn);
            }
        }

        // --- Upcoming (Coming Soon) ---
        const upcomingList = document.getElementById('upcoming-list');
        const upcomingPagination = document.getElementById('upcoming-pagination');
        upcomingList.innerHTML = '';
        // Promo kategori tanggal/jam yang sudah disetujui, tapi belum mulai
        const upcomingPromos = allPromos.filter(p => {
            if (p.status !== 'approved') return false;
            if (p.promo_type === 'tanggal' && p.start_date) {
                return new Date(p.start_date) > now;
            }
            if (p.promo_type === 'jam' && p.start_date && p.start_time) {
                return new Date(p.start_date + 'T' + p.start_time) > now;
            }
            return false;
        });
        const totalUpcoming = upcomingPromos.length;
        const totalUpcomingPages = Math.ceil(totalUpcoming / promosPerPage) || 1;
        if (!window.currentPageUpcoming) window.currentPageUpcoming = 1;
        if (window.currentPageUpcoming > totalUpcomingPages) window.currentPageUpcoming = totalUpcomingPages;
        const startUpcoming = (window.currentPageUpcoming - 1) * promosPerPage;
        const endUpcoming = startUpcoming + promosPerPage;
        const upcomingToShow = upcomingPromos.slice(startUpcoming, endUpcoming);
        if (upcomingToShow.length === 0) {
            upcomingList.innerHTML = '<p class="empty-message col-12">Tidak ada promo mendatang.</p>';
        } else {
            upcomingToShow.forEach(promo => upcomingList.appendChild(createPromoCard({...promo, _comingSoon: true}, 'upcoming')));
        }
        // Paginasi Upcoming
        if (upcomingPagination) {
            upcomingPagination.innerHTML = '';
            if (totalUpcomingPages > 1) {
                const prevBtn = document.createElement('button');
                prevBtn.textContent = 'Previous';
                prevBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                prevBtn.disabled = window.currentPageUpcoming === 1;
                prevBtn.onclick = () => { window.currentPageUpcoming--; renderPromoLists(); };
                const nextBtn = document.createElement('button');
                nextBtn.textContent = 'Next';
                nextBtn.className = 'btn btn-sm btn-outline-primary mx-1';
                nextBtn.disabled = window.currentPageUpcoming === totalUpcomingPages;
                nextBtn.onclick = () => { window.currentPageUpcoming++; renderPromoLists(); };
                upcomingPagination.appendChild(prevBtn);
                const pageInfo = document.createElement('span');
                pageInfo.textContent = ` Halaman ${window.currentPageUpcoming} dari ${totalUpcomingPages} `;
                upcomingPagination.appendChild(pageInfo);
                upcomingPagination.appendChild(nextBtn);
            }
        }
    }
    
    function createPromoCard(promo, type) {
        const card = document.createElement('div');
        card.className = 'promo-card';
        card.id = `promo-${promo.id}`;
    
        // Perbaiki URL gambar
        const imageUrl = promo.image_path ? IMAGE_DIR + promo.image_path : 'https://placehold.co/330x420/EEE/31343C?text=No+Image';
        let actionBlock = '', promoDetailsHTML = '';
    
        if (type === 'pending') {
            actionBlock = `
                <div class="promo-actions">
                    <button class="btn btn-sm btn-success approve-btn" data-id="${promo.id}">Setujui</button>
                    <button class="btn btn-sm btn-warning reject-btn" data-id="${promo.id}">Tolak</button>
                    <button class="btn btn-sm btn-info view-desc-btn" data-id="${promo.id}">Lihat Deskripsi</button>
                </div>`;
            // Tampilkan detail sesuai kategori promo
            let categoryDetails = '';
            if (promo.promo_type === 'tanggal') {
                categoryDetails = `
                    <p><strong>Jenis Promo:</strong> Berdasarkan Tanggal</p>
                    <p><strong>Tanggal Mulai:</strong> ${promo.start_date || '-'}</p>
                    <p><strong>Tanggal Selesai:</strong> ${promo.end_date || '-'}</p>
                    <p><strong>Paket Klik:</strong> ${parseInt(promo.click_quota).toLocaleString('id-ID')} Klik</p>
                `;
            } else if (promo.promo_type === 'jam') {
                categoryDetails = `
                    <p><strong>Jenis Promo:</strong> Berdasarkan Jam</p>
                    <p><strong>Tanggal Mulai:</strong> ${promo.start_date || '-'}</p>
                    <p><strong>Tanggal Selesai:</strong> ${promo.end_date || '-'}</p>
                    <p><strong>Jam Mulai:</strong> ${promo.start_time || '-'}</p>
                    <p><strong>Jam Selesai:</strong> ${promo.end_time || '-'}</p>
                    <p><strong>Paket Klik:</strong> ${parseInt(promo.click_quota).toLocaleString('id-ID')} Klik</p>
                `;
            } else {
                // Default untuk kategori klik atau legacy
                categoryDetails = `
                    <p><strong>Jenis Promo:</strong> Berdasarkan Klik</p>
                    <p><strong>Paket Dipilih:</strong> ${parseInt(promo.click_quota).toLocaleString('id-ID')} Klik</p>
                `;
            }
            
            promoDetailsHTML = `
                <p><strong>Tenant:</strong> ${promo.tenant_name}</p>
                <p><strong>Diajukan:</strong> ${new Date(promo.submission_timestamp).toLocaleDateString('id-ID')}</p>
                <hr>
                ${categoryDetails}
                <p><strong>Biaya:</strong> ${formatRupiah(promo.price)}</p>`;
        } else {
            const isPremium = promo.is_premium == 1;
            const clicks = parseInt(promo.clicks_achieved) || 0;
            const quota = parseInt(promo.click_quota) || 0; // Selalu ambil quota asli, tidak peduli premium atau tidak
            let isFinished = false;
            // Perbaikan: logika selesai untuk kategori tanggal/jam
            if (promo.promo_type === 'tanggal') {
                // Selesai jika hari ini > end_date
                if (promo.end_date) {
                    const now = new Date();
                    const endDate = new Date(promo.end_date);
                    isFinished = now > endDate;
                }
            } else if (promo.promo_type === 'jam') {
                // Selesai jika hari ini > end_date atau jam sekarang > end_time di end_date
                if (promo.end_date && promo.end_time) {
                    const now = new Date();
                    const endDateTime = new Date(promo.end_date + 'T' + promo.end_time);
                    isFinished = now > endDateTime;
                }
            } else {
                // Default/klik: selesai jika klik tercapai
                isFinished = quota > 0 && clicks >= quota;
            }
            
            // Untuk premium, selesai berdasarkan kategori yang dipilih tenant, bukan tanggal premium
            if (isPremium && promo.promo_type_category === 'premium') {
                if (promo.promo_type === 'klik' || !promo.promo_type) {
                    // Premium kategori klik: selesai jika klik tercapai
                    isFinished = quota > 0 && clicks >= quota;
                } else if (promo.promo_type === 'tanggal') {
                    // Premium kategori tanggal: selesai jika tanggal promo selesai
                    if (promo.end_date) {
                        const now = new Date();
                        const endDate = new Date(promo.end_date);
                        isFinished = now > endDate;
                    }
                } else if (promo.promo_type === 'jam') {
                    // Premium kategori jam: selesai jika jam promo selesai
                    if (promo.end_date && promo.end_time) {
                        const now = new Date();
                        const endDateTime = new Date(promo.end_date + 'T' + promo.end_time);
                        isFinished = now > endDateTime;
                    }
                }
            }
            const percentage = quota > 0 ? (clicks / quota) * 100 : 0;
            const isPremiumFinished = isPremium && promo.premium_end_date && new Date() > new Date(promo.premium_end_date);
            let statusText, statusClass;
            if (type === 'upcoming' || promo._comingSoon) {
                statusText = 'Coming Soon!';
                statusClass = 'status-tag-admin info';
            } else {
                // Untuk premium, status berdasarkan kategori yang dipilih tenant
                if (isPremium && promo.promo_type_category === 'premium') {
                    statusText = isFinished ? 'Premium Selesai' : 'Premium Aktif';
                    statusClass = isFinished ? 'status-tag-admin expired' : 'status-tag-admin countdown';
                } else {
                    statusText = isFinished ? 'Selesai' : (isPremiumFinished ? 'Premium Selesai' : 'Aktif');
                    statusClass = isFinished || isPremiumFinished ? 'status-tag-admin expired' : 'status-tag-admin countdown';
                }
            }
            const isPaused = isPremium && promo.premium_pause_start;
    
            let statusContent = '';
            if (isPremium && promo.premium_start_date && promo.premium_end_date && !isPaused) {
                const startDate = new Date(promo.premium_start_date);
                const endDate = new Date(promo.premium_end_date);
                const now = new Date();
                
                // Tampilkan sesuai kategori promo yang dipilih tenant, bukan tanggal premium
                if (promo.promo_type === 'klik' || !promo.promo_type) {
                    // Untuk kategori klik, tampilkan progress bar dengan badge premium
                    statusContent = `
                        <div class="progress" style="height: 20px;">
                            <div class="progress-bar ${isFinished ? 'bg-secondary' : 'bg-success'}" role="progressbar" style="width: ${percentage}%"></div>
                        </div>
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-star"></i> Premium</span>
                            ${clicks.toLocaleString('id-ID')} / ${quota.toLocaleString('id-ID')}
                        </div>
                    `;
                } else if (promo.promo_type === 'tanggal') {
                    // Untuk kategori tanggal, tampilkan tanggal promo dengan badge premium
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-star"></i> Premium</span>
                            <i class="fas fa-calendar-alt"></i> ${promo.start_date || '-'} s/d ${promo.end_date || '-'}
                        </div>
                    `;
                } else if (promo.promo_type === 'jam') {
                    // Untuk kategori jam, tampilkan jam promo dengan badge premium
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-star"></i> Premium</span>
                            <i class="fas fa-clock"></i> ${promo.start_date || '-'} ${promo.start_time || ''} s/d ${promo.end_date || '-'} ${promo.end_time || ''}
                        </div>
                    `;
                }
            } else if (isPremium && promo.premium_end_date && new Date() > new Date(promo.premium_end_date)) {
                // Premium sudah selesai - tampilkan sesuai kategori dengan badge premium selesai
                if (promo.promo_type === 'klik' || !promo.promo_type) {
                    statusContent = `
                        <div class="progress" style="height: 20px;">
                            <div class="progress-bar bg-secondary" role="progressbar" style="width: ${percentage}%"></div>
                        </div>
                        <div class="text-center small">
                            <span class="badge badge-secondary mr-1"><i class="fas fa-star"></i> Premium Selesai</span>
                            ${clicks.toLocaleString('id-ID')} / ${quota.toLocaleString('id-ID')}
                        </div>
                    `;
                } else if (promo.promo_type === 'tanggal') {
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-secondary mr-1"><i class="fas fa-star"></i> Premium Selesai</span>
                            <i class="fas fa-calendar-alt"></i> ${promo.start_date || '-'} s/d ${promo.end_date || '-'}
                        </div>
                    `;
                } else if (promo.promo_type === 'jam') {
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-secondary mr-1"><i class="fas fa-star"></i> Premium Selesai</span>
                            <i class="fas fa-clock"></i> ${promo.start_date || '-'} ${promo.start_time || ''} s/d ${promo.end_date || '-'} ${promo.end_time || ''}
                        </div>
                    `;
                }
            } else if (isPaused && promo.premium_pause_start) {
                const pauseStart = new Date(promo.premium_pause_start);
                const now = new Date();
                const diffMs = now - pauseStart;
                const diffSec = Math.floor(diffMs / 1000);
                const hours = Math.floor(diffSec / 3600);
                const minutes = Math.floor((diffSec % 3600) / 60);
                const seconds = diffSec % 60;
                
                // Tampilkan sesuai kategori dengan badge premium ditunda
                if (promo.promo_type === 'klik' || !promo.promo_type) {
                    statusContent = `
                        <div class="progress" style="height: 20px;">
                            <div class="progress-bar bg-warning" role="progressbar" style="width: ${percentage}%"></div>
                        </div>
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-pause-circle"></i> Premium Ditunda</span>
                            ${clicks.toLocaleString('id-ID')} / ${quota.toLocaleString('id-ID')}<br>
                            <small class="text-muted">Tunda: ${hours}j ${minutes}m ${seconds}s</small>
                        </div>
                    `;
                } else if (promo.promo_type === 'tanggal') {
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-pause-circle"></i> Premium Ditunda</span>
                            <i class="fas fa-calendar-alt"></i> ${promo.start_date || '-'} s/d ${promo.end_date || '-'}<br>
                            <small class="text-muted">Tunda: ${hours}j ${minutes}m ${seconds}s</small>
                        </div>
                    `;
                } else if (promo.promo_type === 'jam') {
                    statusContent = `
                        <div class="text-center small">
                            <span class="badge badge-warning mr-1"><i class="fas fa-pause-circle"></i> Premium Ditunda</span>
                            <i class="fas fa-clock"></i> ${promo.start_date || '-'} ${promo.start_time || ''} s/d ${promo.end_date || '-'} ${promo.end_time || ''}<br>
                            <small class="text-muted">Tunda: ${hours}j ${minutes}m ${seconds}s</small>
                        </div>
                    `;
                }
            } else {
                // Progress bar dan label sesuai kategori
                if (promo.promo_type === 'klik' || !promo.promo_type) {
                    statusContent = `
                        <div class="progress" style="height: 20px;">
                            <div class="progress-bar ${isFinished ? 'bg-secondary' : 'bg-success'}" role="progressbar" style="width: ${percentage}%"></div>
                        </div>
                        <div class="text-center small">${clicks.toLocaleString('id-ID')} / ${quota.toLocaleString('id-ID')}</div>
                    `;
                } else if (promo.promo_type === 'tanggal') {
                    statusContent = `
                        <div class="text-center small">
                            <i class="fas fa-calendar-alt"></i> ${promo.start_date || '-'} s/d ${promo.end_date || '-'}
                        </div>
                    `;
                } else if (promo.promo_type === 'jam') {
                    statusContent = `
                        <div class="text-center small">
                            <i class="fas fa-clock"></i> ${promo.start_date || '-'} ${promo.start_time || ''} s/d ${promo.end_date || '-'} ${promo.end_time || ''}
                        </div>
                    `;
                }
            }
    
            let actionBtn = '';
            if (isFinished) {
                actionBtn = `<button class="btn btn-sm btn-secondary" disabled>Promo Selesai</button>`;
            } else if (isPremium && !isPaused) {
                // Untuk premium kategori tenant, cek berdasarkan kategori yang dipilih
                if (promo.promo_type_category === 'premium') {
                    if (isFinished) {
                        actionBtn = `<button class="btn btn-sm btn-secondary" disabled>Premium Selesai</button>`;
                    } else {
                        actionBtn = `<button class="btn btn-sm btn-warning pause-premium-btn" data-id="${promo.id}">Tunda Premium</button>`;
                    }
                } else {
                    // Logika lama untuk premium berdasarkan tanggal
                    const now = new Date();
                    const endDate = new Date(promo.premium_end_date);
                    const isPremiumFinished = now > endDate;
                    
                    if (isPremiumFinished) {
                        actionBtn = `<button class="btn btn-sm btn-secondary" disabled>Premium Selesai</button>`;
                    } else {
                        actionBtn = `<button class="btn btn-sm btn-warning pause-premium-btn" data-id="${promo.id}">Tunda Premium</button>`;
                    }
                }
            } else if (isPaused) {
                actionBtn = `<button class="btn btn-sm btn-success resume-premium-btn" data-id="${promo.id}">Lanjutkan Premium</button>`;
            } else {
                actionBtn = `<button class="btn btn-sm btn-secondary" disabled>Promo Biasa</button>`;
            }
    
            let paymentNote = '';
            // Hanya tampilkan "Menunggu Pembayaran Tenant" jika:
            // 1. Status promo bukan 'aktif' (masih 'approved' atau 'menunggu pembayaran')
            // 2. Payment status bukan 'paid'
            // Jika status sudah 'aktif', berarti sudah dibayar dan tidak perlu tampilkan pesan ini
            if (promo.status !== 'aktif' && promo.payment_status !== 'paid') {
                paymentNote = `<div class='text-danger small mt-1'><i class='fas fa-info-circle'></i> <b>Menunggu Pembayaran Tenant</b></div>`;
            }
            // Tentukan label jenis promo (biasa/premium)
            let jenisPromoLabel = '';
            if (promo.promo_type_category === 'premium') {
                jenisPromoLabel = `<div class="text-center mt-2"><span class="badge badge-warning">Promo Premium</span></div>`;
            } else {
                jenisPromoLabel = `<div class="text-center mt-2"><span class="badge badge-secondary">Promo Biasa</span></div>`;
            }
            // Kembalikan urutan: Nama tenant, paymentNote, detail lain, statusContent, lalu jenis promo
            promoDetailsHTML = `
                <p><strong>Tenant:</strong> ${promo.tenant_name}</p>
                ${paymentNote}
                <p><strong>Diajukan:</strong> ${new Date(promo.submission_timestamp).toLocaleDateString('id-ID')}</p>
                <hr>
                <p><strong>Jenis Promo:</strong> ${promo.promo_type || '-'}</p>
                <p><strong>Paket Klik:</strong> ${parseInt(promo.click_quota).toLocaleString('id-ID')} Klik</p>
                <p><strong>Biaya:</strong> ${formatRupiah(promo.price)}</p>
                ${statusContent}
                ${jenisPromoLabel}`;
        }
    
        let kategoriPromo = '-';
        if (promo.promo_type === 'tanggal') kategoriPromo = 'Tanggal';
        else if (promo.promo_type === 'jam') kategoriPromo = 'Jam';
        else if (promo.promo_type === 'klik') kategoriPromo = 'Klik';
        
        // Tambahkan banner premium jika tenant memilih promo premium
        let premiumBanner = '';
        if (promo.promo_type_category === 'premium') {
            premiumBanner = '<div class="premium-banner"><i class="fas fa-star"></i> PREMIUM</div>';
        }
    
        card.innerHTML = `
            <img src="${imageUrl}" alt="Promo Image" onerror="this.onerror=null;this.src='https://placehold.co/330x420/EEE/31343C?text=Error';">
            ${premiumBanner}
            <div class="promo-info">
                <h3>${promo.title}</h3>
                <div><strong>Kategori Promo:</strong> <span class="badge badge-info">${kategoriPromo}</span></div>
                ${promoDetailsHTML}
            </div>
            ${actionBlock}`;

        // Tambahkan modal popup deskripsi jika belum ada
        if (!document.getElementById('desc-modal')) {
            const modal = document.createElement('div');
            modal.id = 'desc-modal';
            modal.style.display = 'none';
            modal.style.position = 'fixed';
            modal.style.top = '0';
            modal.style.left = '0';
            modal.style.width = '100vw';
            modal.style.height = '100vh';
            modal.style.background = 'rgba(0,0,0,0.4)';
            modal.style.zIndex = '9999';
            modal.innerHTML = `
                <div style="background:#fff;max-width:500px;margin:10vh auto;padding:24px 24px 16px 24px;border-radius:8px;box-shadow:0 2px 16px #0002;position:relative;">
                    <h5>Deskripsi Promo</h5>
                    <div id="desc-modal-content" style="white-space:pre-line;max-height:300px;overflow-y:auto;overflow-x:hidden;word-break:break-word;margin-bottom:16px;"></div>
                    <button id="desc-modal-close" class="btn btn-secondary btn-sm" style="position:absolute;top:8px;right:8px;">Tutup</button>
                </div>
            `;
            document.body.appendChild(modal);
            document.getElementById('desc-modal-close').onclick = function() {
                modal.style.display = 'none';
            };
        }
        // Event delegation untuk tombol lihat deskripsi
        document.addEventListener('click', function(e) {
            const btn = e.target.closest('.view-desc-btn');
            if (btn) {
                const id = btn.getAttribute('data-id');
                const promo = allPromos.find(p => p.id == id);
                const modal = document.getElementById('desc-modal');
                const content = document.getElementById('desc-modal-content');
                if (promo && modal && content) {
                    content.textContent = promo.description || 'Deskripsi tidak tersedia.';
                    modal.style.display = 'block';
                }
            }
        });
        return card;
    }
    
    function renderActivityLog() {
        if (!logTableBody) return;
    
        const searchTerm = searchInput.value.toLowerCase();
        const startDate = startDateFilterInput.value ? new Date(startDateFilterInput.value).getTime() : null;
        let endDate = endDateFilterInput.value ? new Date(endDateFilterInput.value) : null;
        if(endDate) endDate.setHours(23, 59, 59, 999);
        const endDateMs = endDate ? endDate.getTime() : null;

        const filteredLogs = allLogs.filter(log => {
            const logDate = new Date(log.log_timestamp).getTime();
            const matchesSearch = searchTerm ? (log.promo_title?.toLowerCase().includes(searchTerm) || log.tenant_name?.toLowerCase().includes(searchTerm)) : true;
            const matchesStart = startDate ? logDate >= startDate : true;
            const matchesEnd = endDateMs ? logDate <= endDateMs : true;
            return matchesSearch && matchesStart && matchesEnd;
        });

        // PAGINASI LOG
        const totalLogPages = Math.ceil(filteredLogs.length / logsPerPage) || 1;
        if (currentLogPage > totalLogPages) currentLogPage = totalLogPages;
        const startIdx = (currentLogPage - 1) * logsPerPage;
        const endIdx = startIdx + logsPerPage;
        const logsToShow = filteredLogs.slice(startIdx, endIdx);

        logTableBody.innerHTML = '';
        if (logsToShow.length === 0) {
            logTableBody.innerHTML = '<tr><td colspan="11" class="text-center">Tidak ada data log yang cocok.</td></tr>';
        } else {
            logsToShow.forEach(log => {
                const promo = allPromos.find(p => p.id === log.promo_id);
                const isPremium = (promo ? promo.is_premium == 1 : log.is_premium == 1);
                const clicksAchieved = parseInt(log.clicks_achieved) || (promo ? (parseInt(promo.clicks_achieved) || 0) : 0);
                const clickQuota = isPremium ? '-' : (parseInt(log.click_quota) || (promo ? (parseInt(promo.click_quota) || 0) : 0));
                const clicksRemaining = isPremium ? '-' : Math.max(0, clickQuota - clicksAchieved);
                
                // Tampilkan informasi kategori promo
                let promoType = 'Klik';
                let timeInfo = '-';
                
                if (promo) {
                    if (promo.promo_type === 'tanggal') {
                        promoType = 'Tanggal';
                        timeInfo = `${promo.start_date || '-'} s/d ${promo.end_date || '-'}`;
                    } else if (promo.promo_type === 'jam') {
                        promoType = 'Jam';
                        timeInfo = `${promo.start_date || '-'} ${promo.start_time || ''} s/d ${promo.end_date || '-'} ${promo.end_time || ''}`;
                    } else {
                        promoType = 'Klik';
                        timeInfo = '-';
                    }
                }
                
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${new Date(log.log_timestamp).toLocaleString('id-ID')}</td>
                    <td>${log.promo_title || (promo ? promo.title : '')}</td>
                    <td>${log.tenant_name || (promo ? promo.tenant_name : '')}</td>
                    <td>${promoType}</td>
                    <td>${timeInfo}</td>
                    <td>${formatRupiah(log.price || (promo ? promo.price : 0))}</td>
                    <td class="text-center">${clickQuota}</td>
                    <td class="text-center">${clicksAchieved}</td>
                    <td class="text-center">${clicksRemaining}</td>
                    <td>${log.action}</td>
                    <td class="text-center"><button class="btn btn-sm btn-danger log-delete-btn" data-log-id="${log.id}" title="Hapus Log"><i class="fas fa-trash"></i></button></td>
                `;
                logTableBody.appendChild(row);
            });
        }
        // PAGINASI BUTTONS
        const logPagination = document.getElementById('log-pagination');
        if (logPagination) {
            logPagination.innerHTML = '';
            if (totalLogPages > 1) {
                const prevBtn = document.createElement('button');
                prevBtn.textContent = 'Previous';
                prevBtn.className = 'btn pagination-btn';
                prevBtn.disabled = currentLogPage === 1;
                prevBtn.onclick = () => { currentLogPage--; renderActivityLog(); };
                const nextBtn = document.createElement('button');
                nextBtn.textContent = 'Next';
                nextBtn.className = 'btn pagination-btn';
                nextBtn.disabled = currentLogPage === totalLogPages;
                nextBtn.onclick = () => { currentLogPage++; renderActivityLog(); };
                logPagination.appendChild(prevBtn);
                const pageInfo = document.createElement('span');
                pageInfo.textContent = ` Halaman ${currentLogPage} dari ${totalLogPages} `;
                logPagination.appendChild(pageInfo);
                logPagination.appendChild(nextBtn);
            }
        }
    }

    async function approvePromo(id) {
        // Cari data promo untuk cek apakah tenant memilih premium
        const promo = allPromos.find(p => p.id == id);
        
        if (promo && promo.promo_type_category === 'premium') {
            // Jika tenant memilih premium, set otomatis sebagai premium
            const now = new Date();
            const startDateTime = now.toISOString().slice(0, 19).replace('T', ' ');
            
            // Set end date 30 hari dari sekarang (atau sesuai kebutuhan)
            const endDate = new Date(now);
            endDate.setDate(endDate.getDate() + 30);
            const endDateTime = endDate.toISOString().slice(0, 19).replace('T', ' ');
            
            await fetch(`${PROMOS_API}/${id}/approve-premium`, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                credentials: 'same-origin',
                body: JSON.stringify({ 
                    premium_start_date: startDateTime,
                    premium_end_date: endDateTime
                })
            });
        } else {
            // Approve biasa
            await fetch(`${PROMOS_API}/${id}/approve`, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                credentials: 'same-origin'
            });
        }
        loadAllData();
    }
    
    async function rejectPromo(id) {
        const reason = prompt("Masukkan alasan penolakan:");
        if (reason) {
            await fetch(`${PROMOS_API}/${id}/reject`, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                credentials: 'same-origin',
                body: JSON.stringify({ reason })
            });
            loadAllData();
        }
    }
    
    async function deletePromo(id) {
        if (confirm('Anda yakin ingin menghapus promo ini? Aksi ini juga akan menghapus gambar terkait dari server.')) {
            await fetch(`${PROMOS_API}?id=${id}`, { 
                method: 'DELETE',
                headers: getCsrfHeaders(),
                credentials: 'same-origin'
            });
            loadAllData();
        }
    }
    
    async function deleteLog(logId) {
        if (confirm('Yakin ingin menghapus log ini?')) {
            await fetch(`api/dashboard.php?log_id=${logId}`, { method: 'DELETE' });
            loadAllData();
        }
    }
    
    async function makePremium(id) {
        // Cek apakah sudah ada promo premium yang aktif (tidak termasuk yang ditunda)
        const activePremium = allPromos.find(promo => {
            if (promo.is_premium != 1 || promo.status !== 'approved') return false;
            
            // Skip promo yang sedang ditunda
            if (promo.premium_pause_start) return false;
            
            if (promo.premium_start_date && promo.premium_end_date) {
                const now = new Date();
                const startDate = new Date(promo.premium_start_date);
                const endDate = new Date(promo.premium_end_date);
                return now >= startDate && now <= endDate;
            }
            
            return false;
        });
        
        if (activePremium) {
            const endDate = new Date(activePremium.premium_end_date);
            alert(`Sudah ada promo premium yang aktif: "${activePremium.title}"\nAkan selesai pada: ${endDate.toLocaleDateString('id-ID')} ${endDate.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})}\n\nHanya boleh ada satu promo premium yang aktif pada satu waktu.`);
            return;
        }
        
        // Tampilkan modal untuk input tanggal premium
        showPremiumModal(id);
    }
    
    function showPremiumModal(promoId) {
        // Buat modal HTML
        const modalHTML = `
            <div class="modal fade" id="premiumModal" tabindex="-1" role="dialog">
                <div class="modal-dialog" role="document">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">Jadikan Premium</h5>
                            <button type="button" class="close" data-dismiss="modal">
                                <span>&times;</span>
                            </button>
                        </div>
                        <div class="modal-body">
                            <form id="premium-form">
                                <input type="hidden" id="premium-promo-id" value="${promoId}">
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="form-group">
                                            <label for="premium-start-date">Tanggal Mulai</label>
                                            <input type="date" class="form-control" id="premium-start-date" required>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="form-group">
                                            <label for="premium-start-time">Jam Mulai</label>
                                            <input type="time" class="form-control" id="premium-start-time" required>
                                        </div>
                                    </div>
                                </div>
                                <div class="row">
                                    <div class="col-md-6">
                                        <div class="form-group">
                                            <label for="premium-end-date">Tanggal Selesai</label>
                                            <input type="date" class="form-control" id="premium-end-date" required>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <div class="form-group">
                                            <label for="premium-end-time">Jam Selesai</label>
                                            <input type="time" class="form-control" id="premium-end-time" required>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-dismiss="modal">Batal</button>
                            <button type="button" class="btn btn-primary" id="btn-submit-premium">Jadikan Premium</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // Hapus modal lama jika ada
        const oldModal = document.getElementById('premiumModal');
        if (oldModal) {
            oldModal.remove();
        }
        
        // Tambahkan modal baru ke body
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        
        // Set tanggal default (hari ini untuk mulai, besok untuk selesai)
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        
        document.getElementById('premium-start-date').value = today.toISOString().split('T')[0];
        document.getElementById('premium-start-time').value = '00:00';
        document.getElementById('premium-end-date').value = tomorrow.toISOString().split('T')[0];
        document.getElementById('premium-end-time').value = '23:59';
        
        // Tampilkan modal
        $('#premiumModal').modal('show');

        // Tambahkan event listener untuk tombol submit premium
        document.getElementById('btn-submit-premium').addEventListener('click', submitPremium);

        // Bersihkan event listener & modal saat modal ditutup
        $('#premiumModal').on('hidden.bs.modal', function () {
            document.activeElement.blur();
            document.getElementById('btn-submit-premium').removeEventListener('click', submitPremium);
            document.getElementById('premiumModal').remove();
        });
    }
    
    async function submitPremium() {
        const promoId = document.getElementById('premium-promo-id').value;
        const startDate = document.getElementById('premium-start-date').value;
        const startTime = document.getElementById('premium-start-time').value;
        const endDate = document.getElementById('premium-end-date').value;
        const endTime = document.getElementById('premium-end-time').value;
        
        console.log('Submit Premium Data:', { promoId, startDate, startTime, endDate, endTime });
        
        if (!startDate || !startTime || !endDate || !endTime) {
            alert('Semua field harus diisi!');
            return;
        }
        
        const startDateTime = `${startDate} ${startTime}:00`;
        const endDateTime = `${endDate} ${endTime}:00`;
        
        console.log('DateTime:', { startDateTime, endDateTime });
        
        // Validasi tanggal
        if (new Date(startDateTime) >= new Date(endDateTime)) {
            alert('Tanggal selesai harus lebih besar dari tanggal mulai!');
            return;
        }
        
        try {
            const requestData = { 
                id: promoId, 
                action: 'make_premium',
                premium_start_date: startDateTime,
                premium_end_date: endDateTime
            };
            
            console.log('Request Data:', requestData);
            
            const response =             await fetch(`${PROMOS_API}/${requestData.id}/approve-premium`, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                credentials: 'same-origin',
                body: JSON.stringify({
                    premium_start_date: requestData.premium_start_date,
                    premium_end_date: requestData.premium_end_date
                })
            });
            
            console.log('Response status:', response.status);
            
            const result = await response.json();
            console.log('Response result:', result);
            
            if (result.success) {
                $('#premiumModal').modal('hide');
                loadAllData();
                alert('Promo berhasil dijadikan Premium!');
            } else {
                alert('Error: ' + result.message);
            }
        } catch (error) {
            console.error('Error making premium:', error);
            alert('Terjadi kesalahan saat menjadikan premium: ' + error.message);
        }
    }
    
    async function removePremium(id) {
        if (confirm('Hapus status Premium dari promo ini? Promo ini akan kembali ke banner biasa.')) {
            await fetch(PROMOS_API, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                body: JSON.stringify({ id, action: 'remove_premium' })
            });
            loadAllData();
        }
    }
    
    async function loadAllData() {
        try {
            const [promoRes, dashboardRes] = await Promise.all([
                fetch(PROMOS_API, { credentials: 'same-origin' }),
                fetch(DASHBOARD_API, { credentials: 'same-origin' })
            ]);
            const promoResult = await promoRes.json();
            const dashboardResult = await dashboardRes.json();

            if (promoResult.success) allPromos = promoResult.data || [];
            if (dashboardResult.success && dashboardResult.activityLog) allLogs = dashboardResult.activityLog || [];

            displayCurrentDate();
            loadStats();
            renderPromoLists();
            renderActivityLog();
            
            if(window.updateDashboardCharts) window.updateDashboardCharts();

        } catch (error) {
            console.error('Failed to load all data:', error);
            mainContainer.innerHTML = `<p class="text-center text-danger">Gagal memuat data dari server.</p>`;
        }
    }

    if (mainContainer) {
        mainContainer.addEventListener('click', e => {
            const button = e.target.closest('button');
            if (!button) return;
    
            const id = button.dataset.id;
            if (button.classList.contains('approve-btn')) approvePromo(id);
            else if (button.classList.contains('reject-btn')) rejectPromo(id);
                            // Tombol "Jadikan Premium" sudah dihilangkan
            else if (button.classList.contains('remove-premium-btn')) removePremium(id);
            else if (button.classList.contains('pause-premium-btn')) pausePremium(id);
            else if (button.classList.contains('resume-premium-btn')) resumePremium(id);
            else if (button.classList.contains('log-delete-btn')) deleteLog(button.dataset.logId);
        });
    }
    
    [searchInput, startDateFilterInput, endDateFilterInput].forEach(el => {
        if (el) el.addEventListener('input', renderActivityLog);
    });
    if (resetFilterBtn) {
        resetFilterBtn.addEventListener('click', () => {
            searchInput.value = '';
            startDateFilterInput.value = '';
            endDateFilterInput.value = '';
            renderActivityLog();
        });
    }
    
    if (downloadLogBtn) {
        downloadLogBtn.addEventListener('click', () => {
            const headers = "Tanggal & Waktu,Judul Promo,Tenant,Nominal (Rp),Paket Klik,Klik Tercapai,Sisa Klik,Aksi\n";
            const csvRows = allLogs.map(log => {
                const promo = allPromos.find(p => p.id === log.promo_id) || {};
                const isPremium = (promo ? promo.is_premium == 1 : log.is_premium == 1);
                const clicksAchieved = parseInt(log.clicks_achieved) || (promo ? (parseInt(promo.clicks_achieved) || 0) : 0);
                const clickQuota = isPremium ? '-' : (parseInt(log.click_quota) || (promo ? (parseInt(promo.click_quota) || 0) : 0));
                const clicksRemaining = isPremium ? '-' : Math.max(0, clickQuota - clicksAchieved);
                const sanitize = (field) => `"${String(field || '').replace(/"/g, '""')}"`;
                return [
                    sanitize(new Date(log.log_timestamp).toLocaleString('id-ID')),
                    sanitize(log.promo_title),
                    sanitize(log.tenant_name),
                    log.price || 0,
                    clickQuota,
                    clicksAchieved,
                    clicksRemaining,
                    sanitize(log.action)
                ].join(',');
            }).join('\n');
    
            const blob = new Blob([headers + csvRows], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", "laporan_log_aktivitas.csv");
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        });
    }

    // Handler untuk tunda dan lanjut premium
    async function pausePremium(id) {
        if (confirm('Tunda promo premium ini? Promo tidak akan tampil di landing page premium selama ditunda.')) {
            await fetch(PROMOS_API, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                body: JSON.stringify({ id, action: 'pause_premium' })
            });
            loadAllData();
        }
    }

    async function resumePremium(id) {
        // Cek apakah sudah ada promo premium yang aktif (tidak termasuk yang ditunda)
        const activePremium = allPromos.find(promo => {
            if (promo.is_premium != 1 || promo.status !== 'approved') return false;
            
            // Skip promo yang sedang ditunda
            if (promo.premium_pause_start) return false;
            
            if (promo.premium_start_date && promo.premium_end_date) {
                const now = new Date();
                const startDate = new Date(promo.premium_start_date);
                const endDate = new Date(promo.premium_end_date);
                return now >= startDate && now <= endDate;
            }
            
            return false;
        });
        
        if (activePremium) {
            const endDate = new Date(activePremium.premium_end_date);
            alert(`Tidak bisa melanjutkan premium karena masih ada promo premium yang aktif: "${activePremium.title}"\nAkan selesai pada: ${endDate.toLocaleDateString('id-ID')} ${endDate.toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'})}\n\nTunggu sampai premium aktif selesai atau ditunda terlebih dahulu.`);
            return;
        }
        
        if (confirm('Lanjutkan promo premium ini? Sisa waktu premium akan ditambah sesuai durasi tunda.')) {
            await fetch(PROMOS_API, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                body: JSON.stringify({ id, action: 'resume_premium' })
            });
            loadAllData();
        }
    }

    // Tambahan: Render pengajuan perubahan judul/gambar promo yang pending
    const changePendingTbody = document.getElementById('change-pending-tbody');

    async function loadPendingPromoChanges() {
        if (!changePendingTbody) return;
        try {
            const response = await fetch(`${PROMOS_API}/change-logs`, { credentials: 'same-origin' }); 
            const result = await response.json();
            if (result.success) {
                const pendingLogs = (result.logs || []).filter(log => log.status === 'pending');
                renderPendingPromoChanges(pendingLogs);
            } else {
                changePendingTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Gagal memuat data.</td></tr>';
            }
        } catch (error) {
            changePendingTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Gagal memuat data.</td></tr>';
        }
    }

    function renderPendingPromoChanges(logs) {
        changePendingTbody.innerHTML = '';
        if (!logs.length) {
            changePendingTbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Tidak ada pengajuan perubahan yang menunggu persetujuan.</td></tr>';
            return;
        }
        logs.forEach(log => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${log.tenant_name || log.tenant_id || '-'}</td>  <td>${log.old_title || '-'}</td>
                <td><img src="${log.old_image_path ? IMAGE_DIR + log.old_image_path : 'https://placehold.co/80x80/EEE/31343C?text=N/A'}" style="width:80px;height:80px;object-fit:cover;"></td>
                <td>${log.new_title || '-'}</td>
                <td><img src="${log.new_image_path ? IMAGE_DIR + log.new_image_path : 'https://placehold.co/80x80/EEE/31343C?text=N/A'}" style="width:80px;height:80px;object-fit:cover;"></td>
                <td>${new Date(log.request_time).toLocaleString('id-ID') || '-'}</td>
                <td>
                    <button class="btn btn-sm btn-success approve-change-btn" data-id="${log.id}">Approve</button>
                    <button class="btn btn-sm btn-danger reject-change-btn" data-id="${log.id}">Reject</button>
                </td>
            `;
            changePendingTbody.appendChild(tr);
        });
    }

    // Handler approve/reject perubahan
    if (changePendingTbody) {
        changePendingTbody.addEventListener('click', async (e) => {
            const approveBtn = e.target.closest('.approve-change-btn');
            const rejectBtn = e.target.closest('.reject-change-btn');
            if (approveBtn) {
                const logId = approveBtn.dataset.id;
                if (!confirm('Setujui perubahan judul & gambar promo ini?')) return;
                await approveOrRejectChange(logId, 'approve');
            } else if (rejectBtn) {
                const logId = rejectBtn.dataset.id;
                const reason = prompt('Alasan penolakan perubahan?');
                if (reason === null) return; // Batal jika user klik cancel pada prompt
                await approveOrRejectChange(logId, 'reject', reason);
            }
        });
    }

    async function approveOrRejectChange(logId, action, reject_reason = null) {
        try {
            const url = action === 'approve' 
                ? `${PROMOS_API}/change-logs/${logId}/approve`
                : `${PROMOS_API}/change-logs/${logId}/reject`;
            const body = action === 'approve' 
                ? {} 
                : { reject_reason };
            
            const response = await fetch(url, {
                method: 'PUT',
                headers: getCsrfHeaders(),
                credentials: 'same-origin',
                body: JSON.stringify(body)
            });
            const result = await response.json();
            if (result.success) {
                alert(result.message);
                loadPendingPromoChanges(); // Muat ulang tabel pengajuan
                await loadAllData();       // Muat ulang semua data promo di halaman
            } else {
                alert(result.message || 'Gagal memproses perubahan.');
            }
        } catch (error) {
            alert('Gagal memproses perubahan.');
        }
    }

    // Panggil fungsi-fungsi utama saat halaman dimuat
    loadAllData(); // Ini sudah termasuk memuat stats, promo list, dan activity log
    loadPendingPromoChanges(); // Panggil secara eksplisit untuk memuat tabel pengajuan perubahan
});