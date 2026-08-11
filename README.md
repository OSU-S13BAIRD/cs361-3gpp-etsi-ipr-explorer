# 3GPP ETSI IPR Submission Explorer

A local browser-based application that helps standards and intellectual-property professionals load, validate, search, review, and export fictional ETSI-style declaration records.

## Integrated architecture

The application runs as five independent processes and communicates through HTTP requests and responses:

| Program | Pool | Port | Feature |
|---|---|---:|---|
| 3GPP ETSI IPR Submission Explorer | Main Program | 8000 | User interface and declaration-review workflow |
| ETSI Source Catalog | Small Pool | 8101 | Source options and source-selection guidance |
| Dataset Validator & Summary | Big Pool | 8102 | Required-field validation and dataset metrics |
| Field Help & Source Warnings | Big Pool | 8103 | Field definitions and responsible-use warnings |
| CSV Export | Big Pool | 8104 | Downloadable CSV generation |

The Main Program does not import or directly call the microservice code. The browser client in `web/app_core.js`, `web/app_data.js`, and `web/app_views.js` uses `fetch()` to send requests to the independently running service endpoints.

## Run the complete system

Requirements: Python 3.10 or newer, Bash, `curl`, and a modern browser. No third-party Python packages are required.

The simplest command starts the Main Program and all four microservices automatically:

```bash
python3 app.py
```

The compatibility shortcut does the same thing:

```bash
bash run_app.sh
```

For the final demonstration, use the process launcher so the five PIDs are printed in a table:

```bash
bash run_integrated_project.sh start
```

For detached mode:

```bash
bash run_integrated_project.sh start --detach
bash run_integrated_project.sh status
```

Open `http://127.0.0.1:8000/` if the browser does not open automatically.

Stop all five processes:

```bash
bash run_integrated_project.sh stop
```

View logs:

```bash
bash run_integrated_project.sh logs
```

## Run tests

```bash
bash run_integrated_project.sh test
```

The integration tests verify all four service APIs, the Main Program configuration, the CSV response, the absence of direct microservice imports, and the five-program launcher.

## Data and privacy

- The included data is fictional.
- Local CSV records are sent only to microservices running on `127.0.0.1`.
- Search and filtering are read-only.
- Missing values are displayed as `Not provided`.
- Results are informational and are not legal conclusions.

## Integration documentation

`docs/INTEGRATION_GUIDE.md` documents the five-process architecture and the HTTP request/response contracts.
