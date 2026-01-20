document.addEventListener('DOMContentLoaded', () => {
    const notificationCounter = document.getElementById('notification-counter');
    const notificationList = document.getElementById('notification-list');
    const markAllReadBtn = document.getElementById('mark-all-read-btn');
    const notificationStorageKey = 'adminNotificationsV2';

    const getFromStorage = (key) => {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : [];
        } catch (e) { return []; }
    };
    
    const getNotifications = () => getFromStorage(notificationStorageKey);

    window.createNotification = (text, type, link = '#') => {
        let notifications = getNotifications();
        const existingUnread = notifications.find(n => n.link === link && !n.isRead);
        if (type === 'warning' && existingUnread) return;

        const newNotification = { id: `notif-${Date.now()}`, text, type, link, timestamp: Date.now(), isRead: false };
        notifications.unshift(newNotification);
        if (notifications.length > 20) notifications.pop();
        localStorage.setItem(notificationStorageKey, JSON.stringify(notifications));
        displayNotifications();
    };
    
    const displayNotifications = () => {
        if (!notificationList) return;
        const notifications = getNotifications();
        notificationList.innerHTML = '';
        const unreadCount = notifications.filter(n => !n.isRead).length;

        if (notificationCounter) {
            notificationCounter.style.display = unreadCount > 0 ? 'inline-block' : 'none';
            notificationCounter.textContent = unreadCount > 9 ? '9+' : unreadCount;
        }

        if (notifications.length === 0) {
            notificationList.innerHTML = '<a class="dropdown-item text-center small text-gray-500" href="#">Tidak ada notifikasi</a>';
            return;
        }

        notifications.slice(0, 5).forEach(notif => {
            const iconBg = notif.type === 'success' ? 'bg-success' : 'bg-warning';
            const icon = notif.type === 'success' ? 'fa-check-circle' : 'fa-file-alt';
            const item = document.createElement('a');
            item.className = `dropdown-item d-flex align-items-center ${notif.isRead ? 'text-gray-500' : ''}`;
            item.href = notif.link;
            item.dataset.id = notif.id;
            item.innerHTML = `<div class="mr-3"><div class="icon-circle ${iconBg}"><i class="fas ${icon} text-white"></i></div></div><div><div class="small text-gray-500">${new Date(notif.timestamp).toLocaleDateString('id-ID', {day:'numeric', month:'short'})}</div><span class="${notif.isRead ? '' : 'font-weight-bold'}">${notif.text}</span></div>`;
            notificationList.appendChild(item);
        });
    };

    const markAllAsRead = () => {
        let notifications = getNotifications();
        notifications.forEach(n => n.isRead = true);
        localStorage.setItem(notificationStorageKey, JSON.stringify(notifications));
        displayNotifications();
    };
    
    // Pengecekan awal untuk notifikasi promo pending
    const initialCheck = () => {
        const pendingPromos = getFromStorage('pendingPromos');
        pendingPromos.forEach(promo => {
            window.createNotification(`Promo baru dari ${promo.tenant}`, 'warning', `#promo-${promo.id}`);
        });
    }

    if (markAllReadBtn) { markAllReadBtn.addEventListener('click', (e) => { e.preventDefault(); markAllAsRead(); }); }
    if (notificationList) {
        notificationList.addEventListener('click', (e) => {
            const item = e.target.closest('.dropdown-item[data-id]');
            if (item) {
                const notifId = item.dataset.id;
                let notifications = getNotifications();
                const notif = notifications.find(n => n.id === notifId);
                if (notif && !notif.isRead) {
                    notif.isRead = true;
                    localStorage.setItem(notificationStorageKey, JSON.stringify(notifications));
                }
            }
        });
    }

    // Panggil saat halaman dimuat
    displayNotifications();
    initialCheck();
});