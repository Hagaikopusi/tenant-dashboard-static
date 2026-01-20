/**
 * CSRF Token Helper
 * Helper untuk mendapatkan dan menggunakan CSRF token dari Laravel
 */

// Get CSRF token from meta tag
function getCsrfToken() {
    const metaTag = document.querySelector('meta[name="csrf-token"]');
    return metaTag ? metaTag.getAttribute('content') : null;
}

// Get headers dengan CSRF token untuk fetch request
function getCsrfHeaders() {
    const token = getCsrfToken();
    const headers = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
    };
    
    if (token) {
        headers['X-CSRF-TOKEN'] = token;
    }
    
    return headers;
}

// Enhanced fetch dengan CSRF token otomatis
async function fetchWithCsrf(url, options = {}) {
    const defaultOptions = {
        credentials: 'same-origin',
        headers: getCsrfHeaders(),
    };
    
    // Merge headers
    if (options.headers) {
        defaultOptions.headers = { ...defaultOptions.headers, ...options.headers };
    }
    
    // Merge other options
    const finalOptions = { ...defaultOptions, ...options };
    
    return fetch(url, finalOptions);
}

