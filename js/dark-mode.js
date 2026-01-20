/**
 * Dark Mode Toggle Handler
 * Mengatur dark mode / light mode untuk seluruh aplikasi
 */

class DarkModeManager {
    constructor() {
        this.storageKey = 'dark_mode_enabled';
        this.isDarkMode = this.loadPreference();
        this.init();
    }

    /**
     * Load preference from localStorage
     */
    loadPreference() {
        const saved = localStorage.getItem(this.storageKey);
        if (saved !== null) {
            return saved === 'true';
        }
        // Check system preference
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return true;
        }
        // Default: light mode
        return false;
    }

    /**
     * Save preference to localStorage
     */
    savePreference(enabled) {
        localStorage.setItem(this.storageKey, enabled.toString());
    }

    /**
     * Initialize dark mode
     */
    init() {
        // Apply theme immediately (before DOMContentLoaded to prevent flash)
        this.applyTheme(this.isDarkMode);
        
        // Create toggle switch when DOM is ready
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.createToggleSwitch());
        } else {
            this.createToggleSwitch();
        }

        // Listen for system theme changes
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
                // Only apply if user hasn't set a preference
                if (localStorage.getItem(this.storageKey) === null) {
                    this.applyTheme(e.matches);
                    this.updateToggleSwitch(e.matches);
                }
            });
        }
    }

    /**
     * Apply theme to body
     */
    applyTheme(isDark) {
        if (isDark) {
            document.body.classList.add('dark-mode');
            document.documentElement.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
            document.documentElement.classList.remove('dark-mode');
        }
        this.isDarkMode = isDark;
        this.savePreference(isDark);

        // Dispatch event for other components to listen
        window.dispatchEvent(new CustomEvent('themeChanged', { detail: { isDark } }));
    }

    /**
     * Toggle dark mode
     */
    toggle() {
        const newMode = !this.isDarkMode;
        this.applyTheme(newMode);
        this.updateToggleSwitch(newMode);
    }

    /**
     * Create toggle switch in topbar
     */
    createToggleSwitch() {
        // Find topbar navbar
        const topbar = document.querySelector('.topbar .navbar-nav') || 
                      document.querySelector('.navbar-nav.ml-auto') ||
                      document.querySelector('nav .navbar-nav');
        
        if (!topbar) {
            console.warn('Dark mode: Topbar not found');
            return;
        }

        // Check if toggle already exists
        if (document.getElementById('theme-toggle-container')) return;

        const toggleHTML = `
            <li class="nav-item theme-toggle-container" id="theme-toggle-container" title="${this.isDarkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}">
                <span class="theme-toggle-label" id="theme-toggle-label">${this.isDarkMode ? 'Mode Gelap' : 'Mode Terang'}</span>
                <label class="theme-toggle-switch">
                    <input type="checkbox" id="theme-toggle" ${this.isDarkMode ? 'checked' : ''}>
                    <span class="theme-toggle-slider"></span>
                </label>
            </li>
        `;

        // Insert before notification or user dropdown
        const notificationContainer = topbar.querySelector('#notification-container');
        const userDropdown = topbar.querySelector('.nav-item.dropdown:last-child');
        
        if (notificationContainer) {
            notificationContainer.insertAdjacentHTML('beforebegin', toggleHTML);
        } else if (userDropdown) {
            userDropdown.insertAdjacentHTML('beforebegin', toggleHTML);
        } else {
            topbar.insertAdjacentHTML('beforeend', toggleHTML);
        }

        // Add event listener for checkbox
        const toggleInput = document.getElementById('theme-toggle');
        if (toggleInput) {
            toggleInput.addEventListener('change', () => {
                this.toggle();
            });
        }

        // Add click handler to label/container
        const toggleLabel = document.getElementById('theme-toggle-label');
        if (toggleLabel) {
            toggleLabel.addEventListener('click', (e) => {
                e.preventDefault();
                this.toggle();
            });
        }
    }

    /**
     * Update toggle switch state
     */
    updateToggleSwitch(isDark) {
        const toggleInput = document.getElementById('theme-toggle');
        const toggleLabel = document.getElementById('theme-toggle-label');
        const container = document.getElementById('theme-toggle-container');
        
        if (toggleInput) {
            toggleInput.checked = isDark;
        }
        
        if (toggleLabel) {
            toggleLabel.textContent = isDark ? 'Mode Gelap' : 'Mode Terang';
        }

        if (container) {
            container.title = isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap';
        }
    }

    /**
     * Get current theme state
     */
    getTheme() {
        return this.isDarkMode ? 'dark' : 'light';
    }

    /**
     * Set theme programmatically
     */
    setTheme(theme) {
        const isDark = theme === 'dark';
        this.applyTheme(isDark);
        this.updateToggleSwitch(isDark);
    }
}

// Initialize immediately to prevent flash
const darkModeManager = new DarkModeManager();

// Make it globally available
window.DarkModeManager = darkModeManager;

// Export for modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DarkModeManager;
}
