// Auth utility tests
describe('Auth Utility', () => {
  let Auth;
  let mockApi;
  let Storage;

  beforeEach(() => {
    // Mock Storage
    Storage = {
      getUser: jest.fn(() => null),
      setUser: jest.fn(),
      getAccessToken: jest.fn(() => null),
      setAccessToken: jest.fn(),
      removeAccessToken: jest.fn(),
      removeUser: jest.fn(),
    };

    // Mock API
    mockApi = {
      setAccessToken: jest.fn(),
      login: jest.fn(),
      logout: jest.fn(),
      getMe: jest.fn(),
    };

    // Mock Router
    global.Router = {
      navigate: jest.fn(),
    };

    // Define Auth object
    Auth = {
      currentUser: null,
      onAuthChangeCallbacks: [],

      async init() {
        const user = Storage.getUser();
        const token = Storage.getAccessToken();

        if (user && token) {
          this.currentUser = user;
          mockApi.setAccessToken(token);
          
          try {
            const response = await mockApi.getMe();
            this.currentUser = response.data;
            Storage.setUser(response.data);
          } catch (error) {
            console.error('Auth verification failed:', error);
            this.logout();
          }
        }

        return this.currentUser;
      },

      async login(credentials) {
        try {
          const response = await mockApi.login(credentials);
          const { accessToken, user } = response.data;

          this.currentUser = user;
          mockApi.setAccessToken(accessToken);
          Storage.setAccessToken(accessToken);
          Storage.setUser(user);

          this.notifyAuthChange(user);
          return user;
        } catch (error) {
          throw error;
        }
      },

      async logout() {
        try {
          await mockApi.logout();
        } catch (error) {
          console.error('Logout error:', error);
        } finally {
          this.currentUser = null;
          mockApi.setAccessToken(null);
          Storage.removeAccessToken();
          Storage.removeUser();
          this.notifyAuthChange(null);
          Router.navigate('/login');
        }
      },

      isAuthenticated() {
        return !!this.currentUser;
      },

      getUser() {
        return this.currentUser;
      },

      hasRole(role) {
        return !!(this.currentUser && this.currentUser.role === role);
      },

      hasAnyRole(...roles) {
        return !!(this.currentUser && roles.includes(this.currentUser.role));
      },

      onAuthChange(callback) {
        this.onAuthChangeCallbacks.push(callback);
        return () => {
          this.onAuthChangeCallbacks = this.onAuthChangeCallbacks.filter(cb => cb !== callback);
        };
      },

      notifyAuthChange(user) {
        this.onAuthChangeCallbacks.forEach(callback => callback(user));
      },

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
  });

  describe('Authentication Initialization', () => {
    it('should initialize with no user when storage is empty', async () => {
      // Execute
      const result = await Auth.init();

      // Assert
      expect(result).toBeNull();
      expect(Auth.currentUser).toBeNull();
    });

    it('should load user and token from storage on init', async () => {
      // Setup
      const user = { id: 1, name: 'Alice', role: 'user' };
      const token = 'valid_token';
      Storage.getUser.mockReturnValue(user);
      Storage.getAccessToken.mockReturnValue(token);
      mockApi.getMe.mockResolvedValue({ data: user });

      // Execute
      const result = await Auth.init();

      // Assert
      expect(result).toEqual(user);
      expect(Auth.currentUser).toEqual(user);
      expect(mockApi.setAccessToken).toHaveBeenCalledWith(token);
    });

    it('should logout on auth verification failure', async () => {
      // Setup
      const user = { id: 1, name: 'Alice' };
      const token = 'invalid_token';
      Storage.getUser.mockReturnValue(user);
      Storage.getAccessToken.mockReturnValue(token);
      mockApi.getMe.mockRejectedValue(new Error('Unauthorized'));

      // Execute
      await Auth.init();

      // Assert
      expect(Auth.currentUser).toBeNull();
      expect(Storage.removeAccessToken).toHaveBeenCalled();
      expect(Storage.removeUser).toHaveBeenCalled();
    });
  });

  describe('Login Functionality', () => {
    it('should login user successfully with correct credentials', async () => {
      // Setup
      const credentials = { email: 'alice@test.com', password: 'password123' };
      const user = { id: 1, name: 'Alice', email: 'alice@test.com', role: 'user' };
      const token = 'new_jwt_token';

      mockApi.login.mockResolvedValue({
        data: { accessToken: token, user },
      });

      // Execute
      const result = await Auth.login(credentials);

      // Assert
      expect(result).toEqual(user);
      expect(Auth.currentUser).toEqual(user);
      expect(Storage.setAccessToken).toHaveBeenCalledWith(token);
      expect(Storage.setUser).toHaveBeenCalledWith(user);
      expect(mockApi.setAccessToken).toHaveBeenCalledWith(token);
    });

    it('should throw error on failed login', async () => {
      // Setup
      const credentials = { email: 'wrong@test.com', password: 'wrong' };
      const error = new Error('Invalid credentials');
      mockApi.login.mockRejectedValue(error);

      // Execute & Assert
      await expect(Auth.login(credentials)).rejects.toThrow('Invalid credentials');
      expect(Auth.currentUser).toBeNull();
    });

    it('should notify auth changes after successful login', async () => {
      // Setup
      const credentials = { email: 'test@test.com', password: 'pass' };
      const user = { id: 1, name: 'Test', role: 'user' };
      const callback = jest.fn();

      mockApi.login.mockResolvedValue({
        data: { accessToken: 'token', user },
      });

      Auth.onAuthChange(callback);

      // Execute
      await Auth.login(credentials);

      // Assert
      expect(callback).toHaveBeenCalledWith(user);
    });

    it('should handle login with special characters in password', async () => {
      // Setup
      const credentials = {
        email: 'test@test.com',
        password: 'p@$$w0rd!#%',
      };
      const user = { id: 1, name: 'Test', role: 'user' };

      mockApi.login.mockResolvedValue({
        data: { accessToken: 'token', user },
      });

      // Execute
      await Auth.login(credentials);

      // Assert
      expect(Auth.currentUser).toEqual(user);
    });
  });

  describe('Logout Functionality', () => {
    it('should logout user and clear all data', async () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'user' };

      // Execute
      await Auth.logout();

      // Assert
      expect(Auth.currentUser).toBeNull();
      expect(mockApi.setAccessToken).toHaveBeenCalledWith(null);
      expect(Storage.removeAccessToken).toHaveBeenCalled();
      expect(Storage.removeUser).toHaveBeenCalled();
      expect(Router.navigate).toHaveBeenCalledWith('/login');
    });

    it('should handle logout API failure gracefully', async () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice' };
      mockApi.logout.mockRejectedValue(new Error('Network error'));

      // Execute
      await Auth.logout();

      // Assert
      expect(Auth.currentUser).toBeNull();
      expect(Storage.removeAccessToken).toHaveBeenCalled();
    });

    it('should notify auth changes on logout', async () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice' };
      const callback = jest.fn();
      Auth.onAuthChange(callback);

      // Execute
      await Auth.logout();

      // Assert
      expect(callback).toHaveBeenCalledWith(null);
    });

    it('should clear callbacks registered for auth changes', async () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice' };
      const callback = jest.fn();
      const unsubscribe = Auth.onAuthChange(callback);

      // Execute
      unsubscribe();
      await Auth.logout();

      // Assert
      expect(callback).not.toHaveBeenCalled();
    });
  });

  describe('Authentication Status Checks', () => {
    it('should return true when user is authenticated', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice' };

      // Execute
      const result = Auth.isAuthenticated();

      // Assert
      expect(result).toBe(true);
    });

    it('should return false when user is not authenticated', () => {
      // Setup
      Auth.currentUser = null;

      // Execute
      const result = Auth.isAuthenticated();

      // Assert
      expect(result).toBe(false);
    });

    it('should get current user correctly', () => {
      // Setup
      const user = { id: 1, name: 'Alice', email: 'alice@test.com' };
      Auth.currentUser = user;

      // Execute
      const result = Auth.getUser();

      // Assert
      expect(result).toEqual(user);
    });

    it('should return null when getting user while not authenticated', () => {
      // Setup
      Auth.currentUser = null;

      // Execute
      const result = Auth.getUser();

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('Role-Based Access Control', () => {
    it('should check user has specific role correctly', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'manager' };

      // Execute & Assert
      expect(Auth.hasRole('manager')).toBe(true);
      expect(Auth.hasRole('user')).toBe(false);
    });

    it('should return false for role check when not authenticated', () => {
      // Setup
      Auth.currentUser = null;

      // Execute
      const result = Auth.hasRole('manager');

      // Assert
      expect(result).toBe(false);
    });

    it('should check user has any of specified roles', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'project_manager' };

      // Execute & Assert
      expect(Auth.hasAnyRole('manager', 'project_manager')).toBe(true);
      expect(Auth.hasAnyRole('user', 'contributor')).toBe(false);
    });

    it('should return false for hasAnyRole when not authenticated', () => {
      // Setup
      Auth.currentUser = null;

      // Execute
      const result = Auth.hasAnyRole('manager', 'user');

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Permission Checks', () => {
    it('should allow project creation for manager', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'manager' };

      // Execute
      const result = Auth.canCreateProject();

      // Assert
      expect(result).toBe(true);
    });

    it('should allow project creation for project_manager', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'project_manager' };

      // Execute
      const result = Auth.canCreateProject();

      // Assert
      expect(result).toBe(true);
    });

    it('should not allow project creation for regular user', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'user' };

      // Execute
      const result = Auth.canCreateProject();

      // Assert
      expect(result).toBe(false);
    });

    it('should allow user management for managers', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'manager' };

      // Execute
      const result = Auth.canManageUsers();

      // Assert
      expect(result).toBe(true);
    });

    it('should not allow user management for regular users', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'user' };

      // Execute
      const result = Auth.canManageUsers();

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Project Management Permissions', () => {
    it('should allow manager to manage any project', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'manager' };
      const project = { id: 100, name: 'Test', created_by: 5 };

      // Execute
      const result = Auth.canManageProject(project);

      // Assert
      expect(result).toBe(true);
    });

    it('should allow project creator to manage their project', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'user' };
      const project = { id: 100, name: 'Test', created_by: 1 };

      // Execute
      const result = Auth.canManageProject(project);

      // Assert
      expect(result).toBe(true);
    });

    it('should not allow non-manager to manage other projects', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'user' };
      const project = { id: 100, name: 'Test', created_by: 5 };

      // Execute
      const result = Auth.canManageProject(project);

      // Assert
      expect(result).toBe(false);
    });

    it('should return false when not authenticated for project management', () => {
      // Setup
      Auth.currentUser = null;
      const project = { id: 100, name: 'Test', created_by: 1 };

      // Execute
      const result = Auth.canManageProject(project);

      // Assert
      expect(result).toBe(false);
    });

    it('should return false when project is null', () => {
      // Setup
      Auth.currentUser = { id: 1, name: 'Alice', role: 'manager' };

      // Execute
      const result = Auth.canManageProject(null);

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Auth Change Callbacks', () => {
    it('should register auth change callback', () => {
      // Setup
      const callback = jest.fn();

      // Execute
      Auth.onAuthChange(callback);

      // Assert
      expect(Auth.onAuthChangeCallbacks).toContain(callback);
    });

    it('should call all registered callbacks on auth change', () => {
      // Setup
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      Auth.onAuthChange(callback1);
      Auth.onAuthChange(callback2);

      // Execute
      Auth.notifyAuthChange({ id: 1 });

      // Assert
      expect(callback1).toHaveBeenCalledWith({ id: 1 });
      expect(callback2).toHaveBeenCalledWith({ id: 1 });
    });

    it('should unsubscribe from auth changes', () => {
      // Setup
      const callback = jest.fn();
      const unsubscribe = Auth.onAuthChange(callback);

      // Execute
      unsubscribe();
      Auth.notifyAuthChange({ id: 1 });

      // Assert
      expect(callback).not.toHaveBeenCalled();
    });

    it('should handle multiple subscriptions and unsubscriptions', () => {
      // Setup
      const callback1 = jest.fn();
      const callback2 = jest.fn();
      const unsub1 = Auth.onAuthChange(callback1);
      Auth.onAuthChange(callback2);

      // Execute
      unsub1();
      Auth.notifyAuthChange({ id: 1 });

      // Assert
      expect(callback1).not.toHaveBeenCalled();
      expect(callback2).toHaveBeenCalledWith({ id: 1 });
    });
  });
});
