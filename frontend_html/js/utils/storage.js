// Local Storage Utility
const Storage = {
    // Keys
    KEYS: {
        USER: 'taskflow_user',
        THEME: 'taskflow_theme',
        ACCESS_TOKEN: 'taskflow_access_token',
    },

    // Set item
    set(key, value) {
        try {
            const data = typeof value === 'string' ? value : JSON.stringify(value);
            localStorage.setItem(key, data);
            return true;
        } catch (error) {
            console.error('Storage set error:', error);
            return false;
        }
    },

    // Get item
    get(key, parseJson = true) {
        try {
            const data = localStorage.getItem(key);
            // Handle null, empty string, and the string "undefined"
            if (!data || data === 'undefined') return null;
            return parseJson ? JSON.parse(data) : data;
        } catch (error) {
            console.error('Storage get error:', error);
            return null;
        }
    },

    // Remove item
    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error('Storage remove error:', error);
            return false;
        }
    },

    // Clear all
    clear() {
        try {
            localStorage.clear();
            return true;
        } catch (error) {
            console.error('Storage clear error:', error);
            return false;
        }
    },

    // User management
    getUser() {
        return this.get(this.KEYS.USER);
    },

    setUser(user) {
        return this.set(this.KEYS.USER, user);
    },

    removeUser() {
        return this.remove(this.KEYS.USER);
    },

    // Theme management
    getTheme() {
        return this.get(this.KEYS.THEME, false) || 'light';
    },

    setTheme(theme) {
        return this.set(this.KEYS.THEME, theme);
    },

    // Token management
    getAccessToken() {
        return this.get(this.KEYS.ACCESS_TOKEN, false);
    },

    setAccessToken(token) {
        return this.set(this.KEYS.ACCESS_TOKEN, token);
    },

    removeAccessToken() {
        return this.remove(this.KEYS.ACCESS_TOKEN);
    },
};
