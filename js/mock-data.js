// Mock Data for Static Dashboard
const MOCK_DATA = {
    user: {
        name: "Tenant Demo",
        role: "tenant"
    },
    remainingClicks: [
        {
            id: 1,
            title: "Promo Starbucks - Diskon 25%",
            image_path: "tenant_tarbucks_ualanamu/promo_spesial.png",
            click_quota: 1000,
            clicks_achieved: 650,
            promo_type: "klik",
            status: "active"
        },
        {
            id: 2,
            title: "Promo KFC - Gebyar Ramadhan",
            image_path: "tenant_tarbucks_ualanamu/promo_gebyar_ramadhan_70.png",
            click_quota: 500,
            clicks_achieved: 320,
            promo_type: "klik",
            status: "active"
        },
        {
            id: 3,
            title: "Duty Free - New Collection",
            image_path: "tenant_tarbucks_ualanamu/promo_duty_free_new_shop.png",
            click_quota: 0,
            clicks_achieved: 180,
            promo_type: "tanggal",
            status: "active"
        }
    ],
    landingPageClicks: {
        labels: ["1 Jan", "2 Jan", "3 Jan", "4 Jan", "5 Jan", "6 Jan", "7 Jan"],
        data: [120, 150, 180, 210, 190, 240, 280]
    }
};
