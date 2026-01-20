/**
 * Real-Time Notifications Handler dengan Polling
 * Check server setiap 30 detik untuk notifikasi baru
 */

class NotificationManager {
    constructor() {
        this.baseUrl = window.LARAVEL_BASE || '';
        this.role = null;
        this.pollInterval = 30000; // 30 detik
        this.pollTimer = null;
        this.lastUnreadCount = 0;
        this.notifications = [];
        this.isPolling = false;
        
        // Get CSRF token helper
        this.getCsrfToken = () => {
            const metaTag = document.querySelector('meta[name="csrf-token"]');
            return metaTag ? metaTag.getAttribute('content') : null;
        };
        
        this.getCsrfHeaders = () => {
            const token = this.getCsrfToken();
            const headers = { 'Content-Type': 'application/json' };
            if (token) headers['X-CSRF-TOKEN'] = token;
            return headers;
        };
    }

    /**
     * Initialize notification system
     */
    init() {
        // Determine role from current URL or session
        if (window.location.pathname.includes('/admin/')) {
            this.role = 'admin';
            this.apiBase = `${this.baseUrl}/admin/api/notifications`;
        } else if (window.location.pathname.includes('/tenant/')) {
            this.role = 'tenant';
            this.apiBase = `${this.baseUrl}/tenant/api/notifications`;
        } else {
            return; // Not in admin/tenant area
        }

        // Create notification UI
        this.createNotificationUI();
        
        // Load initial notifications
        this.loadNotifications();
        
        // Start polling
        this.startPolling();
        
        // Handle page visibility (stop polling when tab is hidden)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.stopPolling();
            } else {
                this.startPolling();
                this.loadNotifications(); // Load immediately when tab becomes visible
            }
        });
    }

    /**
     * Create notification UI elements
     */
    createNotificationUI() {
        // Create notification bell icon in topbar
        const topbar = document.querySelector('.navbar-nav.ml-auto') || 
                      document.querySelector('.navbar-nav') ||
                      document.querySelector('nav .navbar-nav');
        
        if (!topbar) return;

        // Check if notification bell already exists
        if (document.getElementById('notification-bell')) return;

        const notificationHTML = `
            <li class="nav-item dropdown no-arrow" id="notification-container">
                <a class="nav-link dropdown-toggle" href="#" id="notification-bell" role="button" data-toggle="dropdown">
                    <i class="fas fa-bell fa-fw"></i>
                    <span class="badge badge-danger badge-counter" id="notification-badge" style="display: none;">0</span>
                </a>
                <div class="dropdown-menu dropdown-menu-right shadow animated--grow-in notification-dropdown" style="width: 350px; max-height: 400px; overflow-y: auto;">
                    <h6 class="dropdown-header">
                        Notifikasi
                        <button class="btn btn-sm btn-link float-right p-0" id="mark-all-read-btn" style="font-size: 0.75rem;">Tandai semua dibaca</button>
                    </h6>
                    <div id="notifications-list" class="notification-list">
                        <div class="text-center p-3 text-muted">
                            <i class="fas fa-spinner fa-spin"></i> Memuat notifikasi...
                        </div>
                    </div>
                    <div class="dropdown-divider"></div>
                    <a class="dropdown-item text-center small text-gray-500" href="#" id="view-all-notifications">Lihat semua notifikasi</a>
                </div>
            </li>
        `;

        // Insert before user dropdown or at the end
        const userDropdown = topbar.querySelector('.nav-item.dropdown');
        if (userDropdown) {
            userDropdown.insertAdjacentHTML('beforebegin', notificationHTML);
        } else {
            topbar.insertAdjacentHTML('beforeend', notificationHTML);
        }

        // Add event listeners
        document.getElementById('mark-all-read-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            this.markAllAsRead();
        });

        // Create toast container for new notifications
        if (!document.getElementById('toast-container')) {
            const toastContainer = document.createElement('div');
            toastContainer.id = 'toast-container';
            toastContainer.className = 'position-fixed top-0 end-0 p-3';
            toastContainer.style.zIndex = '9999';
            document.body.appendChild(toastContainer);
        }
    }

    /**
     * Load notifications from server
     */
    async loadNotifications() {
        if (this.isPolling) return; // Prevent concurrent requests
        this.isPolling = true;

        try {
            const response = await fetch(`${this.apiBase}`, {
                credentials: 'same-origin',
                headers: this.getCsrfHeaders(),
            });

            if (response.status === 401 || response.status === 403) {
                if (typeof checkAuthResponse === 'function') {
                    await checkAuthResponse(response);
                    return;
                }
            }

            if (!response.ok) {
                throw new Error('Failed to load notifications');
            }

            const data = await response.json();
            
            if (data.success) {
                this.updateUnreadCount(data.unread_count);
                this.renderNotifications(data.notifications);
                
                // Check for new notifications and show toast
                if (data.unread_count > this.lastUnreadCount) {
                    const newNotifications = data.notifications.filter(n => !n.is_read);
                    newNotifications.forEach(notif => {
                        this.showToast(notif);
                    });
                }
                
                this.lastUnreadCount = data.unread_count;
            }
        } catch (error) {
            console.error('Error loading notifications:', error);
        } finally {
            this.isPolling = false;
        }
    }

    /**
     * Update unread count badge
     */
    updateUnreadCount(count) {
        const badge = document.getElementById('notification-badge');
        if (badge) {
            if (count > 0) {
                badge.textContent = count > 99 ? '99+' : count;
                badge.style.display = 'inline-block';
            } else {
                badge.style.display = 'none';
            }
        }
    }

    /**
     * Render notifications list
     */
    renderNotifications(notifications) {
        const list = document.getElementById('notifications-list');
        if (!list) return;

        if (notifications.length === 0) {
            list.innerHTML = '<div class="text-center p-3 text-muted">Tidak ada notifikasi</div>';
            return;
        }

        list.innerHTML = notifications.map(notif => `
            <a class="dropdown-item d-flex align-items-start ${notif.is_read ? '' : 'bg-light'}" 
               href="${notif.link || '#'}" 
               data-notification-id="${notif.id}"
               ${notif.link ? '' : 'onclick="event.preventDefault(); return false;"'}>
                <div class="mr-3">
                    <div class="icon-circle ${this.getNotificationIconClass(notif.type)}">
                        <i class="${this.getNotificationIcon(notif.type)} text-white"></i>
                    </div>
                </div>
                <div class="flex-grow-1">
                    <div class="small text-gray-500">${notif.time_ago}</div>
                    <span class="font-weight-bold">${notif.title}</span>
                    <div class="small text-gray-700">${notif.message}</div>
                </div>
                ${!notif.is_read ? '<span class="badge badge-primary badge-sm ml-2">Baru</span>' : ''}
            </a>
        `).join('');

        // Add click handlers
        list.querySelectorAll('[data-notification-id]').forEach(item => {
            item.addEventListener('click', (e) => {
                const notificationId = item.getAttribute('data-notification-id');
                this.markAsRead(notificationId);
            });
        });
    }

    /**
     * Show toast notification for new notifications
     */
    showToast(notification) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toastId = `toast-${notification.id}-${Date.now()}`;
        const toastHTML = `
            <div id="${toastId}" class="toast show" role="alert" aria-live="assertive" aria-atomic="true" data-autohide="true" data-delay="5000">
                <div class="toast-header ${this.getNotificationColorClass(notification.type)}">
                    <i class="${this.getNotificationIcon(notification.type)} mr-2"></i>
                    <strong class="mr-auto">${notification.title}</strong>
                    <button type="button" class="ml-2 mb-1 close" data-dismiss="toast">
                        <span aria-hidden="true">&times;</span>
                    </button>
                </div>
                <div class="toast-body">
                    ${notification.message}
                    ${notification.link ? `<a href="${notification.link}" class="btn btn-sm btn-primary mt-2">Lihat</a>` : ''}
                </div>
            </div>
        `;

        container.insertAdjacentHTML('beforeend', toastHTML);
        
        // Auto remove after 5 seconds
        const toastElement = document.getElementById(toastId);
        if (toastElement) {
            setTimeout(() => {
                toastElement.remove();
            }, 5000);
        }
    }

    /**
     * Mark notification as read
     */
    async markAsRead(notificationId) {
        try {
            const response = await fetch(`${this.apiBase}/${notificationId}/read`, {
                method: 'PUT',
                credentials: 'same-origin',
                headers: this.getCsrfHeaders(),
            });

            if (response.ok) {
                // Reload notifications
                this.loadNotifications();
            }
        } catch (error) {
            console.error('Error marking notification as read:', error);
        }
    }

    /**
     * Mark all notifications as read
     */
    async markAllAsRead() {
        try {
            const response = await fetch(`${this.apiBase}/read-all`, {
                method: 'PUT',
                credentials: 'same-origin',
                headers: this.getCsrfHeaders(),
            });

            if (response.ok) {
                this.loadNotifications();
            }
        } catch (error) {
            console.error('Error marking all as read:', error);
        }
    }

    /**
     * Start polling for new notifications
     */
    startPolling() {
        if (this.pollTimer) return; // Already polling
        
        // Poll for unread count (lighter request)
        this.pollTimer = setInterval(() => {
            this.checkUnreadCount();
        }, this.pollInterval);
    }

    /**
     * Stop polling
     */
    stopPolling() {
        if (this.pollTimer) {
            clearInterval(this.pollTimer);
            this.pollTimer = null;
        }
    }

    /**
     * Check unread count (lighter than full notification load)
     */
    async checkUnreadCount() {
        try {
            const response = await fetch(`${this.apiBase}/unread-count`, {
                credentials: 'same-origin',
            });

            if (response.ok) {
                const data = await response.json();
                if (data.success && data.unread_count !== this.lastUnreadCount) {
                    // Count changed, load full notifications
                    this.loadNotifications();
                }
            }
        } catch (error) {
            console.error('Error checking unread count:', error);
        }
    }

    /**
     * Get notification icon based on type
     */
    getNotificationIcon(type) {
        const icons = {
            'promo_approved': 'fas fa-check-circle',
            'promo_rejected': 'fas fa-times-circle',
            'payment_success': 'fas fa-money-bill-wave',
            'promo_new': 'fas fa-bullhorn',
            'promo_change': 'fas fa-edit',
            'promo_expiring': 'fas fa-exclamation-triangle',
            'default': 'fas fa-bell',
        };
        return icons[type] || icons.default;
    }

    /**
     * Get notification icon class for styling
     */
    getNotificationIconClass(type) {
        const classes = {
            'promo_approved': 'bg-success',
            'promo_rejected': 'bg-danger',
            'payment_success': 'bg-success',
            'promo_new': 'bg-info',
            'promo_change': 'bg-warning',
            'promo_expiring': 'bg-warning',
            'default': 'bg-primary',
        };
        return classes[type] || classes.default;
    }

    /**
     * Get notification color class
     */
    getNotificationColorClass(type) {
        const classes = {
            'promo_approved': 'bg-success text-white',
            'promo_rejected': 'bg-danger text-white',
            'payment_success': 'bg-success text-white',
            'promo_new': 'bg-info text-white',
            'promo_change': 'bg-warning text-dark',
            'promo_expiring': 'bg-warning text-dark',
            'default': 'bg-primary text-white',
        };
        return classes[type] || classes.default;
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const notificationManager = new NotificationManager();
    notificationManager.init();
    
    // Make it globally available for debugging
    window.NotificationManager = notificationManager;
});

