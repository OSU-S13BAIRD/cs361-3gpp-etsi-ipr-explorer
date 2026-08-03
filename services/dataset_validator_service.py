#!/usr/bin/env python3
"""Big Pool microservice: validate required columns and summarize a dataset."""

from __future__ import annotations

import time
from collections import Counter
from typing import Any

try:
    from services.service_common import JsonServiceHandler, ServiceError, parser_for, run_service
except ModuleNotFoundError:
    from service_common import JsonServiceHandler, ServiceError, parser_for, run_service

SERVICE_NAME = "Dataset Validator & Summary"
POOL_NAME = "Big Pool"
DEFAULT_PORT = 8102
MAX_RECORDS = 10_000
REQUIRED_FIELDS = ("IPRD_REFERENCE", "COMP_LEGAL_NAME")


def normalize_header(value: object) -> str:
    return "_".join(str(value).strip().upper().replace("-", " ").split())


def first_value(record: dict[str, Any], names: tuple[str, ...]) -> str:
    normalized = {normalize_header(key): value for key, value in record.items()}
    for name in names:
        value = normalized.get(normalize_header(name))
        if value is not None and str(value).strip():
            return str(value).strip()
    return ""


class DatasetValidatorHandler(JsonServiceHandler):
    service_name = SERVICE_NAME
    pool_name = POOL_NAME

    def handle_post(self, payload: object, request_id: str) -> None:
        if self.path != "/validate":
            raise ServiceError("Endpoint not found.", 404)
        if not isinstance(payload, dict):
            raise ServiceError("Request body must be a JSON object.")

        started = time.perf_counter()
        headers = payload.get("headers")
        records = payload.get("records")
        source_name = str(payload.get("sourceName") or "Unnamed source")

        if not isinstance(headers, list) or not all(isinstance(item, str) for item in headers):
            raise ServiceError("headers must be an array of strings.")
        if not isinstance(records, list) or not all(isinstance(item, dict) for item in records):
            raise ServiceError("records must be an array of objects.")
        if len(records) == 0:
            raise ServiceError("The dataset contains no records.", 422)
        if len(records) > MAX_RECORDS:
            raise ServiceError(
                f"The validator supports up to {MAX_RECORDS:,} records; received {len(records):,}.",
                413,
            )

        normalized_headers = {normalize_header(header) for header in headers}
        missing = [field for field in REQUIRED_FIELDS if normalize_header(field) not in normalized_headers]
        if missing:
            self.send_json(
                {
                    "ok": False,
                    "valid": False,
                    "service": SERVICE_NAME,
                    "pool": POOL_NAME,
                    "requestId": request_id,
                    "sourceName": source_name,
                    "missingRequired": missing,
                    "message": f"Missing required field{'s' if len(missing) != 1 else ''}: {', '.join(missing)}.",
                },
                status=422,
            )
            return

        companies = Counter(
            first_value(record, ("COMP_LEGAL_NAME", "COMPANY", "DECLARANT"))
            for record in records
        )
        generations = Counter(
            first_value(record, ("3GPP_GENERATION", "3GPP", "GENERATION"))
            for record in records
        )
        source_categories = Counter(
            first_value(record, ("SOURCE_CATEGORY", "DECLARATION_TYPE"))
            for record in records
        )
        elapsed_ms = (time.perf_counter() - started) * 1000

        self.send_json(
            {
                "ok": True,
                "valid": True,
                "service": SERVICE_NAME,
                "pool": POOL_NAME,
                "requestId": request_id,
                "sourceName": source_name,
                "recordCount": len(records),
                "columnCount": len(headers),
                "requiredFields": list(REQUIRED_FIELDS),
                "uniqueCompanyCount": len([name for name in companies if name]),
                "generationCounts": {key: value for key, value in generations.items() if key},
                "sourceCategoryCounts": {key: value for key, value in source_categories.items() if key},
                "summary": (
                    f"{len(records):,} records, {len(headers):,} columns, "
                    f"and {len([name for name in companies if name]):,} unique declarants validated."
                ),
                "elapsedMs": round(elapsed_ms, 3),
            }
        )


def build_server(port: int = 0):
    from http.server import ThreadingHTTPServer

    return ThreadingHTTPServer(("127.0.0.1", port), DatasetValidatorHandler)


def main() -> None:
    args = parser_for(SERVICE_NAME, DEFAULT_PORT).parse_args()
    run_service(DatasetValidatorHandler, SERVICE_NAME, POOL_NAME, args.port)


if __name__ == "__main__":
    main()
