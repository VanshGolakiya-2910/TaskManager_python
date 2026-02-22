// Sidebar Component
const Sidebar = {
    render() {
        const user = Auth.getUser();
        const currentPath = window.location.pathname;

        return `
            <div class="sidebar">
                <div class="mb-4">
                    <h1 style="font-size: 1.5rem; font-weight: 600; color: var(--primary-color);">TaskFlow</h1>
                </div>
                
                <nav>
                    <ul class="nav-menu">
                        <li class="nav-item">
                            <a href="/dashboard" class="nav-link ${currentPath === '/dashboard' ? 'active' : ''}" onclick="event.preventDefault(); Router.navigateTo('/dashboard')">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="3" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="3" width="7" height="7"></rect>
                                    <rect x="14" y="14" width="7" height="7"></rect>
                                    <rect x="3" y="14" width="7" height="7"></rect>
                                </svg>
                                Dashboard
                            </a>
                        </li>
                        
                        <li class="nav-item">
                            <a href="/projects" class="nav-link ${currentPath.startsWith('/projects') ? 'active' : ''}" onclick="event.preventDefault(); Router.navigateTo('/projects')">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                </svg>
                                Projects
                            </a>
                        </li>
                        
                        ${user && (user.role === 'manager' || user.role === 'project_manager') ? `
                        <li class="nav-item">
                            <a href="/users" class="nav-link ${currentPath === '/users' ? 'active' : ''}" onclick="event.preventDefault(); Router.navigateTo('/users')">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                                    <circle cx="9" cy="7" r="4"></circle>
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                                </svg>
                                Manage Users
                            </a>
                        </li>
                        ` : ''}
                        
                        <li class="nav-item">
                            <a href="/settings" class="nav-link ${currentPath === '/settings' ? 'active' : ''}" onclick="event.preventDefault(); Router.navigateTo('/settings')">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="3"></circle>
                                    <path d="M12 1v6m0 6v6m-9-9h6m6 0h6M4.93 4.93l4.24 4.24m6.16 0l4.24-4.24M4.93 19.07l4.24-4.24m6.16-6.16l4.24 4.24"></path>
                                </svg>
                                Settings
                            </a>
                        </li>
                    </ul>
                </nav>
            </div>
        `;
    },
};
