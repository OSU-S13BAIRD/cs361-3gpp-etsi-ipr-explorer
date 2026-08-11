from __future__ import annotations

import csv
import io
import json
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import app
from services.csv_export_service import build_server as build_export_server
from services.dataset_validator_service import build_server as build_validator_server
from services.field_help_service import build_server as build_help_server
from services.source_catalog_service import build_server as build_catalog_server

ROOT = Path(__file__).resolve().parents[1]


class RunningServer:
    def __init__(self, server):
        self.server = server
        self.thread = threading.Thread(target=server.serve_forever, daemon=True)

    @property
    def base_url(self) -> str:
        host, port = self.server.server_address
        return f"http://{host}:{port}"

    def __enter__(self):
        self.thread.start()
        return self

    def __exit__(self, exc_type, exc_value, traceback):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)


def request_json(url: str, payload: object | None = None):
    data = None
    headers = {}
    method = "GET"
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
        method = "POST"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=3) as response:
            return response.status, json.loads(response.read().decode("utf-8")), response.headers
    except urllib.error.HTTPError as error:
        return error.code, json.loads(error.read().decode("utf-8")), error.headers


class FinalIntegrationTests(unittest.TestCase):
    def test_source_catalog_returns_three_source_options(self):
        with RunningServer(build_catalog_server(0)) as running:
            status, payload, _ = request_json(f"{running.base_url}/sources")
            resolve_status, resolved, _ = request_json(
                f"{running.base_url}/resolve", {"sourceId": "sample"}
            )
        self.assertEqual(status, 200)
        self.assertEqual(payload["pool"], "Small Pool")
        self.assertEqual([source["id"] for source in payload["sources"]], ["sample", "gd", "isld"])
        self.assertEqual(resolve_status, 200)
        self.assertEqual(resolved["source"]["id"], "sample")

    def test_dataset_validator_accepts_valid_records_and_summarizes(self):
        records = [
            {
                "IPRD_REFERENCE": "IPR-1",
                "COMP_LEGAL_NAME": "Example A",
                "3GPP_GENERATION": "5G",
                "SOURCE_CATEGORY": "ISLD",
            },
            {
                "IPRD_REFERENCE": "IPR-2",
                "COMP_LEGAL_NAME": "Example B",
                "3GPP_GENERATION": "4G",
                "SOURCE_CATEGORY": "GD",
            },
        ]
        with RunningServer(build_validator_server(0)) as running:
            status, payload, _ = request_json(
                f"{running.base_url}/validate",
                {
                    "sourceName": "test.csv",
                    "headers": list(records[0]),
                    "records": records,
                },
            )
        self.assertEqual(status, 200)
        self.assertTrue(payload["valid"])
        self.assertEqual(payload["recordCount"], 2)
        self.assertEqual(payload["uniqueCompanyCount"], 2)
        self.assertEqual(payload["generationCounts"], {"5G": 1, "4G": 1})

    def test_dataset_validator_rejects_missing_required_field(self):
        with RunningServer(build_validator_server(0)) as running:
            status, payload, _ = request_json(
                f"{running.base_url}/validate",
                {
                    "sourceName": "invalid.csv",
                    "headers": ["COMP_LEGAL_NAME"],
                    "records": [{"COMP_LEGAL_NAME": "Example"}],
                },
            )
        self.assertEqual(status, 422)
        self.assertFalse(payload["valid"])
        self.assertEqual(payload["missingRequired"], ["IPRD_REFERENCE"])

    def test_field_help_returns_definitions_and_warnings(self):
        with RunningServer(build_help_server(0)) as running:
            status, payload, _ = request_json(f"{running.base_url}/fields")
        self.assertEqual(status, 200)
        self.assertIn("SPECIFICATION", payload["definitions"])
        self.assertIn("GD", payload["sourceWarnings"])
        self.assertGreaterEqual(len(payload["generalWarnings"]), 4)

    def test_csv_export_returns_valid_csv_and_metadata_headers(self):
        records = [
            {"IPRD_REFERENCE": "IPR-1", "COMP_LEGAL_NAME": "A, Incorporated"},
            {"IPRD_REFERENCE": "IPR-2", "COMP_LEGAL_NAME": "B LLC"},
        ]
        with RunningServer(build_export_server(0)) as running:
            request = urllib.request.Request(
                f"{running.base_url}/export",
                data=json.dumps(
                    {
                        "filename": "filtered.csv",
                        "columns": ["IPRD_REFERENCE", "COMP_LEGAL_NAME"],
                        "records": records,
                    }
                ).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=3) as response:
                text = response.read().decode("utf-8")
                record_count = response.headers["X-Record-Count"]
                service_name = response.headers["X-Service-Name"]

        parsed = list(csv.DictReader(io.StringIO(text)))
        self.assertEqual(parsed, records)
        self.assertEqual(record_count, "2")
        self.assertEqual(service_name, "CSV Export")

    def test_main_program_config_exposes_exactly_four_services(self):
        with RunningServer(app.build_server(0)) as running:
            status, payload, _ = request_json(f"{running.base_url}/api/config")
        self.assertEqual(status, 200)
        services = payload["services"]
        self.assertEqual(len(services), 4)
        self.assertEqual(services["sourceCatalog"]["pool"], "Small Pool")
        self.assertEqual(
            sum(service["pool"] == "Big Pool" for service in services.values()),
            3,
        )

    def test_main_program_uses_http_fetch_without_microservice_imports(self):
        app_source = (ROOT / "app.py").read_text(encoding="utf-8")
        javascript = "\n".join(
            (ROOT / "web" / name).read_text(encoding="utf-8")
            for name in ("app_core.js", "app_data.js", "app_views.js")
        )
        self.assertNotIn("from services", app_source)
        self.assertNotIn("import services", app_source)
        self.assertIn("fetch(url", javascript)
        self.assertIn('"/validate"', javascript)
        self.assertIn('"/fields"', javascript)
        self.assertIn('"/export"', javascript)
        self.assertIn('"/sources"', javascript)

    def test_direct_app_launcher_can_start_all_microservices(self):
        app_source = (ROOT / "app.py").read_text(encoding="utf-8")
        run_app = (ROOT / "run_app.sh").read_text(encoding="utf-8")
        launcher = (ROOT / "run_integrated_project.sh").read_text(encoding="utf-8")
        self.assertIn("def start_microservices", app_source)
        self.assertIn('"--no-services"', app_source)
        self.assertIn("exec python3 app.py", run_app)
        self.assertIn("app.py --no-browser --no-services", launcher)

    def test_launcher_starts_five_distinct_program_files(self):
        launcher = (ROOT / "run_integrated_project.sh").read_text(encoding="utf-8")
        expected = [
            "services/source_catalog_service.py",
            "services/dataset_validator_service.py",
            "services/field_help_service.py",
            "services/csv_export_service.py",
            "app.py --no-browser",
        ]
        for program in expected:
            self.assertIn(program, launcher)

    def test_integrated_ui_names_all_four_microservices(self):
        html = (ROOT / "web" / "index.html").read_text(encoding="utf-8")
        for name in [
            "ETSI Source Catalog",
            "Dataset Validator &amp; Summary",
            "Field Help &amp; Source Warnings",
            "CSV Export",
        ]:
            self.assertIn(name, html)


if __name__ == "__main__":
    unittest.main()
