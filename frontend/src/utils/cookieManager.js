import Cookie from "js-cookie";

class CookieManager {
  constructor() {
    this.isDevelopment = import.meta.env.DEV;
    this.isSecure = !this.isDevelopment && window.location.protocol === 'https:';
  }

  setAuthCookie(name, value, options = {}) {
    const defaultOptions = {
      secure: this.isSecure,
      sameSite: 'Lax',
      path: '/'
    };

    Cookie.set(name, value, { ...defaultOptions, ...options });
  }

  getAuthCookie(name) {
    return Cookie.get(name);
  }

  removeAuthCookie(name) {
    // Try multiple removal strategies to ensure cookie is deleted
    const removeOptions = [
      { path: '/' },
      { path: '/', domain: window.location.hostname },
      { path: '/', domain: `.${window.location.hostname}` },
      {} // Default
    ];

    removeOptions.forEach(options => {
      Cookie.remove(name, options);
    });
  }

  clearAllAuthCookies() {
    const authCookieNames = ['access_token', 'refresh_token'];
    
    authCookieNames.forEach(name => {
      this.removeAuthCookie(name);
    });

    // Also try to clear any cookies that might have different names
    const allCookies = Cookie.get();
    Object.keys(allCookies).forEach(cookieName => {
      if (cookieName.includes('token') || cookieName.includes('auth')) {
        this.removeAuthCookie(cookieName);
      }
    });
  }

  // Check if cookies are working properly
  testCookieSupport() {
    try {
      const testName = 'cookie_test';
      const testValue = 'test_value';
      
      Cookie.set(testName, testValue);
      const retrieved = Cookie.get(testName);
      Cookie.remove(testName);
      
      return retrieved === testValue;
    } catch (error) {
      console.error('Cookie support test failed:', error);
      return false;
    }
  }

  // Debug function to list all cookies
  debugCookies() {
    console.log('All cookies:', Cookie.get());
    console.log('Cookie support:', this.testCookieSupport());
    console.log('Environment:', {
      isDevelopment: this.isDevelopment,
      isSecure: this.isSecure,
      protocol: window.location.protocol,
      hostname: window.location.hostname
    });
  }
}

export default new CookieManager();
