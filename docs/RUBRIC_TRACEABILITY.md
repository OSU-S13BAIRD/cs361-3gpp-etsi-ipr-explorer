# Milestone #1 Rubric Traceability

## Completed user stories

### US2 — Import ETSI Export File

**Acceptance criteria demonstrated**

1. From the Import view, **Use Sample Data** loads 15 records and shows the count.
2. The included `data/test_20_records.csv` contains `IPRD_REFERENCE` and `COMP_LEGAL_NAME`, loads exactly 20 records, preserves source values, and opens the Search view.
3. Attempting to load another dataset opens a replacement confirmation with a Cancel option.
4. Unsupported files or missing required fields produce a plain-language error while preserving the current dataset; Return to Current Results makes that preservation directly verifiable.

### US4 — Search and Filter Declarations

**Acceptance criteria demonstrated**

1. Entering a term and selecting **Search** shows matching records and a count.
2. Selecting declaration type and 3GPP generation and applying filters shows exact matches.
3. **Clear Filters** restores the entire currently loaded dataset: 15 sample records or 20 test-file records.
4. A no-match search shows recovery actions: **Clear Filters** and **Browse All Records**.

### US6 — View Declaration Details

**Acceptance criteria demonstrated**

1. A result opens by clicking its row, pressing Enter on the focused row, or selecting **View Details**.
2. **Back to Results** restores the previous search and filters.
3. **Show / Hide Advanced Fields** controls the amount of information shown.
4. Missing fields are rendered as **Not provided**.

## Inclusivity Heuristics

| Heuristic | UI evidence |
|---|---|
| IH#1 Explain benefits | Benefit statements on Import and Detail views explain why loading, searching, and reviewing records are useful. |
| IH#2 Explain costs | Cost/limit notices state privacy behavior, time/size limits, and that results are not legal conclusions. |
| IH#3 Gather/avoid information | Global help, Field Help, table-density toggle, and advanced details are optional and collapsible. |
| IH#4 Familiar features | File picker, search field, dropdown filters, table, breadcrumb, and standard buttons follow familiar web patterns. |
| IH#5 Undo/backtracking | Undo Last Action, Clear Filters, Back to Import, Back to Results, breadcrumb navigation, and Escape provide recovery. |
| IH#6 Explicit path | A numbered three-step workflow and persistent stepper explain the task sequence. |
| IH#7 Different approaches | Users can load sample or local data, search with Enter or a button, and open details through a row, keyboard, or View Details. |
| IH#8 Tinker mindfully | Required-field validation, row limit, replacement confirmation, read-only reminder, and legal/data warning prevent costly mistakes. |

## Quality attributes and testable non-functional requirements

### Inclusivity

**Requirement:** All eight Inclusivity Heuristics are visible and usable in the Main Program.

**Evidence:** Use the mapping above and demonstrate each cited UI element.

### Accuracy / Data Integrity

**Requirement:** Required fields are validated before replacement; every field in the 20-record test file is preserved exactly; at least the first 10 records have complete, unique detail identifiers; known filters produce expected records; and missing values display as “Not provided.”

**Evidence:** Run `python3 -m unittest discover -s tests -v`. Nine tests verify the schema, 15-record sample, exact values, 20-record fixture, first 10 detail identifiers, known filter counts, 1,000-record filtering, local server, and sample-file availability. Then demonstrate the valid 20-record load, rejected invalid file, `Specific + 5G` filter, and a record with an empty patent reference.

### Responsiveness

**Requirement:** Sample and test files up to 1,000 rows load within 3 seconds, searches/filters complete within 1 second, and detail views open within 1 second on the development machine.

**Evidence:** The UI prints measured load/filter times. The automated test also filters 1,000 synthesized records in under one second.
