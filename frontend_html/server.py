#!/usr/bin/env python3
"""
Simple HTTP server for SPA (Single Page Application) with client-side routing.
Serves index.html for all HTML routes to support client-side routing.
"""

import http.server
import socketserver
import os
from pathlib import Path

PORT = 8000

class SPAHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    """HTTP request handler with SPA support."""
    
    def end_headers(self):
        # Add CORS headers
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()
    
    def do_GET(self):
        # Get the path
        path = self.path.split('?')[0]  # Remove query string
        
        # If requesting a file with extension, serve it normally
        if '.' in os.path.basename(path):
            return super().do_GET()
        
        # For routes without extension, serve index.html (SPA routing)
        if path != '/' and not os.path.exists('.' + path):
            self.path = '/index.html'
        
        return super().do_GET()
    
    def log_message(self, format, *args):
        """Override to provide cleaner logging."""
        print(f"[{self.log_date_time_string()}] {format % args}")


def run_server():
    """Start the SPA HTTP server."""
    os.chdir(Path(__file__).parent)
    
    with socketserver.TCPServer(("", PORT), SPAHTTPRequestHandler) as httpd:
        print("═" * 60)
        print(" TaskFlow HTML Frontend Server")
        print("═" * 60)
        print(f"\n  🌐 Server running at: http://localhost:{PORT}")
        print(f"  📁 Serving directory: {os.getcwd()}")
        print(f"\n  👤 Login credentials:")
        print(f"     Email:    admin@taskmanager.com")
        print(f"     Password: admin123")
        print(f"\n  ⚠️  Make sure backend is running on http://localhost:3000")
        print("\n" + "═" * 60)
        print(" Press Ctrl+C to stop the server")
        print("═" * 60 + "\n")
        
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n\n✓ Server stopped")


if __name__ == '__main__':
    run_server()
