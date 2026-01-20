// Static Dashboard Logic
document.addEventListener('DOMContentLoaded', () => {
    const sisaKlikListContainer = document.getElementById('sisa-klik-list');
    const chartCanvas = document.getElementById('landingPageClicksChart');
    const tenantWelcome = document.getElementById('tenant-welcome');
    const currentDateSpan = document.getElementById('current-date');
    const logoutLink = document.getElementById('logout-link');

    const IMAGE_DIR = './img/';
    let clicksChartInstance = null;

    // Mock logout
    if (logoutLink) {
        logoutLink.addEventListener('click', (e) => {
            e.preventDefault();
            alert('Logout clicked! (Mock - No backend)');
            console.log('Logout action triggered');
        });
    }

    // Display user info
    if (tenantWelcome) {
        tenantWelcome.textContent = `Halo, ${MOCK_DATA.user.name}!`;
    }

    // Display current date
    if (currentDateSpan) {
        currentDateSpan.textContent = new Date().toLocaleDateString('id-ID', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    }

    // Display remaining clicks
    const displayRemainingClicks = (remainingClicksData) => {
        if (!sisaKlikListContainer) return;
        sisaKlikListContainer.innerHTML = '';

        if (!remainingClicksData || remainingClicksData.length === 0) {
            sisaKlikListContainer.innerHTML = '<div class="text-center text-muted p-5">Anda tidak memiliki promo yang sedang aktif.</div>';
            return;
        }

        remainingClicksData.forEach(promo => {
            const clickQuota = parseInt(promo.click_quota) || 0;
            const clicksAchieved = parseInt(promo.clicks_achieved) || 0;
            const sisaKlik = clickQuota > 0 ? clickQuota - clicksAchieved : 0;
            const jumlahKlik = clicksAchieved;

            // Use placeholder image for static version
            const imageUrl = 'https://placehold.co/60x60/4e73df/ffffff?text=Promo';

            let infoHTML = '';
            if (promo.promo_type === 'klik' || !promo.promo_type) {
                infoHTML = `
                    <div class="mb-2">
                        <div class="h4 mb-0 font-weight-bold text-primary">${sisaKlik.toLocaleString('id-ID')}</div>
                        <div class="text-xs text-muted">Sisa Klik</div>
                    </div>
                    <div>
                        <div class="h5 mb-0 font-weight-bold text-success">${jumlahKlik.toLocaleString('id-ID')}</div>
                        <div class="text-xs text-muted">Jumlah Klik</div>
                    </div>
                `;
            } else if (promo.promo_type === 'tanggal' || promo.promo_type === 'jam') {
                infoHTML = `
                    <div class="h4 mb-0 font-weight-bold text-primary">${jumlahKlik.toLocaleString('id-ID')}</div>
                    <div class="text-xs text-muted">Jumlah Klik</div>
                `;
            }

            const itemHTML = `
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <div class="d-flex align-items-center" style="flex: 1; min-width: 0;">
                        <img src="${imageUrl}" class="img-fluid rounded" style="width: 60px; height: 60px; object-fit: cover; border: 1px solid #e3e6f0;">
                        <div class="ml-3">
                            <h6 class="font-weight-bold text-dark mb-0 text-truncate" style="max-width: 350px;" title="${promo.title}">${promo.title}</h6>
                            <small class="text-muted">Status: Aktif</small>
                        </div>
                    </div>
                    <div class="text-right ml-3">
                        ${infoHTML}
                    </div>
                </div>`;
            sisaKlikListContainer.innerHTML += itemHTML;
        });
    };

    // Render chart
    const renderLandingPageClicksChart = (chartData) => {
        if (!chartCanvas) return;
        if (clicksChartInstance) {
            clicksChartInstance.destroy();
        }

        const { labels, data } = chartData;
        const chartCtx = chartCanvas.getContext('2d');
        const gradient = chartCtx.createLinearGradient(0, 0, 0, 300);
        gradient.addColorStop(0, 'rgba(78, 115, 223, 0.2)');
        gradient.addColorStop(1, 'rgba(78, 115, 223, 0)');

        clicksChartInstance = new Chart(chartCtx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Jumlah Klik',
                    data: data,
                    backgroundColor: gradient,
                    borderColor: 'rgba(78, 115, 223, 1)',
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: "rgba(78, 115, 223, 1)",
                    fill: true,
                    tension: 0.3
                }]
            },
            options: {
                maintainAspectRatio: false,
                responsive: true,
                plugins: {
                    legend: { display: false },
                },
                scales: {
                    y: {
                        beginAtZero: true,
                    }
                }
            }
        });
    };

    // Load data
    displayRemainingClicks(MOCK_DATA.remainingClicks);
    renderLandingPageClicksChart(MOCK_DATA.landingPageClicks);
});
