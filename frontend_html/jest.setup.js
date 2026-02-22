// Jest setup file
require('jest-localstorage-mock');

// Mock fetch API
global.fetch = jest.fn();

// Mock window.history
window.history.pushState = jest.fn();
window.history.replaceState = jest.fn();

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  document.body.innerHTML = '';
});
