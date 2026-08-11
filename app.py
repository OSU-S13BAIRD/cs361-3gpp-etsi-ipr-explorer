#!/usr/bin/env python3
"""Run the 3GPP ETSI IPR Submission Explorer.

By default this launcher starts the Main Program and all four HTTP microservices
as five independent operating-system processes. The browser client communicates
with those services through HTTP requests and responses; it never directly
imports or calls microservice functions.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import signal
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path
from typing import Type

PROJECT_ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8000
SERVICE_STARTUP_TIMEOUT = 12.0

DEFAULT_SERVICE_CONFIG = {
    "sourceCatalog": {
        "name": "ETSI Source Catalog",
        "pool": "Small Pool",
        "baseUrl": "http://127.0.0.1:8101",
        "feature": "Provides the available ETSI-style source options and source guidance.",
        "command": [sys.executable, "services/source_catalog_service.py", "--port", "8101"],
    },
    "datasetValidator": {
        "name": "Dataset Validator & Summary",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8102",
        "feature": "Validates required fields and summarizes the loaded dataset.",
        "command": [sys.executable, "services/dataset_validator_service.py", "--port", "8102"],
    },
    "fieldHelp": {
        "name": "Field Help & Source Warnings",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8103",
        "feature": "Provides field definitions and responsible-use warnings.",
        "command": [sys.executable, "services/field_help_service.py", "--port", "8103"],
    },
    "csvExport": {
        "name": "CSV Export",
        "pool": "Big Pool",
        "baseUrl": "http://127.0.0.1:8104",
        "feature": "Creates a downloadable CSV from the current filtered result set.",
        "command": [sys.executable, "services/csv_export_service.py", "--port", "8104"],
    },
}


def service_config() -> dict[str, dict[str, object]]:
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


def public_service_config() -> dict[str, dict[str, str]]:
    """Return browser-safe service metadata without local launch commands."""

    public: dict[str, dict[str, str]] = {}
    for key, item in service_config().items():
        public[key] = {
            "name": str(item["name"]),
            "pool": str(item["pool"]),
            "baseUrl": str(item["baseUrl"]),
            "feature": str(item["feature"]),
        }
    return public


def service_is_healthy(base_url: str, timeout: float = 0.8) -> bool:
    """Return True when a service responds successfully to its health endpoint."""

    try:
        with urllib.request.urlopen(f"{base_url}/health", timeout=timeout) as response:
            if response.status != 200:
                return False
            payload = json.loads(response.read().decode("utf-8"))
            return payload.get("status") == "ok"
    except (OSError, urllib.error.URLError, json.JSONDecodeError):
        return False


def start_microservices() -> list[tuple[str, subprocess.Popen[bytes]]]:
    """Start missing microservices and wait until all four are reachable."""

    children: list[tuple[str, subprocess.Popen[bytes]]] = []
    config = service_config()

    for item in config.values():
        name = str(item["name"])
        base_url = str(item["baseUrl"])
        if service_is_healthy(base_url):
            print(f"Using existing service: {name} at {base_url}")
            continue

        command = [str(part) for part in item["command"]]
        process = subprocess.Popen(command, cwd=PROJECT_ROOT)
        children.append((name, process))
        print(f"Started service: {name} (PID {process.pid})")

    deadline = time.monotonic() + SERVICE_STARTUP_TIMEOUT
    unavailable: list[str] = []
    for item in config.values():
        name = str(item["name"])
        base_url = str(item["baseUrl"])
        while time.monotonic() < deadline:
            if service_is_healthy(base_url):
                print(f"Ready: {name} at {base_url}")
                break
            matching_child = next((child for child_name, child in children if child_name == name), None)
            if matching_child is not None and matching_child.poll() is not None:
                break
            time.sleep(0.2)
        else:
            unavailable.append(name)
            continue

        if not service_is_healthy(base_url):
            unavailable.append(name)

    if unavailable:
        stop_microservices(children)
        names = ", ".join(unavailable)
        raise RuntimeError(
            f"The following microservices did not start: {names}. "
            "Run 'bash run_integrated_project.sh logs' for details."
        )

    return children


def stop_microservices(children: list[tuple[str, subprocess.Popen[bytes]]]) -> None:
    """Stop only the microservice processes launched by this app invocation."""

    for name, process in reversed(children):
        if process.poll() is None:
            print(f"Stopping service: {name} (PID {process.pid})")
            process.terminate()

    deadline = time.monotonic() + 3.0
    for _, process in children:
        remaining = max(0.0, deadline - time.monotonic())
        try:
            process.wait(timeout=remaining)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=1)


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
                    "services": public_service_config(),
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
        description="Run the integrated 3GPP ETSI IPR Submission Explorer."
    )
    parser.add_argument(
        "--port",
        type=int,
        default=DEFAULT_PORT,
        help=f"Main Program port (default: {DEFAULT_PORT}; 0 selects an open port).",
    )
    parser.add_argument(
        "--no-browser",
        action="store_true",
        help="Start without opening the default browser.",
    )
    parser.add_argument(
        "--no-services",
        action="store_true",
        help="Do not launch microservices. Used by the separate process launcher.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    children: list[tuple[str, subprocess.Popen[bytes]]] = []
    server: http.server.ThreadingHTTPServer | None = None

    try:
        if not args.no_services:
            children = start_microservices()

        server = build_server(args.port)
        host, port = server.server_address
        url = f"http://{host}:{port}/"

        print("3GPP ETSI IPR Submission Explorer — Main Program")
        print(f"PID: {os.getpid()}")
        print(f"Running at: {url}")
        print("The Main Program communicates with four independent HTTP microservices.")
        print("Press Ctrl+C to stop the complete system.")

        if not args.no_browser:
            threading.Timer(0.4, webbrowser.open, args=(url,)).start()

        def request_shutdown(signum: int, _frame: object) -> None:
            print(f"\nReceived signal {signum}; stopping integrated application.")
            threading.Thread(target=server.shutdown, daemon=True).start()

        signal.signal(signal.SIGTERM, request_shutdown)
        signal.signal(signal.SIGINT, request_shutdown)
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping integrated application.")
    finally:
        if server is not None:
            server.server_close()
        stop_microservices(children)


if __name__ == "__main__":
    main()
