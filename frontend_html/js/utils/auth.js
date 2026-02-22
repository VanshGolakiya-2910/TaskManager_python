// Authentication Manager
const Auth = {
    currentUser: null,
    onAuthChangeCallbacks: [],

    // Initialize auth
    async init() {
        const user = Storage.getUser();
        const token = Storage.getAccessToken();

        if (user && token) {
            this.currentUser = user;
            api.setAccessToken(token);
            
            // Verify token is still valid
            try {
                const response = await api.getMe();
                this.currentUser = response.data;
                Storage.setUser(response.data);
            } catch (error) {
                console.error('Auth verification failed:', error);
                this.logout();
            }
        }

        return this.currentUser;
    },

    // Login
    async login(credentials) {
        try {
            console.log('Auth.login called with email:', credentials.email);
            const response = await api.login(credentials);
            console.log('API login response:', response);
            
            const { accessToken } = response.data;
            
            if (!accessToken) {
                throw new Error('No access token in login response');
            }
            
            console.log('Got access token, setting it:', accessToken.substring(0, 20) + '...');
            api.setAccessToken(accessToken);
            Storage.setAccessToken(accessToken);
            
            // Fetch user data using the new token
            console.log('Fetching user data...');
            const userResponse = await api.getMe();
            const user = userResponse.data;
            
            console.log('Got user data:', user);
            this.currentUser = user;
            Storage.setUser(user);

            this.notifyAuthChange(user);
            console.log('Auth.login completed successfully');
            return user;
        } catch (error) {
            console.error('Auth.login error:', error);
            throw error;
        }
    },

    // Logout
    async logout() {
        try {
            await api.logout();
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            this.currentUser = null;
            api.setAccessToken(null);
            Storage.removeAccessToken();
            Storage.removeUser();
            this.notifyAuthChange(null);
            await Router.navigate('/login', true);
        }
    },

    // Check if user is authenticated
    isAuthenticated() {
        return !!this.currentUser;
    },

    // Get current user
    getUser() {
        return this.currentUser;
    },

    // Check if user has specific role
    hasRole(role) {
        return this.currentUser && this.currentUser.role === role;
    },

    // Check if user has any of the specified roles
    hasAnyRole(...roles) {
        return this.currentUser && roles.includes(this.currentUser.role);
    },

    // Subscribe to auth changes
    onAuthChange(callback) {
        this.onAuthChangeCallbacks.push(callback);
        return () => {
            this.onAuthChangeCallbacks = this.onAuthChangeCallbacks.filter(cb => cb !== callback);
        };
    },

    // Notify auth change
    notifyAuthChange(user) {
        this.onAuthChangeCallbacks.forEach(callback => callback(user));
    },

    // Permission checks
    canCreateProject() {
        return this.hasAnyRole('manager', 'project_manager');
    },

    canManageUsers() {
        return this.hasAnyRole('manager', 'project_manager');
    },

    canManageProject(project) {
        if (!this.currentUser || !project) return false;
        return this.currentUser.role === 'manager' || project.created_by === this.currentUser.id;
    },
};
