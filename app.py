#!/usr/bin/env python3
"""Local web launcher for the 3GPP ETSI IPR Submission Explorer.

The application uses only the Python standard library. It serves the static UI on
localhost and opens the user's default browser. All CSV parsing and filtering are
performed locally in the browser; files are not uploaded anywhere.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import threading
import webbrowser
from pathlib import Path
from typing import Type

PROJECT_ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8000


class ExplorerRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Serve the project UI with a few defensive HTTP headers."""

    def __init__(self, *args, directory: str | None = None, **kwargs) -> None:
        super().__init__(*args, directory=directory or str(PROJECT_ROOT), **kwargs)

    def do_GET(self) -> None:  # noqa: N802 - inherited HTTP method name
        if self.path in {"", "/"}:
            self.path = "/web/index.html"
        super().do_GET()

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format_string: str, *args: object) -> None:
        print(f"[server] {format_string % args}")


def build_server(port: int = DEFAULT_PORT) -> http.server.ThreadingHTTPServer:
    """Create a localhost-only server, falling back to an available port if needed."""

    handler: Type[ExplorerRequestHandler] = functools.partial(
        ExplorerRequestHandler,
        directory=str(PROJECT_ROOT),
    )  # type: ignore[assignment]

    try:
        return http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)
    except OSError:
        if port == 0:
            raise
        print(f"Port {port} is unavailable; selecting an open local port instead.")
        return http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run the 3GPP ETSI IPR Submission Explorer locally."
    )
    parser.add_argument(
        "--port",
        type=int,
        default=DEFAULT_PORT,
        help=f"Local port to use (default: {DEFAULT_PORT}; 0 selects any open port).",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Start the server without automatically opening a browser.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    server = build_server(args.port)
    host, port = server.server_address
    url = f"http://{host}:{port}/"

    print("3GPP ETSI IPR Submission Explorer")
    print(f"Running locally at {url}")
    print("CSV files are processed in the browser and are not uploaded.")
    print("Press Ctrl+C to stop the application.")

    if not args.no_browser:
        threading.Timer(0.35, webbrowser.open, args=(url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping application.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
