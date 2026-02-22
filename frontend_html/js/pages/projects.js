// Projects List Page
const ProjectsPage = {
    projects: [],
    createModalOpen: false,

    async render() {
        document.title = 'Projects - TaskFlow';
        const app = document.getElementById('app');

        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <div class="flex items-center justify-between mb-4">
                            <h1 style="font-size: 1.875rem; font-weight: 600;">Projects</h1>
                            ${Auth.canCreateProject() ? `
                                <button class="btn btn-primary" onclick="ProjectsPage.openCreateModal()">
                                    Create Project
                                </button>
                            ` : ''}
                        </div>
                        
                        <div id="projectsContent">
                            <div class="spinner"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadProjects();
    },

    async loadProjects() {
        const content = document.getElementById('projectsContent');
        
        try {
            const response = await api.getMyProjects();
            this.projects = response.data || [];
            this.displayProjects();
        } catch (error) {
            content.innerHTML = `
                <div class="card">
                    <p style="color: var(--danger-color);">Failed to load projects: ${error.message}</p>
                </div>
            `;
        }
    },

    displayProjects() {
        const content = document.getElementById('projectsContent');

        if (this.projects.length === 0) {
            content.innerHTML = `
                <div class="card text-center">
                    <p class="text-muted">No projects found.</p>
                </div>
            `;
            return;
        }

        content.innerHTML = `
            <div class="card-grid">
                ${this.projects.map(project => `
                    <div class="card" style="cursor: pointer;" onclick="Router.navigateTo('/projects/${project.id}')">
                        <div class="flex items-center gap-2 mb-2">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                            </svg>
                            <h3 style="font-weight: 600; flex: 1;">${escapeHtml(project.name)}</h3>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9 18 15 12 9 6"></polyline>
                            </svg>
                        </div>
                        
                        <div class="mt-2">
                            <p class="text-sm text-muted mb-1">
                                <strong>Role:</strong> 
                                <span style="text-transform: capitalize;">${project.project_role.replace('_', ' ')}</span>
                            </p>
                            <p class="text-sm text-muted">
                                <strong>Created:</strong> ${formatDate(project.created_at)}
                            </p>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    openCreateModal() {
        const modal = Modal.create(
            'Create New Project',
            `
                <form id="createProjectForm">
                    <div class="form-group">
                        <label class="form-label">Project Name</label>
                        <input 
                            type="text" 
                            name="name" 
                            class="form-input" 
                            placeholder="Enter project name"
                            required
                        />
                    </div>
                    <div id="createProjectError" class="form-error hidden"></div>
                </form>
            `,
            [
                {
                    label: 'Cancel',
                    variant: 'secondary',
                    onClick: `Modal.close(document.querySelector('.modal-overlay'))`,
                },
                {
                    label: 'Create',
                    variant: 'primary',
                    onClick: `ProjectsPage.handleCreateProject(event)`,
                },
            ]
        );
    },

    async handleCreateProject(event) {
        const form = document.getElementById('createProjectForm');
        const formData = new FormData(form);
        const name = formData.get('name');
        const errorDiv = document.getElementById('createProjectError');

        if (!name || !name.trim()) {
            errorDiv.textContent = 'Please enter a project name.';
            errorDiv.classList.remove('hidden');
            return;
        }

        try {
            await api.createProject({ name: name.trim() });
            Toast.success('Project created successfully');
            Modal.close(document.querySelector('.modal-overlay'));
            await this.loadProjects();
        } catch (error) {
            errorDiv.textContent = error.message || 'Failed to create project';
            errorDiv.classList.remove('hidden');
        }
    },
};
