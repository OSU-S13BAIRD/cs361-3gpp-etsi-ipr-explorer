# Milestone #1 — Version 1.0.0

This release contains the first working Main Program for the **3GPP ETSI IPR Submission Explorer**.

## Completed Sprint 1 user stories

- **US2 — Import ETSI Export File:** Load the included fictional sample dataset or a local ETSI-style CSV after validating required fields.
- **US4 — Search and Filter Declarations:** Search supported fields, apply company/type/3GPP/project filters, clear filters, undo the last filter change, and recover from a no-results state.
- **US6 — View Declaration Details:** Open a record from a row or button, review core and advanced fields, and return to the preserved result set.

## Quality attributes

- **Inclusivity:** The UI demonstrates all eight Inclusivity Heuristics.
- **Accuracy / Data Integrity:** Required columns are validated; a 20-record fixture and first 10 detail identifiers are test-checked; filters are read-only; values are displayed without mutation; and missing values appear as “Not provided.”
- **Responsiveness:** The UI displays measured load/filter times and is designed for datasets of up to 1,000 records.

## Run

```bash
python3 app.py
```

No third-party Python packages are required. Nine automated tests are included.
