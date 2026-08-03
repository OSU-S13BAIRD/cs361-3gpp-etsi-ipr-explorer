#!/usr/bin/env python3
"""Big Pool microservice: provide field definitions and source warnings."""

from __future__ import annotations

try:
    from services.service_common import JsonServiceHandler, ServiceError, parser_for, run_service
except ModuleNotFoundError:
    from service_common import JsonServiceHandler, ServiceError, parser_for, run_service

SERVICE_NAME = "Field Help & Source Warnings"
POOL_NAME = "Big Pool"
DEFAULT_PORT = 8103

FIELD_DEFINITIONS = {
    "IPRD_REFERENCE": "The declaration or reporting record identifier.",
    "COMP_LEGAL_NAME": "The declarant's reported legal name.",
    "STANDARD": "A high-level standards label associated with the record.",
    "SPECIFICATION": "The reported technical specification, such as TS 38.331.",
    "PROJECT": "The ETSI or 3GPP project group associated with the record.",
    "DECLARATION_TYPE": "A simplified classification such as General or Specific.",
    "3GPP_GENERATION": "A simplified generation label such as 3G, 4G, 5G, or 6G.",
    "PATENT_REFERENCE": "A reported patent or publication reference; it may be blank.",
    "LICENSING_COMMITMENT": "The reported licensing commitment, such as FRAND.",
    "STATUS": "The record's simplified review or reporting status.",
}

GENERAL_WARNINGS = [
    "A declaration is source reporting data, not a legal conclusion about patent essentiality, validity, ownership, or infringement.",
    "Blank values should be displayed as 'Not provided' rather than inferred.",
    "Search and filtering should not modify the source records.",
    "The user should verify material conclusions against the original source.",
]

SOURCE_WARNINGS = {
    "GD": "A General Declaration may not include an individual patent reference or detailed specification mapping.",
    "ISLD": "An Information Statement and Licensing Declaration can provide more detail, but the record still does not establish legal essentiality.",
    "SAMPLE": "The included sample is fictional and is intended only to demonstrate application behavior.",
}


class FieldHelpHandler(JsonServiceHandler):
    service_name = SERVICE_NAME
    pool_name = POOL_NAME

    def handle_get(self, request_id: str) -> None:
        if self.path == "/fields":
            self.send_json(
                {
                    "ok": True,
                    "service": SERVICE_NAME,
                    "pool": POOL_NAME,
                    "requestId": request_id,
                    "feature": "Field definitions and responsible-use warnings",
                    "definitions": FIELD_DEFINITIONS,
                    "generalWarnings": GENERAL_WARNINGS,
                    "sourceWarnings": SOURCE_WARNINGS,
                }
            )
            return
        raise ServiceError("Endpoint not found.", 404)

    def handle_post(self, payload: object, request_id: str) -> None:
        if self.path != "/lookup":
            raise ServiceError("Endpoint not found.", 404)
        if not isinstance(payload, dict):
            raise ServiceError("Request body must be a JSON object.")

        field = str(payload.get("field", "")).strip().upper()
        source_category = str(payload.get("sourceCategory", "")).strip().upper()
        if not field:
            raise ServiceError("field is required.")

        self.send_json(
            {
                "ok": True,
                "service": SERVICE_NAME,
                "pool": POOL_NAME,
                "requestId": request_id,
                "field": field,
                "definition": FIELD_DEFINITIONS.get(
                    field,
                    "No specialized definition is available; compare this value with the original source.",
                ),
                "sourceCategory": source_category or None,
                "sourceWarning": SOURCE_WARNINGS.get(source_category),
                "generalWarnings": GENERAL_WARNINGS,
            }
        )


def build_server(port: int = 0):
    from http.server import ThreadingHTTPServer

    return ThreadingHTTPServer(("127.0.0.1", port), FieldHelpHandler)


def main() -> None:
    args = parser_for(SERVICE_NAME, DEFAULT_PORT).parse_args()
    run_service(FieldHelpHandler, SERVICE_NAME, POOL_NAME, args.port)


if __name__ == "__main__":
    main()
