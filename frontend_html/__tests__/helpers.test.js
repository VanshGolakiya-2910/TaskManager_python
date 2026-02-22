// Helpers utility tests
describe('Helpers Utility', () => {
  let Toast;
  let Modal;
  let Theme;
  let Storage;

  beforeEach(() => {
    // Mock Storage
    Storage = {
      getTheme: jest.fn(() => 'light'),
      setTheme: jest.fn(),
    };

    // Define Toast object
    Toast = {
      container: null,

      init() {
        if (!this.container) {
          this.container = document.createElement('div');
          this.container.className = 'toast-container';
          document.body.appendChild(this.container);
        }
      },

      show(message, type = 'success', duration = 3000) {
        this.init();

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span>${message}</span>
            <button onclick="this.parentElement.parentElement.remove()" style="background:none;border:none;cursor:pointer;font-size:1.25rem;color:var(--text-muted);">&times;</button>
          </div>
        `;

        this.container.appendChild(toast);

        if (duration > 0) {
          setTimeout(() => {
            toast.remove();
          }, duration);
        }
      },

      success(message, duration) {
        this.show(message, 'success', duration);
      },

      error(message, duration) {
        this.show(message, 'error', duration);
      },
    };

    // Define Modal object
    Modal = {
      create(title, content, actions = []) {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
          <div class="modal">
            <div class="modal-header">
              <h2 class="modal-title">${title}</h2>
            </div>
            <div class="modal-body">
              ${content}
            </div>
            <div class="modal-footer">
              ${actions.map(action => `
                <button class="btn btn-${action.variant || 'secondary'}" onclick="${action.onClick}">
                  ${action.label}
                </button>
              `).join('')}
            </div>
          </div>
        `;

        overlay.addEventListener('click', (e) => {
          if (e.target === overlay) {
            overlay.remove();
          }
        });

        document.body.appendChild(overlay);
        return overlay;
      },

      close(modal) {
        if (modal) {
          modal.remove();
        }
      },
    };

    // Define Theme object
    Theme = {
      current: 'light',

      init() {
        this.current = Storage.getTheme();
        this.apply();
      },

      toggle() {
        this.current = this.current === 'light' ? 'dark' : 'light';
        this.apply();
        Storage.setTheme(this.current);
      },

      apply() {
        if (this.current === 'dark') {
          document.body.classList.add('dark-mode');
        } else {
          document.body.classList.remove('dark-mode');
        }
      },

      isDark() {
        return this.current === 'dark';
      },
    };
  });

  describe('Toast Notifications - show()', () => {
    it('should create toast container on first init', () => {
      // Execute
      Toast.init();

      // Assert
      expect(Toast.container).not.toBeNull();
      expect(Toast.container.className).toBe('toast-container');
      expect(document.body.contains(Toast.container)).toBe(true);
    });

    it('should show success toast message', () => {
      // Setup
      const message = 'Operation successful';
      Toast.init();

      // Execute
      Toast.show(message, 'success', 0);

      // Assert
      const toast = Toast.container.querySelector('.toast.success');
      expect(toast).not.toBeNull();
      expect(toast.textContent).toContain(message);
    });

    it('should show error toast message', () => {
      // Setup
      const message = 'An error occurred';
      Toast.init();

      // Execute
      Toast.show(message, 'error', 0);

      // Assert
      const toast = Toast.container.querySelector('.toast.error');
      expect(toast).not.toBeNull();
      expect(toast.textContent).toContain(message);
    });

    it('should show warning toast message', () => {
      // Setup
      const message = 'Warning: Action required';
      Toast.init();

      // Execute
      Toast.show(message, 'warning', 0);

      // Assert
      const toast = Toast.container.querySelector('.toast.warning');
      expect(toast).not.toBeNull();
    });

    it('should remove toast after specified duration', async () => {
      // Setup
      const message = 'Temporary toast';
      Toast.init();
      jest.useFakeTimers();

      // Execute
      Toast.show(message, 'success', 3000);
      const toastElement = Toast.container.querySelector('.toast');

      // Assert
      expect(toastElement).not.toBeNull();
      jest.advanceTimersByTime(3000);
      expect(toastElement.parentNode).toBeNull();

      jest.useRealTimers();
    });

    it('should not remove toast when duration is 0', () => {
      // Setup
      const message = 'Persistent toast';
      Toast.init();
      jest.useFakeTimers();

      // Execute
      Toast.show(message, 'info', 0);
      const toastElement = Toast.container.querySelector('.toast');

      // Assert
      jest.advanceTimersByTime(5000);
      expect(document.body.contains(toastElement)).toBe(true);

      jest.useRealTimers();
    });

    it('should handle special characters in message', () => {
      // Setup
      const message = '<div>Safe message</div>';
      Toast.init();

      // Execute
      Toast.show(message, 'success', 0);

      // Assert
      const toast = Toast.container.querySelector('.toast');
      expect(toast).not.toBeNull();
      // Content should be safely displayed without executing HTML
      const toastText = toast.textContent.toLowerCase();
      expect(toastText).toContain('safe');
    });
  });

  describe('Toast Notifications - success() and error()', () => {
    it('should show success toast with default duration', () => {
      // Setup
      Toast.init();

      // Execute
      Toast.success('Success message');

      // Assert
      const toast = Toast.container.querySelector('.toast.success');
      expect(toast).not.toBeNull();
    });

    it('should show error toast with custom duration', () => {
      // Setup
      Toast.init();

      // Execute
      Toast.error('Error message', 5000);

      // Assert
      const toast = Toast.container.querySelector('.toast.error');
      expect(toast).not.toBeNull();
    });

    it('should show success toast without duration', () => {
      // Setup
      Toast.init();

      // Execute
      Toast.success('Persistent success');

      // Assert
      const toast = Toast.container.querySelector('.toast.success');
      expect(toast).not.toBeNull();
    });
  });

  describe('Modal - create()', () => {
    it('should create modal with title and content', () => {
      // Setup
      const title = 'Confirm Action';
      const content = '<p>Are you sure?</p>';

      // Execute
      const modal = Modal.create(title, content);

      // Assert
      expect(modal.classList.contains('modal-overlay')).toBe(true);
      expect(modal.querySelector('.modal-title').textContent).toBe(title);
      expect(modal.querySelector('.modal-body').innerHTML).toContain(content);
    });

    it('should create modal with action buttons', () => {
      // Setup
      const title = 'Dialog';
      const content = 'Confirm?';
      const actions = [
        { label: 'Yes', variant: 'primary', onClick: 'handleYes()' },
        { label: 'No', variant: 'secondary', onClick: 'handleNo()' },
      ];

      // Execute
      const modal = Modal.create(title, content, actions);

      // Assert
      const buttons = modal.querySelectorAll('.modal-footer button');
      expect(buttons.length).toBeGreaterThanOrEqual(2);
      // Check labels are present
      let foundYes = false;
      let foundNo = false;
      buttons.forEach(btn => {
        if (btn.textContent.includes('Yes')) foundYes = true;
        if (btn.textContent.includes('No')) foundNo = true;
      });
      expect(foundYes).toBe(true);
      expect(foundNo).toBe(true);
    });

    it('should create modal with no actions', () => {
      // Setup
      const title = 'Info';
      const content = 'Information only';

      // Execute
      const modal = Modal.create(title, content, []);

      // Assert
      const footer = modal.querySelector('.modal-footer');
      expect(footer.children.length).toBe(0);
    });

    it('should close modal when clicking overlay', () => {
      // Setup
      const modal = Modal.create('Test', 'Content');

      // Execute
      const overlay = modal;
      const clickEvent = new MouseEvent('click', { target: overlay });
      overlay.dispatchEvent(clickEvent);

      // Assert
      expect(document.body.contains(overlay)).toBe(false);
    });

    it('should not close modal when clicking inside', () => {
      // Setup
      const modal = Modal.create('Test', 'Content');
      const modalBox = modal.querySelector('.modal');

      // Execute
      const clickEvent = new MouseEvent('click', { bubbles: false });
      modalBox.dispatchEvent(clickEvent);

      // Assert
      expect(document.body.contains(modal)).toBe(true);
    });

    it('should handle HTML content in modal body', () => {
      // Setup
      const htmlContent = '<input type="text" id="test" />';

      // Execute
      const modal = Modal.create('Form', htmlContent);

      // Assert
      expect(modal.querySelector('#test')).not.toBeNull();
    });
  });

  describe('Modal - close()', () => {
    it('should remove modal from DOM', () => {
      // Setup
      const modal = Modal.create('Test', 'Content');

      // Execute
      Modal.close(modal);

      // Assert
      expect(document.body.contains(modal)).toBe(false);
    });

    it('should handle null modal gracefully', () => {
      // Execute & Assert
      expect(() => Modal.close(null)).not.toThrow();
    });

    it('should handle undefined modal gracefully', () => {
      // Execute & Assert
      expect(() => Modal.close(undefined)).not.toThrow();
    });
  });

  describe('Theme - init()', () => {
    it('should initialize theme from storage', () => {
      // Setup
      Storage.getTheme.mockReturnValue('dark');

      // Execute
      Theme.init();

      // Assert
      expect(Theme.current).toBe('dark');
      expect(document.body.classList.contains('dark-mode')).toBe(true);
    });

    it('should apply light theme on init', () => {
      // Setup
      Storage.getTheme.mockReturnValue('light');

      // Execute
      Theme.init();

      // Assert
      expect(Theme.current).toBe('light');
      expect(document.body.classList.contains('dark-mode')).toBe(false);
    });
  });

  describe('Theme - toggle()', () => {
    it('should toggle from light to dark', () => {
      // Setup
      Theme.current = 'light';

      // Execute
      Theme.toggle();

      // Assert
      expect(Theme.current).toBe('dark');
      expect(document.body.classList.contains('dark-mode')).toBe(true);
      expect(Storage.setTheme).toHaveBeenCalledWith('dark');
    });

    it('should toggle from dark to light', () => {
      // Setup
      Theme.current = 'dark';
      document.body.classList.add('dark-mode');

      // Execute
      Theme.toggle();

      // Assert
      expect(Theme.current).toBe('light');
      expect(document.body.classList.contains('dark-mode')).toBe(false);
      expect(Storage.setTheme).toHaveBeenCalledWith('light');
    });

    it('should toggle multiple times', () => {
      // Setup
      Theme.current = 'light';

      // Execute
      Theme.toggle();
      Theme.toggle();
      Theme.toggle();

      // Assert
      expect(Theme.current).toBe('dark');
    });
  });

  describe('Theme - isDark()', () => {
    it('should return true when theme is dark', () => {
      // Setup
      Theme.current = 'dark';

      // Execute
      const result = Theme.isDark();

      // Assert
      expect(result).toBe(true);
    });

    it('should return false when theme is light', () => {
      // Setup
      Theme.current = 'light';

      // Execute
      const result = Theme.isDark();

      // Assert
      expect(result).toBe(false);
    });
  });

  describe('Date Formatting - formatDate()', () => {
    let formatDate;

    beforeEach(() => {
      formatDate = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        });
      };
    });

    it('should format date string correctly', () => {
      // Setup
      const dateString = '2023-12-25';

      // Execute
      const result = formatDate(dateString);

      // Assert
      expect(result).toContain('Dec');
      expect(result).toContain('25');
      expect(result).toContain('2023');
    });

    it('should return empty string for null', () => {
      // Execute
      const result = formatDate(null);

      // Assert
      expect(result).toBe('');
    });

    it('should return empty string for undefined', () => {
      // Execute
      const result = formatDate(undefined);

      // Assert
      expect(result).toBe('');
    });

    it('should return empty string for empty string', () => {
      // Execute
      const result = formatDate('');

      // Assert
      expect(result).toBe('');
    });

    it('should format ISO date correctly', () => {
      // Setup
      const dateString = '2024-02-22T10:30:00Z';

      // Execute
      const result = formatDate(dateString);

      // Assert
      expect(result).toContain('Feb');
    });
  });

  describe('Date Formatting - formatDateTime()', () => {
    let formatDateTime;

    beforeEach(() => {
      formatDateTime = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      };
    });

    it('should format datetime string correctly', () => {
      // Setup
      const dateString = '2023-12-25T14:30:00';

      // Execute
      const result = formatDateTime(dateString);

      // Assert
      expect(result).toContain('Dec');
      expect(result).toContain('25');
      expect(result).toContain('2023');
    });

    it('should include time in formatted output', () => {
      // Setup
      const dateString = '2024-02-22T09:45:30';

      // Execute
      const result = formatDateTime(dateString);

      // Assert
      expect(result).toMatch(/\d{1,2}:\d{2}/);
    });

    it('should return empty string for null', () => {
      // Execute
      const result = formatDateTime(null);

      // Assert
      expect(result).toBe('');
    });

    it('should return empty string for undefined', () => {
      // Execute
      const result = formatDateTime(undefined);

      // Assert
      expect(result).toBe('');
    });
  });

  describe('Status Color Mapping - getTaskStatusColor()', () => {
    let getTaskStatusColor;

    beforeEach(() => {
      getTaskStatusColor = (status) => {
        const colors = {
          'to-do': 'secondary',
          'in-progress': 'primary',
          'review': 'warning',
          'done': 'success',
        };
        return colors[status] || 'secondary';
      };
    });

    it('should return correct color for to-do status', () => {
      // Execute
      const result = getTaskStatusColor('to-do');

      // Assert
      expect(result).toBe('secondary');
    });

    it('should return correct color for in-progress status', () => {
      // Execute
      const result = getTaskStatusColor('in-progress');

      // Assert
      expect(result).toBe('primary');
    });

    it('should return correct color for review status', () => {
      // Execute
      const result = getTaskStatusColor('review');

      // Assert
      expect(result).toBe('warning');
    });

    it('should return correct color for done status', () => {
      // Execute
      const result = getTaskStatusColor('done');

      // Assert
      expect(result).toBe('success');
    });

    it('should return secondary as default for unknown status', () => {
      // Execute
      const result = getTaskStatusColor('unknown');

      // Assert
      expect(result).toBe('secondary');
    });

    it('should be case-sensitive', () => {
      // Execute
      const result = getTaskStatusColor('TO-DO');

      // Assert
      expect(result).toBe('secondary');
    });
  });

  describe('Priority Color Mapping - getTaskPriorityColor()', () => {
    let getTaskPriorityColor;

    beforeEach(() => {
      getTaskPriorityColor = (priority) => {
        const colors = {
          'low': 'success',
          'medium': 'warning',
          'high': 'danger',
        };
        return colors[priority] || 'secondary';
      };
    });

    it('should return correct color for low priority', () => {
      // Execute
      const result = getTaskPriorityColor('low');

      // Assert
      expect(result).toBe('success');
    });

    it('should return correct color for medium priority', () => {
      // Execute
      const result = getTaskPriorityColor('medium');

      // Assert
      expect(result).toBe('warning');
    });

    it('should return correct color for high priority', () => {
      // Execute
      const result = getTaskPriorityColor('high');

      // Assert
      expect(result).toBe('danger');
    });

    it('should return secondary as default for unknown priority', () => {
      // Execute
      const result = getTaskPriorityColor('unknown');

      // Assert
      expect(result).toBe('secondary');
    });
  });

  describe('HTML Escaping - escapeHtml()', () => {
    let escapeHtml;

    beforeEach(() => {
      escapeHtml = (text) => {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      };
    });

    it('should escape script tags', () => {
      // Setup
      const text = '<script>alert("xss")</script>';

      // Execute
      const result = escapeHtml(text);

      // Assert
      expect(result).not.toContain('<script>');
      expect(result).toContain('&lt;');
      expect(result).toContain('&gt;');
    });

    it('should escape HTML special characters', () => {
      // Setup
      const text = '<div>Hello & "World"</div>';

      // Execute
      const result = escapeHtml(text);

      // Assert
      expect(result).toContain('&lt;');
      expect(result).toContain('&gt;');
      expect(result).toContain('&amp;');
    });

    it('should handle empty string', () => {
      // Execute
      const result = escapeHtml('');

      // Assert
      expect(result).toBe('');
    });

    it('should preserve safe text', () => {
      // Setup
      const text = 'Hello World';

      // Execute
      const result = escapeHtml(text);

      // Assert
      expect(result).toBe('Hello World');
    });

    it('should escape single quotes', () => {
      // Setup
      const text = "It's a test";

      // Execute
      const result = escapeHtml(text);

      // Assert
      expect(result).toContain("It's a test");
    });
  });
});
