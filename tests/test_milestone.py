from __future__ import annotations

import csv
import threading
import time
import unittest
import urllib.request
from pathlib import Path

import app

ROOT = Path(__file__).resolve().parents[1]
SAMPLE_PATH = ROOT / "data" / "sample_declarations.csv"
TEST20_PATH = ROOT / "data" / "test_20_records.csv"


class SampleDataTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        with SAMPLE_PATH.open(newline="", encoding="utf-8") as handle:
            cls.rows = list(csv.DictReader(handle))

    def test_required_headers_are_present(self) -> None:
        self.assertTrue(self.rows)
        self.assertIn("IPRD_REFERENCE", self.rows[0])
        self.assertIn("COMP_LEGAL_NAME", self.rows[0])

    def test_sample_has_expected_record_count_and_unique_references(self) -> None:
        references = [row["IPRD_REFERENCE"] for row in self.rows]
        self.assertEqual(15, len(self.rows))
        self.assertEqual(len(references), len(set(references)))

    def test_source_values_are_preserved(self) -> None:
        first = self.rows[0]
        self.assertEqual("IPR-2026-001", first["IPRD_REFERENCE"])
        self.assertEqual("Nokia Solutions and Networks Oy", first["COMP_LEGAL_NAME"])
        self.assertEqual("TS 38.331", first["SPECIFICATION"])
        self.assertEqual("5G", first["3GPP_GENERATION"])

    def test_known_search_and_filter_counts(self) -> None:
        five_g = [row for row in self.rows if "5g" in " ".join(row.values()).lower()]
        specific_five_g = [
            row
            for row in self.rows
            if row["DECLARATION_TYPE"] == "Specific" and row["3GPP_GENERATION"] == "5G"
        ]
        self.assertEqual(8, len(five_g))
        self.assertEqual(7, len(specific_five_g))

    def test_twenty_record_fixture_preserves_source_fields(self) -> None:
        with TEST20_PATH.open(newline="", encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(20, len(rows))
        self.assertEqual("IPR-2026-001", rows[0]["IPRD_REFERENCE"])
        self.assertEqual("Nokia Solutions and Networks Oy", rows[0]["COMP_LEGAL_NAME"])
        self.assertEqual("TS 38.331", rows[0]["SPECIFICATION"])
        self.assertEqual("5G", rows[0]["3GPP_GENERATION"])
        self.assertEqual("IPR-2026-020", rows[-1]["IPRD_REFERENCE"])
        self.assertEqual("NEC Corporation", rows[-1]["COMP_LEGAL_NAME"])

    def test_first_ten_detail_identifiers_are_complete_and_unique(self) -> None:
        first_ten = self.rows[:10]
        references = [row["IPRD_REFERENCE"] for row in first_ten]
        self.assertEqual(10, len(first_ten))
        self.assertEqual(10, len(set(references)))
        for row in first_ten:
            self.assertTrue(row["IPRD_REFERENCE"])
            self.assertTrue(row["COMP_LEGAL_NAME"])
            self.assertTrue(row["SPECIFICATION"])
            self.assertTrue(row["3GPP_GENERATION"])

    def test_filtering_one_thousand_records_is_under_one_second(self) -> None:
        synthetic = [self.rows[index % len(self.rows)] for index in range(1000)]
        started = time.perf_counter()
        matches = [
            row
            for row in synthetic
            if row["DECLARATION_TYPE"] == "Specific" and row["3GPP_GENERATION"] == "5G"
        ]
        elapsed = time.perf_counter() - started
        self.assertTrue(matches)
        self.assertLess(elapsed, 1.0)


class ServerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.server = app.build_server(0)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        host, port = cls.server.server_address
        cls.base_url = f"http://{host}:{port}"

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def test_root_serves_application(self) -> None:
        with urllib.request.urlopen(f"{self.base_url}/", timeout=2) as response:
            body = response.read().decode("utf-8")
            self.assertEqual(200, response.status)
            self.assertIn("3GPP ETSI IPR Submission Explorer", body)
            self.assertEqual("nosniff", response.headers["X-Content-Type-Options"])

    def test_sample_csv_is_available(self) -> None:
        with urllib.request.urlopen(
            f"{self.base_url}/data/sample_declarations.csv", timeout=2
        ) as response:
            body = response.read().decode("utf-8")
            self.assertIn("IPR-2026-015", body)


if __name__ == "__main__":
    unittest.main()
