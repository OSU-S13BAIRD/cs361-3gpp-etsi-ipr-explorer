# 3GPP ETSI IPR Submission Explorer

A local browser-based application for importing, searching, filtering, and reviewing fictional ETSI-style IPR declaration data related to 3GPP standards.

## Version 1.0.0

Version 1.0.0 provides a complete local review workflow:

- Load the included fictional sample dataset or a local CSV file.
- Validate required declaration-reference and company fields before replacing the active dataset.
- Search supported fields and filter by company, declaration type, 3GPP generation, and project.
- Clear or undo filter changes and recover from a no-results search.
- Open core and advanced declaration details while preserving the prior result set.
- Use keyboard navigation, familiar controls, optional help, and backtracking throughout the workflow.

## Run the application

Requirements: Python 3.10 or newer and a modern browser. No third-party Python packages are required.

```bash
git clone https://github.com/OSU-S13BAIRD/cs361-3gpp-etsi-ipr-explorer.git
cd cs361-3gpp-etsi-ipr-explorer
python3 app.py
```

The application opens at a localhost address such as `http://127.0.0.1:8000/`. Press `Ctrl+C` in Terminal to stop it.

Alternative:

```bash
bash run_app.sh
```

## Run the tests

```bash
python3 -m unittest discover -s tests -v
```

Nine automated tests validate the sample schema and record count, preserve known source values, verify the 20-record fixture and expected filter results, exercise a 1,000-record responsiveness check, and confirm that the local server serves the application and sample CSV.

## CSV requirements

Required fields:

- `IPRD_REFERENCE`
- `COMP_LEGAL_NAME`

Recognized optional fields include `STANDARD`, `SPECIFICATION`, `PROJECT`, `DECLARATION_TYPE`, `3GPP_GENERATION`, `DECLARATION_DATE`, `PATENT_REFERENCE`, `LICENSING_COMMITMENT`, `STATUS`, and `NOTES`. Extra fields are preserved and displayed under Advanced Fields. The application accepts up to 1,000 data rows.

## Privacy and limitations

CSV files are processed locally in the browser and are not uploaded by the application. Search and filtering are read-only and do not modify the source file. The included sample data is fictional, and application results are informational rather than legal conclusions.
