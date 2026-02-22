// API Configuration and HTTP Client
const API_BASE_URL = 'http://localhost:3000/api/v1';

class ApiClient {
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
                // Try to refresh token on 401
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
            // Don't expose internal error details to user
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

    // Auth API
    async login(credentials) {
        return this.post('/auth/login', credentials, { skipAuth: true });
    }

    async logout() {
        return this.post('/auth/logout');
    }

    async forgotPassword(email) {
        return this.post('/auth/forgot-password', { email }, { skipAuth: true });
    }

    async resetPassword(token, password) {
        return this.post('/auth/reset-password', { token, password }, { skipAuth: true });
    }

    // User API
    async getMe() {
        return this.get('/users/me');
    }

    async getAllUsers() {
        return this.get('/users');
    }

    async getAvailableUsers() {
        return this.get('/users/available');
    }

    async createUser(userData) {
        return this.post('/users/create', userData);
    }

    async updateProfile(userData) {
        return this.put('/users/me', userData);
    }

    // Project API
    async getMyProjects() {
        return this.get('/projects/my');
    }

    async getProjectById(projectId) {
        return this.get(`/projects/${projectId}`);
    }

    async createProject(projectData) {
        return this.post('/projects', projectData);
    }

    async getProjectMembers(projectId) {
        return this.get(`/projects/${projectId}/members`);
    }

    async addProjectMember(projectId, memberData) {
        return this.post(`/projects/${projectId}/members`, memberData);
    }

    async removeProjectMember(projectId, userId) {
        return this.delete(`/projects/${projectId}/members/${userId}`);
    }

    async transferProjectOwnership(projectId, newManagerId) {
        return this.post(`/projects/${projectId}/transfer`, { newManagerId });
    }

    // Task API
    async getProjectTasks(projectId) {
        return this.get(`/tasks/project/${projectId}`);
    }

    async getMyAssignedTasks(projectId) {
        return this.get(`/tasks/project/${projectId}/my`);
    }

    async getTaskById(projectId, taskId) {
        return this.get(`/tasks/project/${projectId}/${taskId}`);
    }

    async createTask(projectId, taskData) {
        return this.post(`/tasks/project/${projectId}`, taskData);
    }

    async updateTaskStatus(projectId, taskId, status) {
        return this.patch(`/tasks/project/${projectId}/${taskId}/status`, { status });
    }

    async deleteTask(projectId, taskId) {
        return this.delete(`/tasks/project/${projectId}/${taskId}`);
    }

    // Comment API
    async getTaskComments(projectId, taskId) {
        return this.get(`/comments/projects/${projectId}/tasks/${taskId}`);
    }

    async addTaskComment(projectId, taskId, content) {
        return this.post(`/comments/projects/${projectId}/tasks/${taskId}`, { content });
    }

    // File API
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

    async getProjectFiles(projectId) {
        return this.get(`/files/projects/${projectId}`);
    }

    async getTaskFiles(projectId, taskId) {
        return this.get(`/files/projects/${projectId}/tasks/${taskId}`);
    }

    async downloadFile(fileId) {
        window.open(`${this.baseURL}/files/${fileId}/download`, '_blank');
    }

    async deleteFile(fileId) {
        return this.delete(`/files/${fileId}`);
    }
}

// Global API instance
const api = new ApiClient(API_BASE_URL);
