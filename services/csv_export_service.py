#!/usr/bin/env python3
"""Big Pool microservice: create a CSV response from selected records."""

from __future__ import annotations

import csv
import io
import re
from typing import Any

try:
    from services.service_common import JsonServiceHandler, ServiceError, parser_for, run_service
except ModuleNotFoundError:
    from service_common import JsonServiceHandler, ServiceError, parser_for, run_service

SERVICE_NAME = "CSV Export"
POOL_NAME = "Big Pool"
DEFAULT_PORT = 8104
MAX_RECORDS = 10_000
MAX_COLUMNS = 100


def safe_filename(value: object) -> str:
    filename = re.sub(r"[^A-Za-z0-9_.-]+", "_", str(value or "filtered_declarations.csv"))
    if not filename.lower().endswith(".csv"):
        filename += ".csv"
    return filename[:120]


class CsvExportHandler(JsonServiceHandler):
    service_name = SERVICE_NAME
    pool_name = POOL_NAME

    def handle_post(self, payload: object, request_id: str) -> None:
        if self.path != "/export":
            raise ServiceError("Endpoint not found.", 404)
        if not isinstance(payload, dict):
            raise ServiceError("Request body must be a JSON object.")

        records = payload.get("records")
        columns = payload.get("columns")
        filename = safe_filename(payload.get("filename"))

        if not isinstance(records, list) or not all(isinstance(record, dict) for record in records):
            raise ServiceError("records must be an array of objects.")
        if len(records) > MAX_RECORDS:
            raise ServiceError(
                f"The export service supports up to {MAX_RECORDS:,} records.",
                413,
            )

        if columns is None:
            columns = []
            seen: set[str] = set()
            for record in records:
                for key in record:
                    if key not in seen:
                        seen.add(key)
                        columns.append(key)

        if not isinstance(columns, list) or not all(isinstance(column, str) for column in columns):
            raise ServiceError("columns must be an array of strings.")
        if not columns:
            raise ServiceError("At least one export column is required.")
        if len(columns) > MAX_COLUMNS:
            raise ServiceError(f"The export service supports up to {MAX_COLUMNS} columns.", 413)

        output = io.StringIO(newline="")
        writer = csv.DictWriter(
            output,
            fieldnames=columns,
            extrasaction="ignore",
            lineterminator="\n",
        )
        writer.writeheader()
        for record in records:
            writer.writerow({column: record.get(column, "") for column in columns})

        csv_text = output.getvalue()
        self.send_text(
            csv_text,
            content_type="text/csv; charset=utf-8",
            extra_headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
                "X-Record-Count": str(len(records)),
                "X-Request-ID": request_id,
                "X-Service-Name": SERVICE_NAME,
            },
        )


def build_server(port: int = 0):
    from http.server import ThreadingHTTPServer

    return ThreadingHTTPServer(("127.0.0.1", port), CsvExportHandler)


def main() -> None:
    args = parser_for(SERVICE_NAME, DEFAULT_PORT).parse_args()
    run_service(CsvExportHandler, SERVICE_NAME, POOL_NAME, args.port)


if __name__ == "__main__":
    main()
