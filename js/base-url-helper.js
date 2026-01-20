// File: public/js/base-url-helper.js
// Helper to compute correct base URL regardless of proxy/ngrok

(function() {
    // If LARAVEL_BASE is already set and looks valid, use it
    if (window.LARAVEL_BASE && window.LARAVEL_BASE.indexOf('://') !== -1) {
        // Make sure it uses the correct protocol
        const currentProtocol = window.location.protocol;
        if (currentProtocol === 'https:' && window.LARAVEL_BASE.indexOf('http://') === 0) {
            window.LARAVEL_BASE = window.LARAVEL_BASE.replace('http://', 'https://');
        }
        return;
    }
    
    // Compute base URL from current location
    const pathname = window.location.pathname;
    const origin = window.location.origin;
    
    // Find the base path by looking for common Laravel paths
    const laravelPaths = ['/admin', '/tenant', '/login', '/logout', '/api', '/me'];
    let basePath = pathname;
    
    for (const path of laravelPaths) {
        const index = pathname.indexOf(path);
        if (index !== -1) {
            basePath = pathname.substring(0, index);
            break;
        }
    }
    
    // Remove trailing slash
    basePath = basePath.replace(/\/$/, '');
    
    window.LARAVEL_BASE = origin + basePath;
    console.log('LARAVEL_BASE computed:', window.LARAVEL_BASE);
})();

