# Integrated Project Guide

## Product value

The 3GPP ETSI IPR Submission Explorer gives standards and intellectual-property professionals a guided way to load, validate, search, review, and export ETSI-style declaration records without manually scanning an entire spreadsheet.

## Architecture

The system runs as five independent processes:

| Process | Pool | Port | Feature |
|---|---|---:|---|
| Main Program | Main Program | 8000 | Browser user interface and local dataset workflow |
| ETSI Source Catalog | Small Pool | 8101 | Returns source options and source-selection guidance |
| Dataset Validator & Summary | Big Pool | 8102 | Validates required columns and returns dataset metrics |
| Field Help & Source Warnings | Big Pool | 8103 | Returns field definitions and responsible-use warnings |
| CSV Export | Big Pool | 8104 | Converts the filtered records in a JSON request into a CSV response |

## Communication contracts

The Main Program does not import any microservice file. The browser code in `web/app_core.js`, `web/app_data.js`, and `web/app_views.js` uses `fetch()` to communicate over HTTP.

### Small Pool: ETSI Source Catalog

Request:

```http
GET http://127.0.0.1:8101/sources
```

Response:

```json
{
  "ok": true,
  "service": "ETSI Source Catalog",
  "pool": "Small Pool",
  "sources": [
    {"id": "sample", "name": "Included fictional sample"},
    {"id": "gd", "name": "General Declarations (GD)"},
    {"id": "isld", "name": "Information Statement and Licensing Declarations (ISLD)"}
  ]
}
```

### Big Pool 1: Dataset Validator & Summary

Request:

```http
POST http://127.0.0.1:8102/validate
Content-Type: application/json
```

```json
{
  "sourceName": "sample_declarations.csv",
  "headers": ["IPRD_REFERENCE", "COMP_LEGAL_NAME"],
  "records": [
    {"IPRD_REFERENCE": "IPR-2026-001", "COMP_LEGAL_NAME": "Example Company"}
  ]
}
```

Response:

```json
{
  "ok": true,
  "valid": true,
  "recordCount": 1,
  "columnCount": 2,
  "uniqueCompanyCount": 1,
  "summary": "1 record, 2 columns, and 1 unique declarant validated."
}
```

### Big Pool 2: Field Help & Source Warnings

Request:

```http
GET http://127.0.0.1:8103/fields
```

Response includes a definitions object, general warnings, and GD/ISLD/sample-specific warnings.

### Big Pool 3: CSV Export

Request:

```http
POST http://127.0.0.1:8104/export
Content-Type: application/json
```

```json
{
  "filename": "filtered_3gpp_etsi_declarations.csv",
  "columns": ["IPRD_REFERENCE", "COMP_LEGAL_NAME"],
  "records": [
    {"IPRD_REFERENCE": "IPR-2026-001", "COMP_LEGAL_NAME": "Example Company"}
  ]
}
```

Response:

```http
HTTP/1.1 200 OK
Content-Type: text/csv; charset=utf-8
X-Record-Count: 1
```

The response body contains the CSV file.

## Start the system

```bash
bash run_integrated_project.sh start
```

For a recording, detached mode makes it easier to return to the Terminal and show status:

```bash
bash run_integrated_project.sh start --detach
bash run_integrated_project.sh status
```

Stop all five processes:

```bash
bash run_integrated_project.sh stop
```

## Test the system

```bash
bash run_integrated_project.sh test
```

The tests verify all four service APIs, the Main Program configuration, CSV correctness, HTTP integration code, and the five-process launcher.
