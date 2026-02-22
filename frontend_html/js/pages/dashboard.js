// Dashboard Page
const DashboardPage = {
    projects: [],
    stats: {},

    async render() {
        document.title = 'Dashboard - TaskFlow';
        const app = document.getElementById('app');

        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <h1 style="font-size: 1.875rem; font-weight: 600; margin-bottom: 2rem;">Dashboard</h1>
                        <div id="dashboardContent">
                            <div class="spinner"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadData();
    },

    async loadData() {
        const content = document.getElementById('dashboardContent');
        
        try {
            const response = await api.getMyProjects();
            this.projects = response.data || [];
            
            this.displayContent();
        } catch (error) {
            content.innerHTML = `
                <div class="card">
                    <p style="color: var(--danger-color);">Failed to load dashboard data: ${error.message}</p>
                </div>
            `;
        }
    },

    displayContent() {
        const content = document.getElementById('dashboardContent');
        const user = Auth.getUser();

        content.innerHTML = `
            <div class="mb-4">
                <div class="card-grid">
                    <div class="card">
                        <h3 class="text-muted text-sm">Total Projects</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem;">
                            ${this.projects.length}
                        </p>
                    </div>
                    <div class="card">
                        <h3 class="text-muted text-sm">Your Role</h3>
                        <p style="font-size: 1.5rem; font-weight: 600; margin-top: 0.5rem; text-transform: capitalize;">
                            ${user.role.replace('_', ' ')}
                        </p>
                    </div>
                    <div class="card">
                        <h3 class="text-muted text-sm">Active Projects</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem;">
                            ${this.projects.length}
                        </p>
                    </div>
                </div>
            </div>

            <div class="mb-4">
                <div class="flex items-center justify-between mb-2">
                    <h2 style="font-size: 1.25rem; font-weight: 600;">Your Projects</h2>
                    ${Auth.canCreateProject() ? `
                        <button class="btn btn-primary" onclick="Router.navigateTo('/projects')">
                            View All Projects
                        </button>
                    ` : ''}
                </div>
                
                ${this.projects.length === 0 ? `
                    <div class="card text-center">
                        <p class="text-muted">No projects yet</p>
                        ${Auth.canCreateProject() ? `
                            <button class="btn btn-primary mt-2" onclick="Router.navigateTo('/projects')">
                                Create Your First Project
                            </button>
                        ` : ''}
                    </div>
                ` : `
                    <div class="card-grid">
                        ${this.projects.slice(0, 6).map(project => `
                            <div class="card" style="cursor: pointer;" onclick="Router.navigateTo('/projects/${project.id}')">
                                <div class="flex items-center gap-2 mb-2">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                    </svg>
                                    <h3 style="font-weight: 600;">${escapeHtml(project.name)}</h3>
                                </div>
                                <p class="text-sm text-muted">
                                    Role: <span style="text-transform: capitalize;">${project.project_role.replace('_', ' ')}</span>
                                </p>
                                <p class="text-sm text-muted">
                                    Created: ${formatDate(project.created_at)}
                                </p>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>
        `;
    },
};
