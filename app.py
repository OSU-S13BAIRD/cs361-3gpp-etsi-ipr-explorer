#!/usr/bin/env python3
"""Run the 3GPP ETSI IPR Submission Explorer Main Program.

The Main Program serves the browser UI from localhost. Its JavaScript client
communicates with four separately running microservices through HTTP requests
and responses. The Main Program does not import or directly call microservice
code.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import threading
import webbrowser
from pathlib import Path
from typing import Type

PROJECT_ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8000

DEFAULT_SERVICE_CONFIG = {
    "sourceCatalog": {
        "name": "ETSI Source Catalog",
        "pool": "Small Pool",
        "baseUrl": "http://127.0.0.1:8101",
        "feature": "Provides the available ETSI-style source options and source guidance.",
    },
    "datasetValidator": {
        "name": "Dataset Validator & Summary",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8102",
        "feature": "Validates required fields and summarizes the loaded dataset.",
    },
    "fieldHelp": {
        "name": "Field Help & Source Warnings",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8103",
        "feature": "Provides field definitions and responsible-use warnings.",
    },
    "csvExport": {
        "name": "CSV Export",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8104",
        "feature": "Creates a downloadable CSV from the current filtered result set.",
    },
}


def service_config() -> dict[str, dict[str, str]]:
    """Return service metadata, allowing endpoints to be overridden by env vars."""

    config = json.loads(json.dumps(DEFAULT_SERVICE_CONFIG))
    overrides = {
        "sourceCatalog": os.getenv("SOURCE_CATALOG_URL"),
        "datasetValidator": os.getenv("DATASET_VALIDATOR_URL"),
        "fieldHelp": os.getenv("FIELD_HELP_URL"),
        "csvExport": os.getenv("CSV_EXPORT_URL"),
    }
    for key, value in overrides.items():
        if value:
            config[key]["baseUrl"] = value.rstrip("/")
    return config


class ExplorerRequestHandler(http.server.SimpleHTTPRequestHandler):
    """Serve the Main Program UI and its runtime service configuration."""

    def __init__(self, *args, directory: str | None = None, **kwargs) -> None:
        super().__init__(*args, directory=directory or str(PROJECT_ROOT), **kwargs)

    def do_GET(self) -> None:  # noqa: N802 - inherited HTTP method name
        if self.path in {"", "/"}:
            self.path = "/web/index.html"
            super().do_GET()
            return

        if self.path == "/health":
            self._send_json(
                {
                    "status": "ok",
                    "program": "3GPP ETSI IPR Submission Explorer",
                    "role": "Main Program",
                    "pid": os.getpid(),
                }
            )
            return

        if self.path == "/api/config":
            self._send_json(
                {
                    "mainProgram": {
                        "name": "3GPP ETSI IPR Submission Explorer",
                        "pid": os.getpid(),
                    },
                    "services": service_config(),
                }
            )
            return

        super().do_GET()

    def _send_json(self, payload: object, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format_string: str, *args: object) -> None:
        print(f"[main-program] {format_string % args}")


def build_server(port: int = DEFAULT_PORT) -> http.server.ThreadingHTTPServer:
    """Create a localhost-only Main Program server."""

    handler: Type[ExplorerRequestHandler] = functools.partial(
        ExplorerRequestHandler,
        directory=str(PROJECT_ROOT),
    )  # type: ignore[assignment]
    return http.server.ThreadingHTTPServer(("127.0.0.1", port), handler)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run the 3GPP ETSI IPR Submission Explorer Main Program."
    )
    parser.add_argument(
        "--port",
        type=int,
        default=DEFAULT_PORT,
        help=f"Local port to use (default: {DEFAULT_PORT}; 0 selects an open port).",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Start without opening the default browser.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    server = build_server(args.port)
    host, port = server.server_address
    url = f"http://{host}:{port}/"

    print("3GPP ETSI IPR Submission Explorer — Main Program")
    print(f"PID: {os.getpid()}")
    print(f"Running at: {url}")
    print("The browser Main Program communicates with four HTTP microservices.")
    print("Press Ctrl+C to stop.")

    if not args.no_browser:
        threading.Timer(0.4, webbrowser.open, args=(url,)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Main Program.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
