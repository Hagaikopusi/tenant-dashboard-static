/**
 * Session Handler - Auto redirect ke login jika session habis
 * File ini harus di-load di semua halaman yang memerlukan authentication
 */

// Helper untuk handle 401/403 errors
async function handleAuthError(response, errorMessage) {
    if (response.status === 401 || response.status === 403) {
        try {
            const data = await response.json();
            const redirectUrl = data.redirect || `${window.LARAVEL_BASE || ''}/login`;
            const message = data.message || errorMessage || 'Sesi anda habis. Silakan login kembali.';
            
            // Simpan message di sessionStorage untuk ditampilkan di halaman login
            sessionStorage.setItem('session_expired_message', message);
            
            // Redirect ke login
            window.location.href = redirectUrl;
        } catch (e) {
            // Jika response bukan JSON, tetap redirect
            const redirectUrl = `${window.LARAVEL_BASE || ''}/login`;
            sessionStorage.setItem('session_expired_message', errorMessage || 'Sesi anda habis. Silakan login kembali.');
            window.location.href = redirectUrl;
        }
        return true; // Indicates error was handled
    }
    return false; // Error not handled
}

// Helper untuk check response dan handle auth error
async function checkAuthResponse(response) {
    if (response.status === 401 || response.status === 403) {
        await handleAuthError(response, 'Sesi anda habis. Silakan login kembali.');
        return null; // Return null to indicate redirect
    }
    return response; // Return response if OK
}

// Enhanced fetch dengan auto-handle session expired
async function fetchWithAuth(url, options = {}) {
    try {
        const response = await fetch(url, options);
        
        // Handle 401/403 - Session expired
        if (response.status === 401 || response.status === 403) {
            const data = await response.json().catch(() => ({}));
            const redirectUrl = data.redirect || `${window.LARAVEL_BASE || ''}/login`;
            const message = data.message || 'Sesi anda habis. Silakan login kembali.';
            
            sessionStorage.setItem('session_expired_message', message);
            window.location.href = redirectUrl;
            return null; // Return null to indicate redirect
        }
        
        return response;
    } catch (error) {
        console.error('Fetch error:', error);
        throw error;
    }
}

// Check session expired message saat page load
document.addEventListener('DOMContentLoaded', () => {
    const expiredMessage = sessionStorage.getItem('session_expired_message');
    if (expiredMessage) {
        // Tampilkan notifikasi jika ada
        const errorElement = document.getElementById('error-message');
        if (errorElement) {
            errorElement.textContent = expiredMessage;
            errorElement.style.display = 'block';
            errorElement.style.backgroundColor = '#f39c12'; // Orange color
            errorElement.style.color = '#fff';
        } else {
            // Jika tidak ada error element, tampilkan alert
            alert(expiredMessage);
        }
        
        // Hapus message dari sessionStorage setelah ditampilkan
        sessionStorage.removeItem('session_expired_message');
    }
});

