// Project Details Page
const ProjectDetailsPage = {
    project: null,
    tasks: [],
    members: [],

    async render(params) {
        document.title = 'Project Details - TaskFlow';
        const projectId = params.projectId;
        const app = document.getElementById('app');

        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <div id="projectDetailsContent">
                            <div class="spinner"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadProject(projectId);
    },

    async loadProject(projectId) {
        const content = document.getElementById('projectDetailsContent');
        
        try {
            const [projectResponse, tasksResponse, membersResponse] = await Promise.all([
                api.getProjectById(projectId),
                api.getProjectTasks(projectId),
                api.getProjectMembers(projectId),
            ]);

            this.project = projectResponse.data;
            this.tasks = tasksResponse.data || [];
            this.members = membersResponse.data || [];
            
            document.title = `${this.project.name} - TaskFlow`;
            this.displayContent();
        } catch (error) {
            content.innerHTML = `
                <div class="card">
                    <p style="color: var(--danger-color);">Project not found</p>
                    <button class="btn btn-secondary mt-2" onclick="Router.navigateTo('/projects')">
                        Back to projects
                    </button>
                </div>
            `;
        }
    },

    displayContent() {
        const content = document.getElementById('projectDetailsContent');
        const user = Auth.getUser();
        const isOwner = this.project.created_by === user.id;

        const tasksByStatus = {
            'to-do': this.tasks.filter(t => t.status === 'to-do'),
            'in-progress': this.tasks.filter(t => t.status === 'in-progress'),
            'review': this.tasks.filter(t => t.status === 'review'),
            'done': this.tasks.filter(t => t.status === 'done'),
        };

        content.innerHTML = `
            <div class="mb-4">
                <button class="btn btn-secondary mb-2" onclick="Router.navigateTo('/projects')">
                    ← Back to Projects
                </button>
                
                <div class="flex items-center justify-between mb-2">
                    <h1 style="font-size: 1.875rem; font-weight: 600;">${escapeHtml(this.project.name)}</h1>
                    <div class="flex gap-1">
                        <button class="btn btn-primary" onclick="Router.navigateTo('/projects/${this.project.id}/tasks')">
                            View Tasks Board
                        </button>
                        ${isOwner ? `
                            <button class="btn btn-secondary" onclick="Router.navigateTo('/projects/${this.project.id}/members')">
                                Manage Members
                            </button>
                        ` : ''}
                    </div>
                </div>
                
                <div class="card mb-4">
                    <div class="flex items-center justify-between">
                        <div>
                            <p class="text-sm text-muted mb-1">
                                <strong>Owner:</strong> ${escapeHtml(this.project.owner_name)} (${escapeHtml(this.project.owner_email)})
                            </p>
                            <p class="text-sm text-muted">
                                <strong>Created:</strong> ${formatDate(this.project.created_at)}
                            </p>
                        </div>
                        <div>
                            <p class="text-sm text-muted">
                                <strong>Team Members:</strong> ${this.members.length}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="mb-4">
                <h2 style="font-size: 1.25rem; font-weight: 600; margin-bottom: 1rem;">Task Overview</h2>
                <div class="card-grid">
                    <div class="card">
                        <h3 class="text-muted text-sm">To Do</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem; color: var(--secondary-color);">
                            ${tasksByStatus['to-do'].length}
                        </p>
                    </div>
                    <div class="card">
                        <h3 class="text-muted text-sm">In Progress</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem; color: var(--primary-color);">
                            ${tasksByStatus['in-progress'].length}
                        </p>
                    </div>
                    <div class="card">
                        <h3 class="text-muted text-sm">Review</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem; color: var(--warning-color);">
                            ${tasksByStatus['review'].length}
                        </p>
                    </div>
                    <div class="card">
                        <h3 class="text-muted text-sm">Done</h3>
                        <p style="font-size: 2rem; font-weight: 600; margin-top: 0.5rem; color: var(--success-color);">
                            ${tasksByStatus['done'].length}
                        </p>
                    </div>
                </div>
            </div>

            <div class="mb-4">
                <h2 style="font-size: 1.25rem; font-weight: 600; margin-bottom: 1rem;">Recent Tasks</h2>
                ${this.tasks.length === 0 ? `
                    <div class="card text-center">
                        <p class="text-muted">No tasks yet</p>
                        <button class="btn btn-primary mt-2" onclick="Router.navigateTo('/projects/${this.project.id}/tasks')">
                            Create First Task
                        </button>
                    </div>
                ` : `
                    <div style="display: flex; flex-direction: column; gap: 1rem;">
                        ${this.tasks.slice(0, 10).map(task => `
                            <div class="card" style="cursor: pointer;" onclick="Router.navigateTo('/projects/${this.project.id}/tasks/${task.id}')">
                                <div class="flex items-center justify-between">
                                    <div style="flex: 1;">
                                        <h3 style="font-weight: 600; margin-bottom: 0.5rem;">${escapeHtml(task.title)}</h3>
                                        <div class="flex gap-2">
                                            <span class="text-sm" style="padding: 0.25rem 0.5rem; background-color: var(--bg-tertiary); border-radius: 0.25rem; text-transform: capitalize;">
                                                ${task.status.replace('-', ' ')}
                                            </span>
                                            <span class="text-sm" style="padding: 0.25rem 0.5rem; background-color: var(--bg-tertiary); border-radius: 0.25rem; text-transform: capitalize;">
                                                ${task.priority}
                                            </span>
                                            ${task.assigned_to_name ? `
                                                <span class="text-sm text-muted">
                                                    Assigned to: ${escapeHtml(task.assigned_to_name)}
                                                </span>
                                            ` : ''}
                                        </div>
                                    </div>
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <polyline points="9 18 15 12 9 6"></polyline>
                                    </svg>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}
            </div>

            <div>
                <h2 style="font-size: 1.25rem; font-weight: 600; margin-bottom: 1rem;">Team Members</h2>
                <div class="card">
                    ${this.members.map(member => `
                        <div class="flex items-center justify-between" style="padding: 0.75rem 0; border-bottom: 1px solid var(--border-color);">
                            <div>
                                <p style="font-weight: 500;">${escapeHtml(member.name)}</p>
                                <p class="text-sm text-muted">${escapeHtml(member.email)}</p>
                            </div>
                            <div>
                                <span class="text-sm" style="padding: 0.25rem 0.5rem; background-color: var(--bg-tertiary); border-radius: 0.25rem; text-transform: capitalize;">
                                    ${member.project_role.replace('_', ' ')}
                                </span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    },
};
