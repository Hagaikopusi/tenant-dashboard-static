document.addEventListener('DOMContentLoaded', () => {

    // Helper untuk mengambil data dari localStorage
    const getFromStorage = (key) => {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error(`Error parsing ${key} from localStorage`, e);
            return [];
        }
    };

    // Fungsi untuk memuat data KPI
    const loadKPIs = () => {
        const pendingPromos = getFromStorage('pendingPromos');
        const approvedPromos = getFromStorage('approvedPromos');
        const tenants = getFromStorage('tenants');
        const now = Date.now();

        const activePromoCount = approvedPromos.filter(p => (p.approvalTimestamp + (Number(p.duration) * 1000)) > now).length;
        const expiredPromoCount = approvedPromos.length - activePromoCount;

        document.getElementById('kpi-pending').textContent = pendingPromos.length;
        document.getElementById('kpi-active').textContent = activePromoCount;
        document.getElementById('kpi-tenants').textContent = tenants.length;
        document.getElementById('kpi-expired').textContent = expiredPromoCount;
    };

    // Fungsi untuk membuat grafik tren promo
    const createPromoTrendChart = () => {
        const allPromos = [...getFromStorage('pendingPromos'), ...getFromStorage('approvedPromos')];
        const submissionCounts = {};
        
        // Inisialisasi 7 hari terakhir
        for (let i = 6; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const dateString = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
            submissionCounts[dateString] = 0;
        }

        // Hitung pengajuan promo
        allPromos.forEach(promo => {
            const submissionDate = new Date(promo.submissionTimestamp);
            const dateString = submissionDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
            if (submissionCounts.hasOwnProperty(dateString)) {
                submissionCounts[dateString]++;
            }
        });

        const ctx = document.getElementById('promoTrendChart').getContext('2d');
        new Chart(ctx, {
            type: 'line',
            data: {
                labels: Object.keys(submissionCounts),
                datasets: [{
                    label: 'Jumlah Pengajuan',
                    data: Object.values(submissionCounts),
                    backgroundColor: 'rgba(78, 115, 223, 0.05)',
                    borderColor: 'rgba(78, 115, 223, 1)',
                    pointRadius: 3,
                    pointBackgroundColor: 'rgba(78, 115, 223, 1)',
                    pointBorderColor: 'rgba(78, 115, 223, 1)',
                    pointHoverRadius: 3,
                    pointHoverBackgroundColor: 'rgba(78, 115, 223, 1)',
                    pointHoverBorderColor: 'rgba(78, 115, 223, 1)',
                    pointHitRadius: 10,
                    pointBorderWidth: 2,
                }]
            },
            options: {
                maintainAspectRatio: false,
                scales: {
                    yAxes: [{
                        ticks: {
                            beginAtZero: true,
                            stepSize: 1
                        }
                    }]
                },
                legend: {
                    display: false
                }
            }
        });
    };

    // Fungsi untuk membuat grafik tenant teraktif
    const createTopTenantsChart = () => {
        const approvedPromos = getFromStorage('approvedPromos');
        const tenantCounts = {};

        approvedPromos.forEach(promo => {
            tenantCounts[promo.tenant] = (tenantCounts[promo.tenant] || 0) + 1;
        });

        const sortedTenants = Object.entries(tenantCounts)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 5);
            
        const tenantNames = sortedTenants.map(item => item[0]);
        const promoCounts = sortedTenants.map(item => item[1]);

        const ctx = document.getElementById('topTenantsChart').getContext('2d');
        new Chart(ctx, {
            type: 'bar',
            data: {
                labels: tenantNames,
                datasets: [{
                    label: 'Jumlah Promo',
                    data: promoCounts,
                    backgroundColor: ['#4e73df', '#1cc88a', '#36b9cc', '#f6c23e', '#e74a3b'],
                }]
            },
            options: {
                maintainAspectRatio: false,
                legend: {
                    display: false
                },
                scales: {
                    yAxes: [{
                        ticks: {
                            beginAtZero: true,
                            stepSize: 1
                        }
                    }]
                }
            }
        });
    };

    // Panggil semua fungsi untuk memuat data
    loadKPIs();
    createPromoTrendChart();
    createTopTenantsChart();
});