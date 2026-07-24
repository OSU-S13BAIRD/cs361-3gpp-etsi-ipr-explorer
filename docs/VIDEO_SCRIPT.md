# Milestone #1 Video Script (Target: 4:15–4:45)

Record the application and browser at a readable zoom. Keep the repository/release tab open before recording so transitions are quick.

## 0:00–0:15 — Introduction

**Show:** Import view and the full application title.

**Say:**

> I am Samuel Baird. This is Milestone Number 1 for my 3GPP ETSI IPR Submission Explorer. It is a local Main Program that imports, searches, filters, and displays fictional ETSI-style declaration data. I will follow the rubric order: three user stories, interaction and completeness, all eight Inclusivity Heuristics, three quality attributes, and the GitHub release.

## 0:15–1:35 — Three completed user stories

### US2 — Import ETSI Export File

**Show:** Benefit/cost text, then click **Use Sample Data**.

**Say:**

> User Story 1 is Import ETSI Export File. Given no dataset is loaded, when I select Use Sample Data, then the application loads the sample and displays its 15-record count.

**Show:** Return to Import, select Use Sample Data again so the replacement dialog opens, then click **Cancel**.

> Given a dataset is already loaded, when I try to replace it, then I receive a warning and can cancel without changing the current data. The local-file path also validates CSV type and the required IPRD_REFERENCE and COMP_LEGAL_NAME fields before replacing data.

### US4 — Search and Filter Declarations

**Show:** Search for `Nokia`, then set Declaration type = `Specific` and 3GPP generation = `5G`; apply filters. Show count/timing. Click **Clear Filters**. Search a nonsense term to show No Results; click Browse All.

**Say:**

> User Story 2 is Search and Filter Declarations. Given data is loaded, when I search for Nokia, matching rows and the result count are shown. When I apply the Specific and 5G filters, only records matching both filters remain. Clear Filters restores all 15 records. A search with no match displays a clear No Results message and recovery buttons.

### US6 — View Declaration Details

**Show:** Click View Details on IPR-2026-001, expand advanced fields, then Back to Results.

**Say:**

> User Story 3 is View Declaration Details. Given results are displayed, when I select View Details, the complete selected record opens. Advanced fields can be expanded or collapsed. Back to Results preserves the prior search and filter state, and missing values are displayed as Not provided.

## 1:35–1:50 — Working interaction and complete scope

**Show:** Briefly interact with search, dropdown, Undo Last Action, density toggle, and row selection.

**Say:**

> The implemented milestone has no partially completed controls. The file input, sample loader, search, filters, clear, undo, table-density control, row selection, advanced details, and navigation controls all have working effects.

## 1:50–3:25 — Inclusivity Heuristics 1 through 8

**IH1 — Show benefit text on Import and Detail.**

> IH1 is reflected by benefit statements that explain why users may want to load, search, and review records.

**IH2 — Show cost/limits and legal warning.**

> IH2 is reflected by the explicit costs and limits: no fee, local processing, a 1,000-record milestone limit, expected time dependence, and the warning that the data is not a legal conclusion.

**IH3 — Expand/collapse global Help, Field Help, and Advanced Fields; toggle table columns.**

> IH3 lets users control information through optional help, collapsible advanced details, and a table-density toggle.

**IH4 — Point to file picker, search bar, filters, table, breadcrumb.**

> IH4 keeps familiar controls available: a standard file picker, search field, dropdown filters, result table, buttons, and breadcrumb.

**IH5 — Demonstrate Undo Last Action and Back to Results.**

> IH5 provides undo and backtracking through Undo Last Action, Clear Filters, Back to Import, Back to Results, breadcrumbs, and the Escape key.

**IH6 — Point to stepper and numbered workflow/checklist.**

> IH6 provides an explicit path using the persistent Load, Search, Review stepper, the three-step workflow, and the detail review checklist.

**IH7 — Show sample versus file choices, mention Enter versus Search and row versus View Details.**

> IH7 provides multiple approaches: sample or local file, Enter or the Search button, and row, keyboard, or View Details to open a declaration.

**IH8 — Show replacement confirmation and read-only reminder.**

> IH8 helps users tinker mindfully through file validation, the replacement confirmation, the 1,000-record limit, a read-only filtering reminder, and the legal interpretation warning.

## 3:25–4:15 — Three quality attributes

### Inclusivity

**Show:** Keep the app visible.

> My Inclusivity non-functional requirement is that every Inclusivity Heuristic is reflected. I just demonstrated all eight in the UI.

### Accuracy / Data Integrity

**Show:** Terminal with `python3 -m unittest discover -s tests -v` completed successfully. Return to a detail view with a missing patent reference showing Not provided.

> My Accuracy and Data Integrity requirement is that required fields are validated before replacement, filters are read-only, source values are not silently changed, known sample counts are testable, and missing values display as Not provided. These automated tests pass, and this detail record demonstrates the missing-value behavior.

### Responsiveness

**Show:** Load/filter timing text in the app and the passing 1,000-record performance test in Terminal.

> My Responsiveness requirement is loading up to 1,000 records within three seconds and search, filtering, and detail actions within one second on my development machine. The UI shows measured times in milliseconds, and the automated 1,000-record filter test passes under one second.

## 4:15–4:35 — GitHub release

**Show:** GitHub Releases page with `v1.0.0`, release title, source code links, and release notes.

**Say:**

> Finally, this is my GitHub release for Milestone Number 1, version 1.0.0. The release contains the code and documents the three completed stories and quality attributes.

## 4:35–4:40 — End

> This concludes my Milestone Number 1 demonstration.
