// File: js/dashboard-charts.js
// Menangani pembuatan grafik untuk dasbor admin.

document.addEventListener('DOMContentLoaded', () => {
    let trendChartInstance = null;
    let tenantsChartInstance = null;

    const createPromoTrendChart = (labels, data) => {
        const ctx = document.getElementById('promoTrendChart');
        if (!ctx) return;
        if (trendChartInstance) trendChartInstance.destroy();

        trendChartInstance = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Pengajuan',
                    data: data,
                    backgroundColor: 'rgba(78, 115, 223, 0.05)',
                    borderColor: 'rgba(78, 115, 223, 1)',
                    pointRadius: 3,
                    tension: 0.3
                }]
            },
            options: {
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1,
                            callback: (v) => Number.isInteger(v) ? v : null
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });
    };

    const createTopTenantsChart = (labels, data) => {
        const ctx = document.getElementById('topTenantsChart');
        if (!ctx) return;
        if (tenantsChartInstance) tenantsChartInstance.destroy();

        tenantsChartInstance = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b']
                }]
            },
            options: {
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                },
                cutout: '80%'
            }
        });
    };

    // Buat fungsi global agar bisa dipanggil dari promo-script.js
    window.updateDashboardCharts = async () => {
        try {
            const response = await fetch('api/dashboard.php');
            const result = await response.json();

            if (result.success) {
                if (result.promoTrend) {
                    createPromoTrendChart(result.promoTrend.labels, result.promoTrend.data);
                }
                if (result.topTenants) {
                    createTopTenantsChart(result.topTenants.labels, result.topTenants.data);
                }
            }
        } catch (error) {
            console.error('Failed to update dashboard charts:', error);
        }
    };

    // Panggil saat halaman dimuat (dikelola oleh promo-script.js)
    // window.updateDashboardCharts();
});
