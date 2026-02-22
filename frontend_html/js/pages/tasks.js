// Tasks Board Page
const TasksPage = {
    project: null,
    tasks: [],
    members: [],

    async render(params) {
        const projectId = params.projectId;
        const app = document.getElementById('app');

        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <div id="tasksContent">
                            <div class="spinner"></div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        await this.loadTasks(projectId);
    },

    async loadTasks(projectId) {
        const content = document.getElementById('tasksContent');
        
        try {
            const [projectResponse, tasksResponse, membersResponse] = await Promise.all([
                api.getProjectById(projectId),
                api.getProjectTasks(projectId),
                api.getProjectMembers(projectId),
            ]);

            this.project = projectResponse.data;
            this.tasks = tasksResponse.data || [];
            this.members = membersResponse.data || [];
            
            document.title = `Tasks - ${this.project.name} - TaskFlow`;
            this.displayContent();
        } catch (error) {
            content.innerHTML = `
                <div class="card">
                    <p style="color: var(--danger-color);">Failed to load tasks: ${error.message}</p>
                    <button class="btn btn-secondary mt-2" onclick="Router.navigateTo('/projects')">
                        Back to projects
                    </button>
                </div>
            `;
        }
    },

    displayContent() {
        const content = document.getElementById('tasksContent');

        const tasksByStatus = {
            'to-do': this.tasks.filter(t => t.status === 'to-do'),
            'in-progress': this.tasks.filter(t => t.status === 'in-progress'),
            'review': this.tasks.filter(t => t.status === 'review'),
            'done': this.tasks.filter(t => t.status === 'done'),
        };

        content.innerHTML = `
            <div class="mb-4">
                <button class="btn btn-secondary mb-2" onclick="Router.navigateTo('/projects/${this.project.id}')">
                    ← Back to Project
                </button>
                
                <div class="flex items-center justify-between">
                    <h1 style="font-size: 1.875rem; font-weight: 600;">${escapeHtml(this.project.name)} - Tasks</h1>
                    <button class="btn btn-primary" onclick="TasksPage.openCreateTaskModal()">
                        Create Task
                    </button>
                </div>
            </div>

            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem;">
                ${['to-do', 'in-progress', 'review', 'done'].map(status => `
                    <div>
                        <h3 style="font-weight: 600; margin-bottom: 1rem; text-transform: capitalize;">
                            ${status.replace('-', ' ')} (${tasksByStatus[status].length})
                        </h3>
                        <div style="display: flex; flex-direction: column; gap: 1rem;">
                            ${tasksByStatus[status].map(task => `
                                <div class="card" style="cursor: pointer;" onclick="Router.navigateTo('/projects/${this.project.id}/tasks/${task.id}')">
                                    <h4 style="font-weight: 600; margin-bottom: 0.5rem;">${escapeHtml(task.title)}</h4>
                                    ${task.description ? `
                                        <p class="text-sm text-muted mb-2" style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                                            ${escapeHtml(task.description)}
                                        </p>
                                    ` : ''}
                                    <div class="flex gap-1 mb-2">
                                        <span class="text-sm" style="padding: 0.25rem 0.5rem; background-color: var(--bg-tertiary); border-radius: 0.25rem;">
                                            ${task.priority}
                                        </span>
                                    </div>
                                    ${task.assigned_to_name ? `
                                        <p class="text-sm text-muted">
                                            → ${escapeHtml(task.assigned_to_name)}
                                        </p>
                                    ` : ''}
                                    ${task.due_date ? `
                                        <p class="text-sm text-muted mt-1">
                                            Due: ${formatDate(task.due_date)}
                                        </p>
                                    ` : ''}
                                </div>
                            `).join('')}
                            ${tasksByStatus[status].length === 0 ? `
                                <div class="card text-center" style="background-color: var(--bg-secondary);">
                                    <p class="text-sm text-muted">No tasks</p>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    openCreateTaskModal() {
        const modal = Modal.create(
            'Create New Task',
            `
                <form id="createTaskForm">
                    <div class="form-group">
                        <label class="form-label">Title</label>
                        <input 
                            type="text" 
                            name="title" 
                            class="form-input" 
                            placeholder="Enter task title"
                            required
                        />
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Description</label>
                        <textarea 
                            name="description" 
                            class="form-input" 
                            placeholder="Enter task description"
                            rows="3"
                        ></textarea>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Priority</label>
                        <select name="priority" class="form-input">
                            <option value="low">Low</option>
                            <option value="medium" selected>Medium</option>
                            <option value="high">High</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Assign To</label>
                        <select name="assignedTo" class="form-input">
                            <option value="">-- Unassigned --</option>
                            ${this.members.map(member => `
                                <option value="${member.id}">${escapeHtml(member.name)}</option>
                            `).join('')}
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label class="form-label">Due Date</label>
                        <input 
                            type="date" 
                            name="dueDate" 
                            class="form-input"
                        />
                    </div>
                    
                    <div id="createTaskError" class="form-error hidden"></div>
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
                    onClick: `TasksPage.handleCreateTask(event)`,
                },
            ]
        );
    },

    async handleCreateTask(event) {
        const form = document.getElementById('createTaskForm');
        const formData = new FormData(form);
        const errorDiv = document.getElementById('createTaskError');

        const taskData = {
            title: formData.get('title'),
            description: formData.get('description'),
            priority: formData.get('priority'),
            assignedTo: formData.get('assignedTo') || null,
            dueDate: formData.get('dueDate') || null,
        };

        if (!taskData.title || !taskData.title.trim()) {
            errorDiv.textContent = 'Please enter a task title.';
            errorDiv.classList.remove('hidden');
            return;
        }

        try {
            await api.createTask(this.project.id, taskData);
            Toast.success('Task created successfully');
            Modal.close(document.querySelector('.modal-overlay'));
            await this.loadTasks(this.project.id);
        } catch (error) {
            errorDiv.textContent = error.message || 'Failed to create task';
            errorDiv.classList.remove('hidden');
        }
    },
};
