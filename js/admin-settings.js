// File: js/settings-script.js
// PERUBAHAN: Menggunakan atribut data-* untuk menyimpan nama file yang ada,
// memastikan persistensi gambar setelah refresh halaman.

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

    // --- Elemen DOM untuk Paket Klik ---
    const packageForm = document.getElementById('package-form');
    const packageIdInput = document.getElementById('package-id');
    const packageQuotaInput = document.getElementById('package-quota');
    const packagePriceInput = document.getElementById('package-price');
    const packageIsPremiumInput = document.getElementById('package-is-premium');
    const packagesTableBody = document.getElementById('packages-table-body');
    const formTitle = document.getElementById('form-package-title');
    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    
    // --- Elemen DOM untuk Paket Klik Premium ---
    const packagePremiumForm = document.getElementById('package-premium-form');
    const packagePremiumIdInput = document.getElementById('package-premium-id');
    const packagePremiumQuotaInput = document.getElementById('package-premium-quota');
    const packagePremiumPriceInput = document.getElementById('package-premium-price');
    const packagePremiumIsPremiumInput = document.getElementById('package-premium-is-premium');
    const packagesPremiumTableBody = document.getElementById('packages-premium-table-body');
    const cancelEditPremiumBtn = document.getElementById('cancel-edit-premium-btn');
    
    // --- Elemen DOM untuk Landing Page & Pop-up ---
    const landingPageForm = document.getElementById('landing-page-settings-form');
    const promoTitleInput = document.getElementById('lp-promo-title');
    const landingLogoInput = document.getElementById('lp-logo-input');
    const landingLogoPreview = document.getElementById('lp-logo-preview');
    const defaultSlideInput = document.getElementById('lp-default-slide-input');
    const defaultSlidePreview = document.getElementById('lp-default-slide-preview');
    const defaultPopupForm = document.getElementById('default-popup-settings-form');
    const dpCompanyNameInput = document.getElementById('dp-company-name');
    const dpLogoInput = document.getElementById('dp-logo-input');
    const dpLogoPreview = document.getElementById('dp-logo-preview');
    const dpPromoTitleInput = document.getElementById('dp-promo-title');
    const dpDescriptionInput = document.getElementById('dp-description');
    const dpAddressInput = document.getElementById('dp-address');
    const dpWebsiteLinkInput = document.getElementById('dp-website-link');
    
    // --- Elemen DOM untuk Harga Jam & Tanggal ---
    const hourlyPricingForm = document.getElementById('hourly-pricing-form');
    const pricePerMinuteInput = document.getElementById('price-per-minute');
    const dailyPricingForm = document.getElementById('daily-pricing-form');
    const pricePerDayInput = document.getElementById('price-per-day');
    
    // --- Elemen DOM untuk Harga Premium ---
    const hourlyPricingPremiumForm = document.getElementById('hourly-pricing-premium-form');
    const pricePerMinutePremiumInput = document.getElementById('price-per-minute-premium');
    const dailyPricingPremiumForm = document.getElementById('daily-pricing-premium-form');
    const pricePerDayPremiumInput = document.getElementById('price-per-day-premium');

    const API_URL = `${window.LARAVEL_BASE}/admin/api/settings`;
    const PACKAGES_API = `${window.LARAVEL_BASE}/admin/api/settings/packages`;
    const IMAGE_DIR = `${window.LARAVEL_BASE}/data_image/`; // Definisikan direktori gambar

    const formatRupiah = (number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(number);

    // --- Logika untuk Paket Klik ---
    async function getPackages(isPremium = false) {
        try {
            const type = isPremium ? 'packages_premium' : 'packages';
            const response = await fetch(`${window.LARAVEL_BASE}/api/settings?type=${type}`, { credentials: 'same-origin' });
            const result = await response.json();
            return result.success ? (isPremium ? result.packagesPremium : result.packages) : [];
        } catch (error) {
            console.error('Error fetching packages:', error);
            return [];
        }
    }

    async function renderPackagesTable() {
        if (!packagesTableBody) return;
        const packages = await getPackages(false);
        packagesTableBody.innerHTML = '';
        if (packages.length === 0) {
            packagesTableBody.innerHTML = '<tr><td colspan="3" class="text-center">Belum ada paket yang dibuat.</td></tr>';
            return;
        }
        packages.forEach(pkg => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${parseInt(pkg.quota).toLocaleString('id-ID')} Klik</td>
                <td>${formatRupiah(pkg.price)}</td>
                <td class="text-center">
                    <button class="btn btn-sm btn-info edit-btn" data-id="${pkg.id}" data-quota="${pkg.quota}" data-price="${pkg.price}" data-premium="false" title="Edit"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm btn-danger delete-btn" data-id="${pkg.id}" data-premium="false" title="Hapus"><i class="fas fa-trash"></i></button>
                </td>`;
            packagesTableBody.appendChild(row);
        });
    }
    
    async function renderPackagesPremiumTable() {
        if (!packagesPremiumTableBody) return;
        const packages = await getPackages(true);
        packagesPremiumTableBody.innerHTML = '';
        if (packages.length === 0) {
            packagesPremiumTableBody.innerHTML = '<tr><td colspan="3" class="text-center">Belum ada paket premium yang dibuat.</td></tr>';
            return;
        }
        packages.forEach(pkg => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${parseInt(pkg.quota).toLocaleString('id-ID')} Klik</td>
                <td>${formatRupiah(pkg.price)}</td>
                <td class="text-center">
                    <button class="btn btn-sm btn-info edit-premium-btn" data-id="${pkg.id}" data-quota="${pkg.quota}" data-price="${pkg.price}" data-premium="true" title="Edit"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm btn-danger delete-premium-btn" data-id="${pkg.id}" data-premium="true" title="Hapus"><i class="fas fa-trash"></i></button>
                </td>`;
            packagesPremiumTableBody.appendChild(row);
        });
    }

    function resetPackageForm() {
        if (packageForm) {
            packageForm.reset();
            if (packageIdInput) packageIdInput.value = '';
            if (formTitle) formTitle.textContent = 'Tambah Paket Klik Baru';
            if (cancelEditBtn) cancelEditBtn.style.display = 'none';
            if (packageQuotaInput) packageQuotaInput.disabled = false;
        }
    }
    
    function resetPackagePremiumForm() {
        if (packagePremiumForm) {
            packagePremiumForm.reset();
            if (packagePremiumIdInput) packagePremiumIdInput.value = '';
            if (cancelEditPremiumBtn) cancelEditPremiumBtn.style.display = 'none';
            if (packagePremiumQuotaInput) packagePremiumQuotaInput.disabled = false;
        }
    }
    
    if (packageForm) {
        packageForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = packageIdInput.value;
            const quota = parseInt(packageQuotaInput.value, 10);
            const price = parseInt(packagePriceInput.value, 10);
            const isPremium = packageIsPremiumInput.value === '1';

            const payload = { quota, price, is_premium: isPremium };
            const url = id 
                ? `${PACKAGES_API}/${id}`
                : PACKAGES_API;
            const method = id ? 'PUT' : 'POST';

            try {
                const response = await fetch(url, {
                    method: method,
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify(payload)
                });
                const result = await response.json();
                if(result.success) {
                    renderPackagesTable();
                    resetPackageForm();
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Package form submission error:', error);
            }
        });

        packagesTableBody.addEventListener('click', async (e) => {
            const target = e.target.closest('button');
            if (!target) return;
            const id = target.dataset.id;
            const isPremium = target.dataset.premium === 'true';

            if (target.classList.contains('delete-btn')) {
                if (confirm('Anda yakin ingin menghapus paket ini?')) {
                    try {
                        const isPremiumStr = isPremium ? 'true' : 'false';
                        const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings/packages/${id}?is_premium=${isPremiumStr}`, { 
                            method: 'DELETE',
                            credentials: 'same-origin'
                        });
                        const result = await response.json();
                        if (result.success) {
                            renderPackagesTable();
                        } else {
                            alert(`Error: ${result.message || 'Gagal menghapus paket'}`);
                        }
                    } catch (error) {
                        console.error('Delete package error:', error);
                        alert('Gagal menghapus paket. Silakan coba lagi.');
                    }
                }
            } else if (target.classList.contains('edit-btn')) {
                if (packageIdInput) packageIdInput.value = id;
                if (packageQuotaInput) packageQuotaInput.value = target.dataset.quota;
                if (packagePriceInput) packagePriceInput.value = parseFloat(target.dataset.price);
                if (formTitle) formTitle.textContent = 'Edit Paket Klik';
                if (packageQuotaInput) packageQuotaInput.disabled = true;
                if (cancelEditBtn) cancelEditBtn.style.display = 'inline-block';
                window.scrollTo(0, 0);
            }
        });
        if (cancelEditBtn) cancelEditBtn.addEventListener('click', resetPackageForm);
    }
    
    if (packagePremiumForm) {
        packagePremiumForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = packagePremiumIdInput.value;
            const quota = parseInt(packagePremiumQuotaInput.value, 10);
            const price = parseInt(packagePremiumPriceInput.value, 10);
            const isPremium = packagePremiumIsPremiumInput.value === '1';

            const payload = { quota, price, is_premium: isPremium };
            const url = id 
                ? `${PACKAGES_API}/${id}`
                : PACKAGES_API;
            const method = id ? 'PUT' : 'POST';

            try {
                const response = await fetch(url, {
                    method: method,
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify(payload)
                });
                const result = await response.json();
                if(result.success) {
                    renderPackagesPremiumTable();
                    resetPackagePremiumForm();
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Package premium form submission error:', error);
            }
        });

        packagesPremiumTableBody.addEventListener('click', async (e) => {
            const target = e.target.closest('button');
            if (!target) return;
            const id = target.dataset.id;
            const isPremium = target.dataset.premium === 'true';

            if (target.classList.contains('delete-premium-btn')) {
                if (confirm('Anda yakin ingin menghapus paket premium ini?')) {
                    try {
                        const isPremiumStr = isPremium ? 'true' : 'false';
                        const response = await fetch(`${PACKAGES_API}/${id}?is_premium=${isPremiumStr}`, { 
                            method: 'DELETE',
                            credentials: 'same-origin'
                        });
                        const result = await response.json();
                        if (result.success) {
                            renderPackagesPremiumTable();
                        } else {
                            alert(`Error: ${result.message || 'Gagal menghapus paket premium'}`);
                        }
                    } catch (error) {
                        console.error('Delete premium package error:', error);
                        alert('Gagal menghapus paket premium. Silakan coba lagi.');
                    }
                }
            } else if (target.classList.contains('edit-premium-btn')) {
                if (packagePremiumIdInput) packagePremiumIdInput.value = id;
                if (packagePremiumQuotaInput) packagePremiumQuotaInput.value = target.dataset.quota;
                if (packagePremiumPriceInput) packagePremiumPriceInput.value = parseFloat(target.dataset.price);
                if (packagePremiumQuotaInput) packagePremiumQuotaInput.disabled = true;
                if (cancelEditPremiumBtn) cancelEditPremiumBtn.style.display = 'inline-block';
                window.scrollTo(0, 0);
            }
        });
        if (cancelEditPremiumBtn) cancelEditPremiumBtn.addEventListener('click', resetPackagePremiumForm);
    }
    
    // --- Logika Umum & Pengaturan Tampilan ---
    const setupImagePreview = (inputEl, previewEl) => {
        if (!inputEl) return;
        inputEl.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    previewEl.src = event.target.result;
                    previewEl.style.display = 'block';
                    // PERUBAHAN: Hapus nama file lama jika ada file baru yang dipilih
                    delete previewEl.dataset.filename; 
                };
                reader.readAsDataURL(file);
                // Update label file bootstrap
                const label = inputEl.nextElementSibling;
                if (label) {
                    label.textContent = file.name;
                }
            }
        });
    };

    // --- Penghitung karakter Judul Promo Default ---
    if (promoTitleInput) {
        const promoTitleCounter = document.getElementById('lp-promo-title-counter');
        const updatePromoTitleCounter = () => {
            const len = promoTitleInput.value.length;
            promoTitleCounter.textContent = `${len}/41 karakter`;
        };
        promoTitleInput.addEventListener('input', updatePromoTitleCounter);
        // Patch loadAllSettings agar counter update setelah value diisi dari backend
        const origLoadAllSettings = loadAllSettings;
        loadAllSettings = async function(...args) {
            await origLoadAllSettings.apply(this, args);
            updatePromoTitleCounter();
        };
        updatePromoTitleCounter();
    }

    async function loadAllSettings() {
        try {
            const response = await fetch(`${window.LARAVEL_BASE}/api/settings?type=all`, { credentials: 'same-origin' });
            const result = await response.json();

            if (result.success) {
                // Fungsi helper untuk memuat gambar
                const loadImage = (previewEl, filename) => {
                    if (filename) {
                        const fullPath = IMAGE_DIR + filename;
                        previewEl.src = fullPath;
                        previewEl.style.display = 'block';
                        // PERUBAHAN: Simpan nama file asli di atribut data-*
                        previewEl.dataset.filename = filename;
                    }
                };

                if (landingPageForm && result.landingPageSettings) {
                    const settings = result.landingPageSettings;
                    promoTitleInput.value = settings.defaultPromoTitle || '';
                    loadImage(landingLogoPreview, settings.logo);
                    loadImage(defaultSlidePreview, settings.defaultSlideImage);
                }
                
                if (defaultPopupForm && result.defaultPopupSettings) {
                    const settings = result.defaultPopupSettings;
                    dpCompanyNameInput.value = settings.companyName || '';
                    loadImage(dpLogoPreview, settings.logo);
                    dpPromoTitleInput.value = settings.title || '';
                    dpDescriptionInput.value = settings.description || '';
                    dpAddressInput.value = settings.address || '';
                    dpWebsiteLinkInput.value = settings.website || '';
                }
                
                // Load harga jam dan tanggal
                if (pricePerMinuteInput) {
                    pricePerMinuteInput.value = result.pricePerMinute || '';
                }
                if (pricePerDayInput) {
                    pricePerDayInput.value = result.pricePerDay || '';
                }
                
                // Load harga premium
                if (pricePerMinutePremiumInput) {
                    pricePerMinutePremiumInput.value = result.pricePerMinutePremium || '';
                }
                if (pricePerDayPremiumInput) {
                    pricePerDayPremiumInput.value = result.pricePerDayPremium || '';
                }
            }
        } catch (error) {
            console.error("Failed to load settings:", error);
        }
    }

    async function saveSettings(type, data) {
        try {
            const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings`, {
                method: 'PUT',
                body: JSON.stringify({ type, data }), // PERUBAHAN: Kirim sebagai JSON
                headers: getCsrfHeaders(),
                credentials: 'same-origin'
            });
            const result = await response.json();
            if(result.success) {
                alert('Pengaturan berhasil disimpan!');
                // PERUBAHAN: Muat ulang pengaturan untuk menampilkan gambar yang baru disimpan dengan benar
                loadAllSettings();
            } else {
                alert(`Gagal menyimpan: ${result.message}`);
            }
        } catch(error) {
            console.error(`Error saving ${type}:`, error);
        }
    }

    // PERUBAHAN: Fungsi helper untuk mendapatkan data gambar yang akan dikirim
    const getImageData = (previewEl) => {
        // Jika src adalah data URI, berarti gambar baru. Kirim data URI.
        if (previewEl.src.startsWith('data:image')) {
            return previewEl.src;
        }
        // Jika tidak, itu adalah gambar lama. Kirim nama file yang disimpan di dataset.
        if (previewEl.dataset.filename) {
            return previewEl.dataset.filename;
        }
        // Jika tidak ada gambar sama sekali.
        return '';
    };

    if (landingPageForm) {
        landingPageForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                defaultPromoTitle: promoTitleInput.value,
                logo: getImageData(landingLogoPreview),
                defaultSlideImage: getImageData(defaultSlidePreview)
            };
            saveSettings('landingPageSettings', data);
        });
    }

    if (defaultPopupForm) {
        defaultPopupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const data = {
                companyName: dpCompanyNameInput.value,
                logo: getImageData(dpLogoPreview),
                title: dpPromoTitleInput.value,
                description: dpDescriptionInput.value,
                address: dpAddressInput.value,
                website: dpWebsiteLinkInput.value,
            };
            saveSettings('defaultPopupSettings', data);
        });
    }

    // --- Event Listeners untuk Harga Jam & Tanggal ---
    if (hourlyPricingForm) {
        hourlyPricingForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pricePerMinute = parseInt(pricePerMinuteInput.value, 10);
            
            try {
                const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings`, {
                    method: 'PUT',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify({ 
                        type: 'price_per_minute', 
                        data: pricePerMinute 
                    })
                });
                const result = await response.json();
                if (result.success) {
                    alert('Harga per menit berhasil disimpan!');
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Hourly pricing form submission error:', error);
            }
        });
    }
    
    if (dailyPricingForm) {
        dailyPricingForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pricePerDay = parseInt(pricePerDayInput.value, 10);
            
            try {
                const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings`, {
                    method: 'PUT',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify({ 
                        type: 'price_per_day', 
                        data: pricePerDay 
                    })
                });
                const result = await response.json();
                if (result.success) {
                    alert('Harga per hari berhasil disimpan!');
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Daily pricing form submission error:', error);
            }
        });
    }
    
    // --- Event Listeners untuk Harga Premium ---
    if (hourlyPricingPremiumForm) {
        hourlyPricingPremiumForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pricePerMinutePremium = parseInt(pricePerMinutePremiumInput.value, 10);
            
            try {
                const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings`, {
                    method: 'PUT',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify({ 
                        type: 'price_per_minute_premium', 
                        data: pricePerMinutePremium 
                    })
                });
                const result = await response.json();
                if (result.success) {
                    alert('Harga per menit premium berhasil disimpan!');
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Hourly pricing premium form submission error:', error);
            }
        });
    }
    
    if (dailyPricingPremiumForm) {
        dailyPricingPremiumForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const pricePerDayPremium = parseInt(pricePerDayPremiumInput.value, 10);
            
            try {
                const response = await fetch(`${window.LARAVEL_BASE}/admin/api/settings`, {
                    method: 'PUT',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify({ 
                        type: 'price_per_day_premium', 
                        data: pricePerDayPremium 
                    })
                });
                const result = await response.json();
                if (result.success) {
                    alert('Harga per hari premium berhasil disimpan!');
                } else {
                    alert(`Error: ${result.message}`);
                }
            } catch (error) {
                console.error('Daily pricing premium form submission error:', error);
            }
        });
    }

    // Inisialisasi
    renderPackagesTable();
    renderPackagesPremiumTable();
    loadAllSettings();
    setupImagePreview(landingLogoInput, landingLogoPreview);
    setupImagePreview(defaultSlideInput, defaultSlidePreview);
    setupImagePreview(dpLogoInput, dpLogoPreview);
});