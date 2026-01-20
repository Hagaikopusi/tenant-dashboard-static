// File: js/tenant-dashboard-chart.js
// PERUBAHAN: Memuat gambar dari path.

document.addEventListener('DOMContentLoaded', () => {
    const sisaKlikListContainer = document.getElementById('sisa-klik-list');
    const chartCanvas = document.getElementById('landingPageClicksChart');
    const tenantWelcome = document.getElementById('tenant-welcome');
    const currentDateSpan = document.getElementById('current-date');
    
    const DASHBOARD_API = 'api/dashboard.php';
    const IMAGE_DIR = 'data_image/'; // Definisikan direktori gambar
    let clicksChartInstance = null;

    async function checkTenantSession() {
        try {
            const response = await fetch('api/session.php');
            const session = await response.json();
            if (!session.loggedIn || session.role !== 'tenant') {
                window.location.href = 'login.html';
                return null;
            }
            if (tenantWelcome) {
                tenantWelcome.textContent = `Halo, ${session.tenantName || 'Tenant'}!`;
            }
            return session;
        } catch (error) {
            console.error('Session check failed:', error);
            window.location.href = 'login.html';
            return null;
        }
    }

    const displayRemainingClicks = (remainingClicksData) => {
        if (!sisaKlikListContainer) return;

        sisaKlikListContainer.innerHTML = '';
        if (!remainingClicksData || remainingClicksData.length === 0) {
            sisaKlikListContainer.innerHTML = '<div class="text-center text-muted p-5">Anda tidak memiliki promo yang sedang aktif.</div>';
            return;
        }

        remainingClicksData.forEach(promo => {
            const sisaKlik = parseInt(promo.click_quota) - parseInt(promo.clicks_achieved);
            const jumlahKlik = parseInt(promo.clicks_achieved) || 0;
            const imageUrl = promo.image_path ? IMAGE_DIR + promo.image_path : 'https://placehold.co/60x60/EEE/31343C?text=Img';
            let infoHTML = '';
            if (promo.promo_type === 'klik' || !promo.promo_type) {
                infoHTML = `
                    <div class="h4 mb-0 font-weight-bold text-primary">${sisaKlik.toLocaleString('id-ID')}</div>
                    <div class="text-xs text-muted">Sisa Klik</div>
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
                        <img src="${imageUrl}" class="img-fluid rounded" style="width: 60px; height: 60px; object-fit: cover; border: 1px solid #e3e6f0;" onerror="this.onerror=null;this.src='https://placehold.co/60x60/EEE/31343C?text=Error';">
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

    const renderLandingPageClicksChart = (chartData) => {
        if (!chartCanvas) return;
        if(clicksChartInstance) {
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
                    tooltip: {
                        callbacks: {
                            label: context => `Total Klik: ${context.raw}`
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            callback: value => Number.isInteger(value) ? value : null
                        }
                    }
                }
            }
        });
    };
    
    async function loadDashboardData() {
        try {
            const response = await fetch(DASHBOARD_API);
            const result = await response.json();

            if (result.success) {
                // Render chart dulu, agar tidak tertimpa logic sisa klik
                if (result.landingPageClicks) {
                    console.log('landingPageClicks:', result.landingPageClicks);
                    renderLandingPageClicksChart(result.landingPageClicks);
                    // Fallback pesan jika data kosong
                    const chartContainer = chartCanvas?.parentElement;
                    if (chartContainer) {
                        const isEmpty = !result.landingPageClicks.data || result.landingPageClicks.data.every(v => !v || v === 0);
                        let fallback = chartContainer.querySelector('.empty-chart-msg');
                        if (isEmpty) {
                            if (!fallback) {
                                fallback = document.createElement('div');
                                fallback.className = 'empty-chart-msg text-center text-muted mt-3';
                                fallback.textContent = 'Belum ada data klik.';
                                chartContainer.appendChild(fallback);
                            }
                        } else if (fallback) {
                            fallback.remove();
                        }
                    }
                }
                // Setelah chart, baru render sisa/jumlah klik promo
                if (result.remainingClicks) {
                    displayRemainingClicks(result.remainingClicks);
                }
            } else {
                console.error("Failed to load dashboard data:", result.message);
            }
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        }
    }

    async function initializePage() {
        const session = await checkTenantSession();
        if (session) {
            if (currentDateSpan) {
                currentDateSpan.textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
            }
            loadDashboardData();
        }
    }

    initializePage();
});