// Main Application Entry Point
(async function initApp() {
    console.log('TaskFlow initializing...');

    // Initialize theme
    Theme.init();

    // Initialize auth
    await Auth.init();

    // Register routes
    // Root route - handle based on auth status
    Router.register('/', async () => {
        if (Auth.isAuthenticated()) {
            await Router.navigate('/dashboard', true);
        } else {
            await Router.navigate('/login', true);
        }
    }, false);
    
    Router.register('/login', () => LoginPage.render(), false);
    Router.register('/dashboard', () => DashboardPage.render(), true);
    Router.register('/projects', () => ProjectsPage.render(), true);
    Router.register('/projects/:projectId', (params) => ProjectDetailsPage.render(params), true);
    Router.register('/projects/:projectId/tasks', (params) => TasksPage.render(params), true);
    Router.register('/projects/:projectId/tasks/:taskId', (params) => {
        // Task details page (simplified for now)
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <button class="btn btn-secondary mb-2" onclick="Router.navigateTo('/projects/${params.projectId}/tasks')">
                            ← Back to Tasks
                        </button>
                        <h1>Task Details</h1>
                        <p class="text-muted">Task ID: ${params.taskId}</p>
                        <div class="card mt-2">
                            <p>Task details view is under development.</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }, true);

    // Add placeholder pages for unregistered routes to prevent 404
    Router.register('/users', () => {
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <h1>Manage Users</h1>
                        <div class="card">
                            <p class="text-muted">User management page is under development.</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }, true);

    Router.register('/settings', () => {
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="app-layout">
                ${Sidebar.render()}
                <div class="main-content">
                    ${Navbar.render()}
                    <div class="content">
                        <h1>Settings</h1>
                        <div class="card">
                            <p class="text-muted">Settings page is under development.</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }, true);

    Router.register('/forgot-password', () => {
        const app = document.getElementById('app');
        app.innerHTML = `
            <div class="auth-container">
                <div class="card auth-card">
                    <div class="text-center mb-4">
                        <h1 style="font-size: 2rem; font-weight: 600; color: var(--primary-color); margin-bottom: 0.5rem;">
                            TaskFlow
                        </h1>
                        <p class="text-muted">Reset your password</p>
                    </div>
                    <div class="card">
                        <p class="text-muted">Password reset functionality is under development.</p>
                        <button class="btn btn-primary mt-2" onclick="Router.navigateTo('/login')">
                            Back to Login
                        </button>
                    </div>
                </div>
            </div>
        `;
    }, false);

    // Initialize router
    Router.init();

    console.log('TaskFlow initialized');
})();
