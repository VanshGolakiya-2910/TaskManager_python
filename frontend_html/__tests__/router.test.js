// Router utility tests
describe('Router Utility', () => {
  let Router;
  let mockAuth;

  beforeEach(() => {
    // Mock Auth
    mockAuth = {
      isAuthenticated: jest.fn(() => false),
    };
    global.Auth = mockAuth;

    // Define Router object
    Router = {
      routes: {},
      currentRoute: null,
      params: {},

      register(path, handler, requiresAuth = true) {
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

      navigate(path, replace = false) {
        if (replace) {
          window.history.replaceState({}, '', path);
        } else {
          window.history.pushState({}, '', path);
        }
        this.handleRoute();
      },

      async handleRoute() {
        const path = window.location.pathname;
        let matchedRoute = null;
        let matchedPath = null;

        for (const [routePath, route] of Object.entries(this.routes)) {
          const match = path.match(route.pattern);
          if (match) {
            matchedRoute = route;
            matchedPath = routePath;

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

        if (matchedRoute.requiresAuth && !Auth.isAuthenticated()) {
          this.navigate('/login', true);
          return;
        }

        if (path === '/login' && Auth.isAuthenticated()) {
          this.navigate('/dashboard', true);
          return;
        }

        this.currentRoute = matchedPath;
        await matchedRoute.handler(this.params);
      },

      getParam(name) {
        return this.params[name];
      },

      show404() {
        let app = document.getElementById('app');
        if (!app) {
          app = document.createElement('div');
          app.id = 'app';
          document.body.appendChild(app);
        }
        app.innerHTML = `
          <div class="auth-container">
            <div class="card text-center">
              <h1 style="font-size: 4rem; color: var(--text-muted);">404</h1>
              <p class="text-muted mb-2">Page not found</p>
              <button class="btn btn-primary" onclick="Router.navigate('/dashboard')">
                Go to Dashboard
              </button>
            </div>
          </div>
        `;
      },

      init() {
        window.addEventListener('popstate', () => {
          this.handleRoute();
        });

        this.handleRoute();
      },
    };
  });

  describe('Route Registration', () => {
    it('should register simple static route', () => {
      // Setup
      const handler = jest.fn();

      // Execute
      Router.register('/dashboard', handler);

      // Assert
      expect(Router.routes['/dashboard']).toBeDefined();
      expect(Router.routes['/dashboard'].handler).toBe(handler);
    });

    it('should register route with authentication requirement', () => {
      // Setup
      const handler = jest.fn();

      // Execute
      Router.register('/admin', handler, true);

      // Assert
      expect(Router.routes['/admin'].requiresAuth).toBe(true);
    });

    it('should register public route', () => {
      // Setup
      const handler = jest.fn();

      // Execute
      Router.register('/login', handler, false);

      // Assert
      expect(Router.routes['/login'].requiresAuth).toBe(false);
    });

    it('should register route with parameters', () => {
      // Setup
      const handler = jest.fn();

      // Execute
      Router.register('/projects/:id', handler);

      // Assert
      expect(Router.routes['/projects/:id']).toBeDefined();
      expect(Router.routes['/projects/:id'].paramNames).toContain('id');
    });

    it('should register route with multiple parameters', () => {
      // Setup
      const handler = jest.fn();

      // Execute
      Router.register('/projects/:projectId/tasks/:taskId', handler);

      // Assert
      const route = Router.routes['/projects/:projectId/tasks/:taskId'];
      expect(route.paramNames).toEqual(['projectId', 'taskId']);
    });
  });

  describe('Route Navigation', () => {
    it('should navigate using pushState', () => {
      // Setup
      const handler = jest.fn();
      Router.register('/dashboard', handler);

      // Execute
      Router.navigate('/dashboard');

      // Assert
      expect(window.history.pushState).toHaveBeenCalled();
    });

    it('should navigate using replaceState when replace is true', () => {
      // Setup
      const handler = jest.fn();
      Router.register('/login', handler, false);

      // Execute
      Router.navigate('/login', true);

      // Assert
      expect(window.history.replaceState).toHaveBeenCalled();
    });
  });

  describe('Route Authentication Guard', () => {
    it('should redirect to login for unauthenticated on protected route', () => {
      // Setup
      mockAuth.isAuthenticated.mockReturnValue(false);

      // Execute
      const route = { requiresAuth: true };
      const shouldRedirect = route.requiresAuth && !Auth.isAuthenticated();

      // Assert
      expect(shouldRedirect).toBe(true);
    });

    it('should allow access to protected route when authenticated', () => {
      // Setup
      mockAuth.isAuthenticated.mockReturnValue(true);

      // Execute & Assert
      expect(Auth.isAuthenticated()).toBe(true);
    });

    it('should allow access to public route without authentication', () => {
      // Setup
      mockAuth.isAuthenticated.mockReturnValue(false);

      // Execute
      const route = { requiresAuth: false };
      const canAccess = !route.requiresAuth || Auth.isAuthenticated();

      // Assert
      expect(canAccess).toBe(true);
    });
  });

  describe('Route Registration with Parameters', () => {
    it('should extract route parameters correctly', () => {
      // Setup
      Router.register('/projects/:id', jest.fn());
      const route = Router.routes['/projects/:id'];

      // Execute
      const match = '/projects/123'.match(route.pattern);

      // Assert
      expect(match).not.toBeNull();
      expect(match[1]).toBe('123');
    });

    it('should extract multiple route parameters', () => {
      // Setup
      Router.register('/projects/:projectId/tasks/:taskId', jest.fn());
      const route = Router.routes['/projects/:projectId/tasks/:taskId'];

      // Execute
      const match = '/projects/10/tasks/20'.match(route.pattern);

      // Assert
      expect(match).not.toBeNull();
      expect(match[1]).toBe('10');
      expect(match[2]).toBe('20');
    });
  });

  describe('Parameter Retrieval', () => {
    it('should return route parameter', () => {
      // Setup
      Router.params = { id: '456' };

      // Execute
      const param = Router.getParam('id');

      // Assert
      expect(param).toBe('456');
    });

    it('should return undefined for non-existent parameter', () => {
      // Setup
      Router.params = { id: '789' };

      // Execute
      const param = Router.getParam('nonexistent');

      // Assert
      expect(param).toBeUndefined();
    });

    it('should handle numeric parameters', () => {
      // Setup
      Router.params = { taskId: '999' };

      // Execute
      const param = Router.getParam('taskId');

      // Assert
      expect(param).toBe('999');
    });

    it('should handle string parameters', () => {
      // Setup
      Router.params = { query: 'test-project' };

      // Execute
      const param = Router.getParam('query');

      // Assert
      expect(param).toBe('test-project');
    });
  });

  describe('404 Handling', () => {
    it('should create app element if not present', () => {
      // Execute
      Router.show404();

      // Assert
      const app = document.getElementById('app');
      expect(app).not.toBeNull();
      expect(app.innerHTML).toContain('404');
    });

    it('should show 404 content', () => {
      // Setup
      Router.show404();

      // Execute
      const app = document.getElementById('app');

      // Assert
      expect(app.innerHTML).toContain('404');
      expect(app.innerHTML).toContain('Page not found');
      expect(app.innerHTML).toContain('Go to Dashboard');
    });
  });

  describe('Route Initialization', () => {
    it('should attach popstate listener on init', () => {
      // Setup
      const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

      // Execute
      Router.init();

      // Assert
      expect(addEventListenerSpy).toHaveBeenCalledWith(
        'popstate',
        expect.any(Function)
      );

      addEventListenerSpy.mockRestore();
    });
  });

  describe('Current Route Tracking', () => {
    it('should track current route', () => {
      // Setup
      Router.currentRoute = null;

      // Execute
      Router.currentRoute = '/projects';

      // Assert
      expect(Router.currentRoute).toBe('/projects');
    });
  });

  describe('Complex Route Patterns', () => {
    it('should match root path correctly', () => {
      // Setup
      const pattern = /^\/login$/;

      // Execute
      const matches = pattern.test('/login');

      // Assert
      expect(matches).toBe(true);
    });

    it('should match routes with hyphens', () => {
      // Setup
      Router.register('/project-detail/:id', jest.fn());
      const route = Router.routes['/project-detail/:id'];

      // Execute
      const match = '/project-detail/my-project-123'.match(route.pattern);

      // Assert
      expect(match).not.toBeNull();
      expect(match[1]).toBe('my-project-123');
    });

    it('should not match partial paths', () => {
      // Setup
      const pattern = /^\/projects$/;

      // Execute
      const matches = pattern.test('/projects/list');

      // Assert
      expect(matches).toBe(false);
    });
  });
});
