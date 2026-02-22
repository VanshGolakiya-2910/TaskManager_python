// API Client tests
describe('API Client', () => {
  const API_BASE_URL = 'http://localhost:3000/api/v1';
  let ApiClient;
  let api;

  beforeEach(() => {
    global.fetch = jest.fn();

    // Define ApiClient class
    ApiClient = class ApiClient {
      constructor(baseURL) {
        this.baseURL = baseURL;
        this.accessToken = null;
      }

      setAccessToken(token) {
        this.accessToken = token;
      }

      getAccessToken() {
        return this.accessToken;
      }

      async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            ...options.headers,
          },
          credentials: 'include',
        };

        if (this.accessToken && !options.skipAuth) {
          config.headers['Authorization'] = `Bearer ${this.accessToken}`;
        }

        try {
          const response = await fetch(url, config);
          const data = await response.json();

          if (!response.ok) {
            if (response.status === 401 && !options._retry) {
              const refreshed = await this.refreshToken();
              if (refreshed) {
                options._retry = true;
                return this.request(endpoint, options);
              } else {
                throw new Error(data.message || 'Unauthorized');
              }
            }
            throw new Error(data.message || 'Request failed');
          }

          return data;
        } catch (error) {
          console.error('API Error:', error);
          if (error.message === 'Failed to fetch') {
            throw new Error('Unable to connect to server. Please check if the backend is running.');
          }
          throw error;
        }
      }

      async get(endpoint, options = {}) {
        return this.request(endpoint, { ...options, method: 'GET' });
      }

      async post(endpoint, body, options = {}) {
        return this.request(endpoint, {
          ...options,
          method: 'POST',
          body: JSON.stringify(body),
        });
      }

      async put(endpoint, body, options = {}) {
        return this.request(endpoint, {
          ...options,
          method: 'PUT',
          body: JSON.stringify(body),
        });
      }

      async patch(endpoint, body, options = {}) {
        return this.request(endpoint, {
          ...options,
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      }

      async delete(endpoint, options = {}) {
        return this.request(endpoint, { ...options, method: 'DELETE' });
      }

      async refreshToken() {
        try {
          const data = await this.post('/auth/refresh', {}, { skipAuth: true });
          if (data.data && data.data.accessToken) {
            this.setAccessToken(data.data.accessToken);
            return true;
          }
          return false;
        } catch (error) {
          return false;
        }
      }

      async login(credentials) {
        return this.post('/auth/login', credentials, { skipAuth: true });
      }

      async logout() {
        return this.post('/auth/logout');
      }

      async getMe() {
        return this.get('/users/me');
      }

      async getAllUsers() {
        return this.get('/users');
      }

      async getMyProjects() {
        return this.get('/projects/my');
      }

      async createProject(projectData) {
        return this.post('/projects', projectData);
      }

      async getProjectTasks(projectId) {
        return this.get(`/tasks/project/${projectId}`);
      }

      async createTask(projectId, taskData) {
        return this.post(`/tasks/project/${projectId}`, taskData);
      }

      async updateTaskStatus(projectId, taskId, status) {
        return this.patch(`/tasks/project/${projectId}/${taskId}/status`, { status });
      }

      async uploadFile(projectId, taskId, file) {
        const formData = new FormData();
        formData.append('file', file);

        const endpoint = taskId
          ? `/files/projects/${projectId}/tasks/${taskId}/upload`
          : `/files/projects/${projectId}/upload`;

        const url = `${this.baseURL}${endpoint}`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.accessToken}`,
          },
          credentials: 'include',
          body: formData,
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || 'Upload failed');
        }
        return data;
      }

      async downloadFile(fileId) {
        window.open(`${this.baseURL}/files/${fileId}/download`, '_blank');
      }

      async deleteFile(fileId) {
        return this.delete(`/files/${fileId}`);
      }
    };

    api = new ApiClient(API_BASE_URL);
  });

  describe('Token Management', () => {
    it('should set access token correctly', () => {
      // Setup
      const token = 'test_token_123';

      // Execute
      api.setAccessToken(token);

      // Assert
      expect(api.getAccessToken()).toBe(token);
    });

    it('should get access token correctly', () => {
      // Setup
      const token = 'jwt_token_xyz';
      api.accessToken = token;

      // Execute
      const result = api.getAccessToken();

      // Assert
      expect(result).toBe(token);
    });

    it('should return null when no token set', () => {
      // Execute
      const result = api.getAccessToken();

      // Assert
      expect(result).toBeNull();
    });
  });

  describe('HTTP Requests - GET', () => {
    it('should perform successful GET request', async () => {
      // Setup
      const mockData = { id: 1, name: 'Test' };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockData,
      });

      // Execute
      const result = await api.get('/projects/1');

      // Assert
      expect(result).toEqual(mockData);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/projects/1'),
        expect.objectContaining({ method: 'GET' })
      );
    });

    it('should include authorization header in GET request', async () => {
      // Setup
      const token = 'bearer_token';
      api.setAccessToken(token);
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      // Execute
      await api.get('/protected/endpoint');

      // Assert
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': `Bearer ${token}`,
          }),
        })
      );
    });

    it('should handle GET request error', async () => {
      // Setup
      const errorMessage = 'Not Found';
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: errorMessage }),
      });

      // Execute & Assert
      await expect(api.get('/invalid')).rejects.toThrow(errorMessage);
    });
  });

  describe('HTTP Requests - POST', () => {
    it('should perform successful POST request', async () => {
      // Setup
      const payload = { email: 'test@test.com', password: 'pass123' };
      const mockResponse = { accessToken: 'token', user: { id: 1 } };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.post('/auth/login', payload, { skipAuth: true });

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(payload),
        })
      );
    });

    it('should not include auth header when skipAuth is true', async () => {
      // Setup
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      // Execute
      await api.post('/auth/login', {}, { skipAuth: true });

      // Assert
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.not.objectContaining({
          headers: expect.objectContaining({
            'Authorization': expect.any(String),
          }),
        })
      );
    });

    it('should handle POST request failure', async () => {
      // Setup
      const errorMessage = 'Invalid credentials';
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: errorMessage }),
      });

      // Execute & Assert
      await expect(api.post('/auth/login', {})).rejects.toThrow(errorMessage);
    });
  });

  describe('HTTP Requests - PUT', () => {
    it('should perform PUT request successfully', async () => {
      // Setup
      const updateData = { name: 'Updated Name' };
      const mockResponse = { id: 1, name: 'Updated Name' };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.put('/users/me', updateData);

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ method: 'PUT' })
      );
    });
  });

  describe('HTTP Requests - PATCH', () => {
    it('should perform PATCH request successfully', async () => {
      // Setup
      const patches = { status: 'done' };
      const mockResponse = { id: 1, status: 'done' };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.patch('/tasks/1/status', patches);

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ method: 'PATCH' })
      );
    });
  });

  describe('HTTP Requests - DELETE', () => {
    it('should perform DELETE request successfully', async () => {
      // Setup
      const mockResponse = { success: true };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.delete('/files/123');

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ method: 'DELETE' })
      );
    });

    it('should handle DELETE request error', async () => {
      // Setup
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => ({ message: 'File not found' }),
      });

      // Execute & Assert
      await expect(api.delete('/files/invalid')).rejects.toThrow('File not found');
    });
  });

  describe('Auth API Endpoints', () => {
    it('should login with credentials', async () => {
      // Setup
      const credentials = { email: 'user@test.com', password: 'password' };
      const mockResponse = { accessToken: 'token123', user: { id: 1, name: 'User' } };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.login(credentials);

      // Assert
      expect(result).toEqual(mockResponse);
    });

    it('should logout user', async () => {
      // Setup
      api.setAccessToken('token');
      const mockResponse = { success: true };
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.logout();

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/logout'),
        expect.any(Object)
      );
    });
  });

  describe('User API Endpoints', () => {
    it('should get current user info', async () => {
      // Setup
      const mockUser = { id: 1, name: 'Alice', email: 'alice@test.com' };
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUser,
      });

      // Execute
      const result = await api.getMe();

      // Assert
      expect(result).toEqual(mockUser);
    });

    it('should get all users', async () => {
      // Setup
      const mockUsers = [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ];
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockUsers,
      });

      // Execute
      const result = await api.getAllUsers();

      // Assert
      expect(result).toEqual(mockUsers);
    });
  });

  describe('Project API Endpoints', () => {
    it('should get user projects', async () => {
      // Setup
      const mockProjects = [
        { id: 1, name: 'Project A' },
        { id: 2, name: 'Project B' },
      ];
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockProjects,
      });

      // Execute
      const result = await api.getMyProjects();

      // Assert
      expect(result).toEqual(mockProjects);
    });

    it('should create new project', async () => {
      // Setup
      const projectData = { name: 'New Project', description: 'Description' };
      const mockResponse = { id: 1, ...projectData };
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.createProject(projectData);

      // Assert
      expect(result).toEqual(mockResponse);
    });
  });

  describe('Task API Endpoints', () => {
    it('should get project tasks', async () => {
      // Setup
      const projectId = 1;
      const mockTasks = [
        { id: 1, title: 'Task 1', status: 'to-do' },
        { id: 2, title: 'Task 2', status: 'in-progress' },
      ];
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockTasks,
      });

      // Execute
      const result = await api.getProjectTasks(projectId);

      // Assert
      expect(result).toEqual(mockTasks);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(`/tasks/project/${projectId}`),
        expect.any(Object)
      );
    });

    it('should create task in project', async () => {
      // Setup
      const projectId = 1;
      const taskData = { title: 'New Task', description: 'Task description' };
      const mockResponse = { id: 1, ...taskData };
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.createTask(projectId, taskData);

      // Assert
      expect(result).toEqual(mockResponse);
    });

    it('should update task status', async () => {
      // Setup
      const projectId = 1;
      const taskId = 5;
      const newStatus = 'done';
      const mockResponse = { id: taskId, status: newStatus };
      api.setAccessToken('token');
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      // Execute
      const result = await api.updateTaskStatus(projectId, taskId, newStatus);

      // Assert
      expect(result).toEqual(mockResponse);
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining(`/tasks/project/${projectId}/${taskId}/status`),
        expect.any(Object)
      );
    });
  });

  describe('Token Refresh', () => {
    it('should refresh token on 401 response', async () => {
      // Setup
      const newToken = 'new_token_456';
      api.setAccessToken('old_token');
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Unauthorized' }),
      }).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: { accessToken: newToken } }),
      }).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ success: true }),
      });

      // Execute
      const result = await api.get('/protected');

      // Assert
      expect(result).toEqual({ success: true });
      expect(api.getAccessToken()).toBe(newToken);
    });

    it('should not retry request if refresh fails', async () => {
      // Setup
      api.setAccessToken('expiredToken');
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Unauthorized' }),
      }).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Refresh failed' }),
      });

      // Execute & Assert
      await expect(api.get('/protected')).rejects.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should throw custom error for network failure', async () => {
      // Setup
      fetch.mockRejectedValueOnce(new Error('Failed to fetch'));

      // Execute & Assert
      await expect(api.get('/endpoint')).rejects.toThrow('Unable to connect to server');
    });

    it('should include error message from API response', async () => {
      // Setup
      const errorMessage = 'Custom error message from API';
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ message: errorMessage }),
      });

      // Execute & Assert
      await expect(api.get('/endpoint')).rejects.toThrow(errorMessage);
    });

    it('should use default error message if not provided', async () => {
      // Setup
      fetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      });

      // Execute & Assert
      await expect(api.get('/endpoint')).rejects.toThrow('Request failed');
    });
  });

  describe('Content Headers', () => {
    it('should set Content-Type header to application/json', async () => {
      // Setup
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      // Execute
      await api.post('/endpoint', {});

      // Assert
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
        })
      );
    });

    it('should include credentials in requests', async () => {
      // Setup
      fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      // Execute
      await api.get('/endpoint');

      // Assert
      expect(fetch).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          credentials: 'include',
        })
      );
    });
  });
});
