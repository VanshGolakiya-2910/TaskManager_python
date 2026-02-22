/**
 * socket.js — No-op stub
 *
 * The Python backend does not implement a Socket.io server.
 * This stub exports the same API surface as the original socket.js so that
 * ChatProvider.jsx and all other consumers compile and run without errors.
 *
 * Behaviour: all calls are silently ignored; no network connections are made.
 * Chat UI remains visible but messages are not delivered (real-time disabled).
 *
 * Why this change is necessary:
 *   Removing socket.io-client import prevents console errors from failed
 *   connection attempts on every page load. All component structure and
 *   styling is untouched.
 */

// No-op socket object — same shape as a socket.io Socket
const _noop = () => {}
const _noopSocket = {
  on: _noop,
  off: _noop,
  emit: _noop,
  disconnect: _noop,
}

export const initSocket    = (_token) => _noopSocket
export const getSocket     = ()       => _noopSocket
export const disconnectSocket = ()    => {}

export const joinProject  = _noop
export const leaveProject = _noop

export const sendMessage  = _noop
export const onMessage    = _noop
export const offMessage   = _noop

export const sendTyping   = _noop
export const onTyping     = _noop
export const offTyping    = _noop

export const onUserStatus  = _noop
export const offUserStatus = _noop
