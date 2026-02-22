// Simple Client-Side Router
const Router = {
    routes: {},
    currentRoute: null,
    params: {},

    // Register a route
    register(path, handler, requiresAuth = true) {
        // Convert path to regex pattern
        const paramNames = [];
        const pattern = path
            .replace(/\//g, '\\/')
            .replace(/:(\w+)/g, (match, paramName) => {
                paramNames.push(paramName);
                return '([^/]+)';
            });

        this.routes[path] = {
            handler,
            requiresAuth,
            pattern: new RegExp(`^${pattern}$`),
            paramNames,
        };
    },

    // Navigate to a path (async version - use for awaiting)
    async navigate(path, replace = false) {
        if (replace) {
            window.history.replaceState({}, '', path);
        } else {
            window.history.pushState({}, '', path);
        }
        await this.handleRoute();
    },

    // Navigate to a path (sync version - use for onClick handlers)
    navigateTo(path, replace = false) {
        if (replace) {
            window.history.replaceState({}, '', path);
        } else {
            window.history.pushState({}, '', path);
        }
        // Don't await - let it run in background
        this.handleRoute();
    },

    // Handle route change
    async handleRoute() {
        const path = window.location.pathname;
        let matchedRoute = null;
        let matchedPath = null;

        // Find matching route
        for (const [routePath, route] of Object.entries(this.routes)) {
            const match = path.match(route.pattern);
            if (match) {
                matchedRoute = route;
                matchedPath = routePath;

                // Extract params
                this.params = {};
                route.paramNames.forEach((name, index) => {
                    this.params[name] = match[index + 1];
                });
                break;
            }
        }

        if (!matchedRoute) {
            this.show404();
            return;
        }

        // Check authentication
        if (matchedRoute.requiresAuth && !Auth.isAuthenticated()) {
            console.log('Route requires auth, user not authenticated. Redirecting to login.');
            this.navigate('/login', true);
            return;
        }

        // If on login page and authenticated, redirect to dashboard
        if (path === '/login' && Auth.isAuthenticated()) {
            console.log('User is authenticated, redirecting from login to dashboard.');
            this.navigate('/dashboard', true);
            return;
        }

        // Call route handler
        this.currentRoute = matchedPath;
        try {
            await matchedRoute.handler(this.params);
        } catch (error) {
            console.error('Route handler error:', error);
            // Show error page
            const app = document.getElementById('app');
            app.innerHTML = `
                <div class="auth-container">
                    <div class="card text-center">
                        <h1 style="color: var(--danger-color);">Error Loading Page</h1>
                        <p class="text-muted mb-2">${error.message}</p>
                        <button class="btn btn-primary" onclick="Router.navigateTo('/dashboard')">
                            Go to Dashboard
                        </button>
                    </div>
                </div>
            `;
        }
    },

    // Get route parameter
    getParam(name) {
        return this.params[name];
    },

    // Show 404 page
    show404() {
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="auth-container">
                <div class="card text-center">
                    <h1 style="font-size: 4rem; color: var(--text-muted);">404</h1>
                    <p class="text-muted mb-2">Page not found</p>
                    <button class="btn btn-primary" onclick="Router.navigateTo('/dashboard')">
                        Go to Dashboard
                    </button>
                </div>
            </div>
        `;
    },

    // Initialize router
    init() {
        // Handle browser back/forward
        window.addEventListener('popstate', () => {
            this.handleRoute();
        });

        // Handle initial route
        this.handleRoute();
    },
};
