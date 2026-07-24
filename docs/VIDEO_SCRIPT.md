# Milestone #1 Video Script (Target: 4:30–4:50)

Before recording, open three windows or tabs: the running application, a Terminal showing the passing tests, and the GitHub `v1.0.0` release page. Keep the browser at a readable zoom and move quickly between pre-positioned controls.

## 0:00–0:12 — Introduction

**Show:** The Import view with the full application title.

**Say:**

> I am Samuel Baird. This is Milestone Number 1 for my 3GPP ETSI IPR Submission Explorer. It is a local Main Program for importing, searching, filtering, and reviewing fictional ETSI-style declaration data. I will demonstrate three completed user stories, working interaction, all eight Inclusivity Heuristics, three quality attributes, and my GitHub release in rubric order.

## 0:12–1:48 — Three completed user stories and their functional acceptance criteria

### US2 — Import ETSI Export File (0:12–0:55)

**Show and do:**

1. Select **Use Sample Data** and pause on the `15 records loaded` message.
2. Select **Back to Import**.
3. Choose `data/test_20_records.csv`, select **Load File**, and show the replacement warning.
4. Select **Cancel** and point to the message that the current dataset remains loaded.
5. Select **Load File** again, choose **Replace Dataset**, and show that the valid 20-record file loads and opens Search Results.
6. Return to Import, choose `data/invalid_missing_required.csv`, select **Load File**, confirm replacement, and show the missing-required-field error. Select **Return to Current Results** and show that the 20-record dataset is still loaded.

**Say:**

> User Story 1 is Import ETSI Export File. Given no dataset is loaded, when I select Use Sample Data, then 15 records load and the count is displayed. Given I select the valid 20-record CSV with IPRD_REFERENCE and COMP_LEGAL_NAME, when I select Load File, then the file is validated, all 20 records load, and Search Results opens. Given data is already loaded, attempting replacement produces this warning and Cancel keeps the current data. Given a file is missing required fields, loading it produces a plain-language error and does not replace the previous dataset.

### US4 — Search and Filter Declarations (0:55–1:22)

**Show and do:**

1. Search for `Nokia` and point to the matching rows and result count.
2. Set **Declaration type** to `Specific` and **3GPP generation** to `5G`; select **Apply Filters**.
3. Select **Clear Filters** and show that all 20 records return.
4. Search for `zzzz-no-match`, show **No results found**, then select **Browse All Records**.

**Say:**

> User Story 2 is Search and Filter Declarations. Given data is loaded, when I search for Nokia, only supported-field matches and their count are shown. When I apply the Specific and 5G filters, only rows matching both remain. Clear Filters restores the full 20-record dataset. A search with no matches displays a No Results message with Clear Filters and Browse All recovery choices.

### US6 — View Declaration Details (1:22–1:48)

**Show and do:**

1. Search for `Nokia` again.
2. Open `IPR-2026-001` with **View Details** and point to reference, company, standard/specification, project, and 3GPP generation.
3. Expand and collapse **Show / Hide Advanced Fields**.
4. Select **Back to Results** and show that `Nokia` remains in the search field.
5. Open `IPR-2026-007`, expand advanced fields, and point to **Patent reference: Not provided**.

**Say:**

> User Story 3 is View Declaration Details. Given results are displayed, when I select View Details, then the selected record opens with its core fields. Show or Hide Advanced Fields changes the amount of information without changing the record. Back to Results preserves the prior search. When a source value is missing, the application displays Not provided instead of inventing data.

## 1:48–2:00 — Working interaction and complete implemented scope

**Show and do:** Briefly use **Undo Last Action**, the **Show more table columns** toggle, and click a result row directly.

**Say:**

> Every control included in this milestone has a working effect. I have interacted with the sample and file loaders, validation, search, filters, clear, no-results recovery, undo, table-density control, row and button detail access, advanced fields, and navigation. No partially completed feature is presented as part of this version.

## 2:00–3:30 — Inclusivity Heuristics 1 through 8

### IH1 — Explain benefits

**Show:** The green Benefit statement on Import and the benefit statement on Detail.

> IH1 is reflected by visible benefit statements explaining why users may want to search records and review a complete declaration.

### IH2 — Explain costs

**Show:** Cost and limits on Import and the legal-interpretation warning on Detail.

> IH2 states the costs and limits: no fee, local processing, file-size-dependent time, a 1,000-record milestone limit, and that results are informational rather than legal conclusions.

### IH3 — Let users gather or avoid information

**Show and do:** Open and close **Help and keyboard tips**, **Field Help**, advanced fields, and the table-column toggle.

> IH3 lets users choose how much information to encounter through optional help, collapsible panels, advanced fields, and the table-density control.

### IH4 — Keep familiar features available

**Show:** File picker, search field, dropdown filters, table, buttons, and breadcrumb.

> IH4 uses familiar interface patterns, including a file picker, search bar, dropdown filters, results table, standard buttons, and breadcrumb navigation.

### IH5 — Undo, redo, and backtracking

**Show and do:** Select **Undo Last Action**, then point to **Clear Filters**, **Back to Import**, **Back to Results**, and the breadcrumb.

> IH5 provides recovery through Undo Last Action, Clear Filters, Back controls, breadcrumbs, Cancel, and the Escape key.

### IH6 — Explicit path through the task

**Show:** The Load Data, Search and Filter, Review Details stepper; then the three-step workflow and review checklist.

> IH6 provides an explicit path through the persistent three-step progress indicator, the startup workflow, and the numbered detail-review checklist.

### IH7 — Different approaches

**Show:** Sample and local-file options; point to Search button and search field; point to row and View Details.

> IH7 offers alternatives: sample data or a local file, Enter or the Search button, and a result row, keyboard, or View Details button to open a declaration.

### IH8 — Encourage mindful tinkering

**Show:** Replacement confirmation, required-field error, read-only reminder, and legal warning.

> IH8 helps users avoid mistakes through required-field validation, the replacement confirmation, the 1,000-record limit, a reminder that filters are read-only, and the warning against treating the data as a legal conclusion.

## 3:30–4:18 — Three quality attributes

### Inclusivity

**Show:** Keep the application visible.

> My Inclusivity non-functional requirement is that every Inclusivity Heuristic is visible and usable. I just demonstrated all eight.

### Accuracy / Data Integrity

**Show:** The Terminal with `python3 -m unittest discover -s tests -v` showing nine passing tests, then the invalid-file error and a Not provided field if still visible.

> My Accuracy and Data Integrity requirement is that required fields are validated before replacement, source values are preserved, known filter counts are testable, filtering is read-only, and missing data appears as Not provided. All nine automated tests pass, and the UI demonstrations show both rejected invalid input and safe missing-value handling.

### Responsiveness

**Show:** The application's millisecond load or filter timing and the passing `test_filtering_one_thousand_records_is_under_one_second` line.

> My Responsiveness requirement is that files up to 1,000 rows load within three seconds and search, filter, and detail actions complete within one second on my development machine. The application reports measured times in milliseconds, and the automated 1,000-record performance test passes under one second.

## 4:18–4:38 — GitHub release

**Show:** The GitHub Releases page with version `v1.0.0`, the release title, release notes, and Source code links.

**Say:**

> Finally, this is my GitHub release for Milestone Number 1, version 1.0.0. It contains the committed source code and release notes identifying the completed user stories and quality attributes.

## 4:38–4:43 — End

> This concludes my Milestone Number 1 demonstration.
