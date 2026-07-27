# Version 1.0.0

Version 1.0.0 is the first working release of the **3GPP ETSI IPR Submission Explorer**.

## Features

- Load the included fictional sample dataset or a local ETSI-style CSV file.
- Validate required declaration-reference and company fields before replacing the active dataset.
- Search supported fields and filter by company, declaration type, 3GPP generation, and project.
- Clear filters, undo the last filter change, and recover from a no-results search.
- Open core and advanced declaration details while preserving the prior search and filters.
- Display missing source values as **Not provided** rather than generating replacement data.

## Usability and safeguards

- Local browser processing without uploading CSV files.
- Read-only search and filtering that do not modify source data.
- Replacement confirmation before an active dataset is changed.
- Optional help, keyboard navigation, familiar controls, and multiple backtracking paths.
- Support for CSV files containing up to 1,000 data rows.

## Validation

Nine automated tests cover schema validation, sample and test datasets, known source values, expected filter results, 1,000-record responsiveness, and local server behavior.

## Run

```bash
python3 app.py
```

Python 3.10 or newer and a modern browser are required. No third-party Python packages are needed. The included data is fictional, and application results are informational rather than legal conclusions.
