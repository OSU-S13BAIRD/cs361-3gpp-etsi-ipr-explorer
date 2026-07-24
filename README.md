# 3GPP ETSI IPR Submission Explorer

A local browser-based Main Program for importing, searching, filtering, and reviewing fictional ETSI-style IPR declaration data related to 3GPP standards.

## Milestone #1 scope

This release completes three Sprint 1 user stories:

1. **US2 — Import ETSI Export File**
2. **US4 — Search and Filter Declarations**
3. **US6 — View Declaration Details**

It also provides visible evidence for all eight Inclusivity Heuristics and the Inclusivity, Accuracy / Data Integrity, and Responsiveness quality attributes.

## Run the application

Requirements: Python 3.10 or newer and a modern browser. No third-party Python packages are needed.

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

## Run tests

```bash
python3 -m unittest discover -s tests -v
```

Nine automated tests validate the sample schema and count, preserve known source values, verify the exact 20-record fixture and first 10 detail identifiers, check expected filter counts, exercise a 1,000-record responsiveness check, and confirm the local server serves the application and sample CSV.

## Use a local CSV

Required fields:

- `IPRD_REFERENCE`
- `COMP_LEGAL_NAME`

Recognized optional fields include `STANDARD`, `SPECIFICATION`, `PROJECT`, `DECLARATION_TYPE`, `3GPP_GENERATION`, `DECLARATION_DATE`, `PATENT_REFERENCE`, `LICENSING_COMMITMENT`, `STATUS`, and `NOTES`. Extra fields are preserved and displayed under Advanced Fields. This milestone accepts up to 1,000 data rows.

CSV files are processed locally in the browser and are not uploaded by the application. The included sample data is fictional and is not legal advice or a legal conclusion.

## Rubric evidence

- [`docs/RUBRIC_TRACEABILITY.md`](docs/RUBRIC_TRACEABILITY.md) maps the implementation to each milestone requirement.
- [`docs/VIDEO_SCRIPT.md`](docs/VIDEO_SCRIPT.md) provides a rubric-ordered script designed to stay below five minutes.
- [`docs/SETUP_AND_SUBMISSION.md`](docs/SETUP_AND_SUBMISSION.md) gives exact run, test, release, recording, and submission steps.
- [`docs/RELEASE_NOTES.md`](docs/RELEASE_NOTES.md) supplies the GitHub release notes.

## Create the Milestone #1 release

After committing and pushing the completed code:

```bash
bash release_milestone.sh v1.0.0
```

The script runs tests, pushes `main`, and creates the GitHub release using `docs/RELEASE_NOTES.md`. Do not place passwords, tokens, or private data in the repository. The existing `.gitignore` excludes common environment and secret files such as `.env`.
