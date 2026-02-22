// Navbar Component
const Navbar = {
    render() {
        const user = Auth.getUser();
        const isDark = Theme.isDark();

        return `
            <div class="navbar">
                <div>
                    <h2 style="font-size: 1.25rem; font-weight: 600;">${document.title}</h2>
                </div>
                
                <div class="flex items-center gap-2">
                    <button 
                        class="btn btn-secondary" 
                        onclick="Theme.toggle(); window.location.reload();"
                        title="Toggle theme"
                        style="padding: 0.5rem;">
                        ${isDark ? `
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="5"></circle>
                                <line x1="12" y1="1" x2="12" y2="3"></line>
                                <line x1="12" y1="21" x2="12" y2="23"></line>
                                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                                <line x1="1" y1="12" x2="3" y2="12"></line>
                                <line x1="21" y1="12" x2="23" y2="12"></line>
                                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                            </svg>
                        ` : `
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                            </svg>
                        `}
                    </button>
                    
                    <div style="padding: 0 1rem; border-left: 1px solid var(--border-color); border-right: 1px solid var(--border-color);">
                        <div style="font-weight: 500;">${user ? user.name : 'User'}</div>
                        <div class="text-sm text-muted">${user ? user.role : ''}</div>
                    </div>
                    
                    <button class="btn btn-secondary" onclick="Auth.logout()">
                        Logout
                    </button>
                </div>
            </div>
        `;
    },
};
