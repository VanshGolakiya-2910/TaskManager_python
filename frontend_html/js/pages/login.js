// Login Page
const LoginPage = {
    async render() {
        document.title = 'Login - TaskFlow';
        const app = document.getElementById('app');
        const isDark = Theme.isDark();

        app.innerHTML = `
            <div class="auth-container">
                <div class="card auth-card">
                    <div style="position: absolute; top: 1.5rem; right: 1.5rem;">
                        <button 
                            class="btn btn-secondary" 
                            onclick="Theme.toggle(); LoginPage.render();"
                            style="padding: 0.5rem;">
                            ${isDark ? '☀️' : '🌙'}
                        </button>
                    </div>
                    
                    <div class="text-center mb-4">
                        <h1 style="font-size: 2rem; font-weight: 600; color: var(--primary-color); margin-bottom: 0.5rem;">
                            TaskFlow
                        </h1>
                        <p class="text-muted">Sign in to your account</p>
                    </div>

                    <form id="loginForm" onsubmit="LoginPage.handleSubmit(event)">
                        <div class="form-group">
                            <label class="form-label">Email</label>
                            <input 
                                type="email" 
                                name="email" 
                                class="form-input" 
                                placeholder="Enter your email"
                                value="admin@taskmanager.com"
                                required
                            />
                        </div>

                        <div class="form-group">
                            <label class="form-label">Password</label>
                            <div style="position: relative;">
                                <input 
                                    type="password" 
                                    name="password" 
                                    id="passwordInput"
                                    class="form-input" 
                                    placeholder="Enter your password"
                                    value="admin123"
                                    required
                                    style="padding-right: 2.5rem;"
                                />
                                <button 
                                    type="button"
                                    onclick="LoginPage.togglePassword()"
                                    style="position: absolute; right: 0.5rem; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; padding: 0.5rem; color: var(--text-muted);">
                                    <span id="eyeIcon">👁️</span>
                                </button>
                            </div>
                        </div>

                        <div id="loginError" class="form-error hidden"></div>

                        <button type="submit" class="btn btn-primary" style="width: 100%; margin-top: 1rem;" id="loginButton">
                            Sign In
                        </button>

                        <div class="text-center mt-2">
                            <a href="/forgot-password" onclick="event.preventDefault(); Router.navigateTo('/forgot-password')" class="text-sm" style="color: var(--primary-color);">
                                Forgot password?
                            </a>
                        </div>
                    </form>

                    <div class="mt-2 text-center">
                        <p class="text-sm text-muted">
                            Demo credentials: admin@taskmanager.com / admin123
                        </p>
                    </div>
                </div>
            </div>
        `;
    },

    togglePassword() {
        const input = document.getElementById('passwordInput');
        const icon = document.getElementById('eyeIcon');
        
        if (input.type === 'password') {
            input.type = 'text';
            icon.textContent = '🙈';
        } else {
            input.type = 'password';
            icon.textContent = '👁️';
        }
    },

    async handleSubmit(event) {
        event.preventDefault();
        
        console.log('Login form submitted');
        
        const form = event.target;
        const formData = new FormData(form);
        const credentials = {
            email: formData.get('email'),
            password: formData.get('password'),
        };

        console.log('Credentials:', { email: credentials.email, password: '***' });

        const button = document.getElementById('loginButton');
        const errorDiv = document.getElementById('loginError');
        
        errorDiv.classList.add('hidden');
        button.disabled = true;
        button.textContent = 'Signing in...';

        try {
            console.log('Calling Auth.login...');
            const user = await Auth.login(credentials);
            console.log('Login successful, user:', user);
            console.log('Navigating to dashboard...');
            await Router.navigate('/dashboard', true);
            console.log('Navigation complete');
        } catch (error) {
            console.error('Login error:', error);
            errorDiv.textContent = error.message || 'Invalid credentials. Please try again.';
            errorDiv.classList.remove('hidden');
        } finally {
            button.disabled = false;
            button.textContent = 'Sign In';
        }
    },
};
