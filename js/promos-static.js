document.addEventListener('DOMContentLoaded', () => {
    const promoTableBody = document.getElementById('promo-status-tbody');
    const tenantWelcome = document.getElementById('tenant-welcome');
    const currentDateSpan = document.getElementById('current-date');
    const logoutLink = document.getElementById('logout-link');
    const submitBtn = document.getElementById('submit-promo-button');
    const payBtn = document.getElementById('pay-now-btn');

    // Display basic info
    if (tenantWelcome) tenantWelcome.textContent = `Halo, ${MOCK_DATA.user.name}!`;
    if (currentDateSpan) currentDateSpan.textContent = new Date().toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

    // Mock logout
    if (logoutLink) {
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            alert('Logout clicked! (Mock)');
        });
    }

    // Render Promo Table
    const renderTable = () => {
        promoTableBody.innerHTML = '';
        MOCK_DATA.remainingClicks.forEach(promo => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${promo.title}</td>
                <td><img src="https://placehold.co/50x50/4e73df/ffffff?text=Img" width="50"></td>
                <td>${promo.promo_type}</td>
                <td>Klik</td>
                <td><span class="badge badge-success">Active</span></td>
                <td>${promo.click_quota - promo.clicks_achieved}/${promo.click_quota}</td>
                <td>
                    <button class="btn btn-sm btn-info" onclick="openPaymentMock()">Detail Pembayaran</button>
                </td>
            `;
            promoTableBody.appendChild(tr);
        });
    };

    renderTable();

    // Mock Submit Promo
    if (submitBtn) {
        submitBtn.addEventListener('click', () => {
            const title = document.getElementById('title').value;
            if (!title) { alert('Judul wajib diisi'); return; }

            alert('Promo berhasil diajukan! (Data tidak disimpan karena ini statis)');
            $('#formPromoModal').modal('hide');
        });
    }

    // Mock Payment
    window.openPaymentMock = () => {
        $('#paymentDetailModal').modal('show');
    };

    if (payBtn) {
        payBtn.addEventListener('click', () => {
            alert('Pembayaran Berhasil! (Simulasi)');
            $('#paymentDetailModal').modal('hide');
        });
    }
});
