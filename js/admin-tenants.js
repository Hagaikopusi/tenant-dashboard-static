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

    const tenantTableBody = document.getElementById('tenant-table-body');
    const tenantForm = document.getElementById('form-tenant');
    const API_URL = `${window.LARAVEL_BASE}/admin/api/tenants`;
    const IMAGE_DIR = `${window.LARAVEL_BASE}/data_image/`;

    async function getTenants() {
        try {
            const response = await fetch(API_URL, { credentials: 'same-origin' });
            if (!response.ok) {
                console.error('HTTP error:', response.status, response.statusText);
                return [];
            }
            const result = await response.json();
            console.log('Tenants API response:', result);
            return result.success ? result.data : [];
        } catch (error) {
            console.error('Error fetching tenants:', error);
            return [];
        }
    }

    async function renderTable() {
        if (!tenantTableBody) return;

        const tenants = await getTenants();
        tenantTableBody.innerHTML = '';

        if (tenants.length === 0) {
            tenantTableBody.innerHTML = '<tr><td colspan="4" class="text-center">Belum ada data tenant.</td></tr>';
            return;
        }

        tenants.forEach(tenant => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${tenant.name || '(Nama Tidak Tersedia)'}</td>
                <td>${tenant.username}</td>
                <td>
                    <span class="status-badge ${tenant.is_active ? 'active' : 'inactive'}">
                        ${tenant.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                </td>
                <td>
                    <button class="table-action-btn edit" data-id="${tenant.id}" title="Edit"><i class="fas fa-pencil-alt"></i></button>
                    <button class="table-action-btn delete" data-id="${tenant.id}" title="Hapus"><i class="fas fa-trash"></i></button>
                    <button class="table-action-btn ${tenant.is_active ? 'toggle-inactive' : 'toggle-active'}" data-id="${tenant.id}" title="${tenant.is_active ? 'Nonaktifkan' : 'Aktifkan'}">
                        <i class="fas fa-toggle-on ${tenant.is_active ? '' : 'fa-flip-horizontal'}"></i>
                    </button>
                </td>
            `;
            tenantTableBody.appendChild(row);
        });
    }

    if (tenantTableBody) {
        tenantTableBody.addEventListener('click', async (e) => {
            const button = e.target.closest('button');
            if (!button) return;
            const id = button.dataset.id;

            if (button.classList.contains('delete')) {
                if (confirm('Anda yakin ingin menghapus tenant ini? Semua data promo terkait juga akan terhapus.')) {
                    await fetch(`${API_URL}/${id}`, { 
                        method: 'DELETE', 
                        headers: getCsrfHeaders(),
                        credentials: 'same-origin' 
                    });
                    renderTable();
                }
            } else if (button.classList.contains('edit')) {
                window.location.href = `${window.LARAVEL_BASE}/admin/tenants/form?id=${id}`;
            } else if (button.classList.contains('toggle-active') || button.classList.contains('toggle-inactive')) {
                const isActive = button.classList.contains('toggle-active');
                await fetch(`${API_URL}/${id}`, {
                    method: 'PUT',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify({ is_active: isActive })
                });
                renderTable();
            }
        });
    }

    if (tenantForm) {
        const tenantIdInput = document.getElementById('tenant-id');
        const pageTitle = document.querySelector('h1.h3');
        const tenantNameInput = document.getElementById('tenant-name');
        const tenantUsernameInput = document.getElementById('tenant-username');
        const tenantPasswordInput = document.getElementById('tenant-password');
        const tenantLogoInput = document.getElementById('tenant-logo');
        const logoInputText = document.getElementById('logo-input-text');
        const logoPreview = document.getElementById('logo-preview');
        const tenantCompanyNameInput = document.getElementById('tenant-company-name');

        const urlParams = new URLSearchParams(window.location.search);
        const editId = urlParams.get('id');

        if (editId) {
            pageTitle.textContent = 'Edit Tenant';
            fetch(`${API_URL}/${editId}`, { credentials: 'same-origin' })
                .then(res => res.json())
                .then(result => {
                    if (result.success) {
                        const tenant = result.data;
                        tenantIdInput.value = tenant.id;
                        tenantNameInput.value = tenant.name;
                        tenantUsernameInput.value = tenant.username;
                        tenantPasswordInput.placeholder = "Kosongkan jika tidak ingin mengubah password";
                        tenantPasswordInput.required = false;

                        if (tenant.logo_path) {
                            logoPreview.src = IMAGE_DIR + tenant.logo_path;
                            logoPreview.style.display = 'block';
                        }
                        tenantCompanyNameInput.value = tenant.company_name || '';
                    }
                });
        }

        tenantLogoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                logoInputText.textContent = file.name;
                const reader = new FileReader();
                reader.onload = (event) => {
                    logoPreview.src = event.target.result;
                    logoPreview.style.display = 'block';
                };
                reader.readAsDataURL(file);
            }
        });

        tenantForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const isEdit = !!tenantIdInput.value;
            const tenantData = {
                id: tenantIdInput.value,
                name: tenantNameInput.value,
                username: tenantUsernameInput.value,
                password: tenantPasswordInput.value,
                logoData: logoPreview.src && logoPreview.src.startsWith('data:image') ? logoPreview.src : null,
                companyName: tenantCompanyNameInput.value
            };

            if (!isEdit && !tenantData.password) {
                alert('Password wajib diisi untuk tenant baru.');
                return;
            }

            try {
                const response = await fetch(isEdit ? `${API_URL}/${tenantData.id}` : API_URL, {
                    method: isEdit ? 'PUT' : 'POST',
                    headers: getCsrfHeaders(),
                    credentials: 'same-origin',
                    body: JSON.stringify(tenantData)
                });
                const result = await response.json();
                if (result.success) {
                    alert('Data tenant berhasil disimpan!');
                    window.location.href = `${window.LARAVEL_BASE}/admin/tenants`;
                } else {
                    alert('Gagal menyimpan: ' + (result.message || 'Unknown error'));
                }
            } catch (error) {
                console.error('Error submitting form:', error);
                alert('Terjadi kesalahan pada server.');
            }
        });
    }

    if (tenantTableBody) {
        renderTable();
    }
});

