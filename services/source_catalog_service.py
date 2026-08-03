#!/usr/bin/env python3
"""Small Pool microservice: return ETSI-style source options and guidance."""

from __future__ import annotations

from urllib.parse import urlparse

try:
    from services.service_common import JsonServiceHandler, ServiceError, parser_for, run_service
except ModuleNotFoundError:  # Direct execution from services/
    from service_common import JsonServiceHandler, ServiceError, parser_for, run_service

SERVICE_NAME = "ETSI Source Catalog"
POOL_NAME = "Small Pool"
DEFAULT_PORT = 8101

SOURCES = [
    {
        "id": "sample",
        "name": "Included fictional sample",
        "category": "Sample",
        "description": "Fifteen fictional ETSI-style records for an immediate, privacy-safe demonstration.",
        "cost": "No network request, no fee, and no external data upload.",
        "action": "Use Sample Data",
        "url": None,
    },
    {
        "id": "gd",
        "name": "General Declarations (GD)",
        "category": "GD",
        "description": "General declaration information that may not identify an individual patent reference.",
        "cost": "The user downloads the source separately and reviews its reporting limitations.",
        "action": "Open ETSI IPR source page",
        "url": "https://docbox.etsi.org/IPR/Open?",
    },
    {
        "id": "isld",
        "name": "Information Statement and Licensing Declarations (ISLD)",
        "category": "ISLD",
        "description": "Declaration information that may include standards, specifications, licensing commitments, and patent references.",
        "cost": "The user downloads the source separately; a declaration is not a legal conclusion about essentiality or validity.",
        "action": "Open ETSI IPR source page",
        "url": "https://docbox.etsi.org/IPR/Open?",
    },
]


class SourceCatalogHandler(JsonServiceHandler):
    service_name = SERVICE_NAME
    pool_name = POOL_NAME

    def handle_get(self, request_id: str) -> None:
        if self.path == "/sources":
            self.send_json(
                {
                    "ok": True,
                    "service": SERVICE_NAME,
                    "pool": POOL_NAME,
                    "requestId": request_id,
                    "feature": "Source selection guidance",
                    "sources": SOURCES,
                }
            )
            return
        raise ServiceError("Endpoint not found.", 404)

    def handle_post(self, payload: object, request_id: str) -> None:
        if self.path != "/resolve":
            raise ServiceError("Endpoint not found.", 404)
        if not isinstance(payload, dict):
            raise ServiceError("Request body must be a JSON object.")
        source_id = str(payload.get("sourceId", "")).strip().lower()
        source = next((item for item in SOURCES if item["id"] == source_id), None)
        if source is None:
            raise ServiceError("Unknown sourceId. Use sample, gd, or isld.", 404)
        if source["url"] and urlparse(source["url"]).scheme not in {"http", "https"}:
            raise ServiceError("Configured source URL is invalid.", 500)
        self.send_json(
            {
                "ok": True,
                "service": SERVICE_NAME,
                "pool": POOL_NAME,
                "requestId": request_id,
                "source": source,
            }
        )


def build_server(port: int = 0):
    from http.server import ThreadingHTTPServer

    return ThreadingHTTPServer(("127.0.0.1", port), SourceCatalogHandler)


def main() -> None:
    args = parser_for(SERVICE_NAME, DEFAULT_PORT).parse_args()
    run_service(SourceCatalogHandler, SERVICE_NAME, POOL_NAME, args.port)


if __name__ == "__main__":
    main()
