"""Shared HTTP plumbing for independent microservice processes."""

from __future__ import annotations

import argparse
import http.server
import json
import os
import time
import uuid
from typing import Any


class ServiceError(ValueError):
    """An error that should be returned to an HTTP client."""

    def __init__(self, message: str, status: int = 400) -> None:
        super().__init__(message)
        self.status = status


class JsonServiceHandler(http.server.BaseHTTPRequestHandler):
    """Small standard-library base class for JSON HTTP microservices."""

    service_name = "Unnamed Service"
    pool_name = "Unassigned Pool"

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Request-ID")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Access-Control-Max-Age", "600")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        request_id = self._request_id()
        started = time.perf_counter()
        try:
            if self.path == "/health":
                self.send_json(
                    {
                        "status": "ok",
                        "service": self.service_name,
                        "pool": self.pool_name,
                        "pid": os.getpid(),
                        "requestId": request_id,
                    }
                )
                return
            self.handle_get(request_id)
        except ServiceError as error:
            self.send_error_json(str(error), error.status, request_id)
        except Exception as error:  # pragma: no cover - defensive boundary
            self.send_error_json(f"Unexpected service error: {error}", 500, request_id)
        finally:
            self._log_request(request_id, started)

    def do_POST(self) -> None:  # noqa: N802
        request_id = self._request_id()
        started = time.perf_counter()
        try:
            payload = self.read_json()
            self.handle_post(payload, request_id)
        except ServiceError as error:
            self.send_error_json(str(error), error.status, request_id)
        except json.JSONDecodeError:
            self.send_error_json("Request body must be valid JSON.", 400, request_id)
        except Exception as error:  # pragma: no cover - defensive boundary
            self.send_error_json(f"Unexpected service error: {error}", 500, request_id)
        finally:
            self._log_request(request_id, started)

    def handle_get(self, request_id: str) -> None:
        raise ServiceError("Endpoint not found.", 404)

    def handle_post(self, payload: Any, request_id: str) -> None:
        raise ServiceError("Endpoint not found.", 404)

    def read_json(self) -> Any:
        length_header = self.headers.get("Content-Length", "0")
        try:
            length = int(length_header)
        except ValueError as exc:
            raise ServiceError("Invalid Content-Length header.") from exc
        if length <= 0:
            raise ServiceError("A JSON request body is required.")
        if length > 5_000_000:
            raise ServiceError("Request body exceeds the 5 MB service limit.", 413)
        return json.loads(self.rfile.read(length).decode("utf-8"))

    def send_json(
        self,
        payload: object,
        status: int = 200,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def send_text(
        self,
        text: str,
        content_type: str,
        status: int = 200,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        body = text.encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for name, value in (extra_headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def send_error_json(self, message: str, status: int, request_id: str) -> None:
        self.send_json(
            {
                "ok": False,
                "error": message,
                "service": self.service_name,
                "pool": self.pool_name,
                "requestId": request_id,
            },
            status=status,
        )

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Expose-Headers", "Content-Disposition, X-Record-Count, X-Request-ID, X-Service-Name")

    def _request_id(self) -> str:
        return self.headers.get("X-Request-ID") or uuid.uuid4().hex[:12]

    def _log_request(self, request_id: str, started: float) -> None:
        elapsed_ms = (time.perf_counter() - started) * 1000
        print(
            f"[{self.service_name}] {self.command} {self.path} "
            f"request_id={request_id} elapsed_ms={elapsed_ms:.2f}"
        )

    def log_message(self, format_string: str, *args: object) -> None:
        return


def parser_for(service_name: str, default_port: int) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=f"Run the {service_name} microservice.")
    parser.add_argument("--port", type=int, default=default_port)
    return parser


def run_service(
    handler_class: type[JsonServiceHandler],
    service_name: str,
    pool_name: str,
    port: int,
) -> None:
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), handler_class)
    host, actual_port = server.server_address
    print(f"{service_name} ({pool_name})")
    print(f"PID: {os.getpid()}")
    print(f"Listening at http://{host}:{actual_port}")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print(f"\nStopping {service_name}.")
    finally:
        server.server_close()
