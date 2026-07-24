"use strict";

const MAX_RECORDS = 1000;
const REQUIRED_FIELDS = ["IPRD_REFERENCE", "COMP_LEGAL_NAME"];

const FIELD_ALIASES = {
  reference: ["IPRD_REFERENCE", "DECLARATION_REFERENCE", "DECLARATION REFERENCE", "REFERENCE", "DECLARATION_ID"],
  company: ["COMP_LEGAL_NAME", "COMPANY", "DECLARANT", "COMPANY_NAME"],
  standard: ["STANDARD", "STANDARD_NAME"],
  specification: ["SPECIFICATION", "SPEC", "SPECIFICATION_NUMBER"],
  project: ["PROJECT", "ETSI_PROJECT"],
  declarationType: ["DECLARATION_TYPE", "DECLARATION TYPE", "TYPE"],
  generation: ["3GPP_GENERATION", "3GPP GENERATION", "3GPP", "GENERATION"],
  declarationDate: ["DECLARATION_DATE", "DECLARATION DATE", "DATE"],
  patentReference: ["PATENT_REFERENCE", "PATENT REFERENCE", "PATENT"],
  licensingCommitment: ["LICENSING_COMMITMENT", "LICENSING COMMITMENT", "COMMITMENT"],
  status: ["STATUS"],
  notes: ["NOTES", "COMMENTS"]
};

const CORE_DETAIL_FIELDS = [
  ["Declaration reference", "reference"],
  ["Declarant company", "company"],
  ["Standard", "standard"],
  ["Specification", "specification"],
  ["Project", "project"],
  ["Declaration type", "declarationType"],
  ["3GPP generation", "generation"],
  ["Declaration date", "declarationDate"]
];

const state = {
  records: [],
  filteredRecords: [],
  sourceName: "",
  filters: defaultFilters(),
  history: [],
  selectedRecord: null,
  pendingLoader: null,
  lastFocusedElement: null
};

const elements = {};

document.addEventListener("DOMContentLoaded", initialize);

function initialize() {
  cacheElements();
  bindEvents();
  showView("import");
}

function cacheElements() {
  const ids = [
    "helpButton", "globalHelp", "closeHelpButton", "importView", "searchView", "detailView",
    "stepImport", "stepSearch", "stepReview", "importStatus", "importError", "sampleButton",
    "fileInput", "loadFileButton", "backToImportButton", "filterForm", "searchInput",
    "companyFilter", "typeFilter", "generationFilter", "projectFilter", "clearFiltersButton",
    "undoButton", "densityToggle", "resultCount", "timingStatus", "noResults",
    "emptyClearButton", "browseAllButton", "resultsTableWrapper", "resultsBody",
    "datasetSummary", "backToResultsButton", "breadcrumbImport", "breadcrumbResults",
    "breadcrumbCurrent", "detailHeading", "coreDetails", "advancedDetailGrid", "advancedDetails",
    "confirmDialog", "confirmReplaceButton", "cancelReplaceButton", "resumeSearchRow",
    "resumeSearchButton", "main-content"
  ];
  ids.forEach((id) => { elements[id] = document.getElementById(id); });
}

function bindEvents() {
  elements.helpButton.addEventListener("click", toggleGlobalHelp);
  elements.closeHelpButton.addEventListener("click", closeGlobalHelp);
  elements.sampleButton.addEventListener("click", () => requestDatasetReplacement(loadSampleData));
  elements.loadFileButton.addEventListener("click", () => requestDatasetReplacement(loadSelectedFile));
  elements.backToImportButton.addEventListener("click", () => showView("import"));
  elements.resumeSearchButton.addEventListener("click", () => showView("search"));
  elements.filterForm.addEventListener("submit", (event) => {
    event.preventDefault();
    applyFiltersFromControls(true);
  });
  elements.clearFiltersButton.addEventListener("click", () => clearFilters(true));
  elements.emptyClearButton.addEventListener("click", () => clearFilters(true));
  elements.browseAllButton.addEventListener("click", () => clearFilters(true));
  elements.undoButton.addEventListener("click", undoLastAction);
  elements.densityToggle.addEventListener("change", () => {
    document.body.classList.toggle("detailed-table", elements.densityToggle.checked);
  });
  elements.backToResultsButton.addEventListener("click", returnToResults);
  elements.breadcrumbResults.addEventListener("click", returnToResults);
  elements.breadcrumbImport.addEventListener("click", () => showView("import"));
  elements.confirmReplaceButton.addEventListener("click", confirmDatasetReplacement);
  elements.cancelReplaceButton.addEventListener("click", cancelDatasetReplacement);
  elements.confirmDialog.addEventListener("click", (event) => {
    if (event.target === elements.confirmDialog) cancelDatasetReplacement();
  });
  document.addEventListener("keydown", handleGlobalKeydown);
}

function defaultFilters() {
  return { query: "", company: "", declarationType: "", generation: "", project: "" };
}

function toggleGlobalHelp() {
  const willOpen = elements.globalHelp.hidden;
  elements.globalHelp.hidden = !willOpen;
  elements.helpButton.setAttribute("aria-expanded", String(willOpen));
  if (willOpen) elements.closeHelpButton.focus();
}

function closeGlobalHelp() {
  elements.globalHelp.hidden = true;
  elements.helpButton.setAttribute("aria-expanded", "false");
  elements.helpButton.focus();
}

function requestDatasetReplacement(loader) {
  clearImportMessage();
  if (state.records.length > 0) {
    state.pendingLoader = loader;
    elements.confirmDialog.hidden = false;
    elements.confirmReplaceButton.focus();
    return;
  }
  loader();
}

function confirmDatasetReplacement() {
  const loader = state.pendingLoader;
  closeConfirmDialog();
  if (loader) loader();
}

function cancelDatasetReplacement() {
  closeConfirmDialog();
  setImportStatus("Replacement canceled. The current dataset remains loaded.");
}

function closeConfirmDialog() {
  elements.confirmDialog.hidden = true;
  state.pendingLoader = null;
  elements.sampleButton.focus();
}

async function loadSampleData() {
  const started = performance.now();
  try {
    const response = await fetch("/data/sample_declarations.csv", { cache: "no-store" });
    if (!response.ok) throw new Error("The included sample file could not be read.");
    const text = await response.text();
    const parsed = parseAndValidateCsv(text, "sample_declarations.csv");
    finishDatasetLoad(parsed, "Included fictional sample", started);
  } catch (error) {
    showImportError(getErrorMessage(error));
  }
}

async function loadSelectedFile() {
  const file = elements.fileInput.files[0];
  if (!file) {
    showImportError("Choose a CSV file before selecting Load File.");
    return;
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    showImportError("Unsupported file type. Choose a file whose name ends in .csv.");
    return;
  }

  const started = performance.now();
  try {
    const text = await file.text();
    const parsed = parseAndValidateCsv(text, file.name);
    finishDatasetLoad(parsed, file.name, started);
  } catch (error) {
    showImportError(getErrorMessage(error));
  }
}

function parseAndValidateCsv(text, sourceName) {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new Error(`${sourceName} does not contain a header row and at least one data row.`);
  }

  const headers = rows[0].map((header) => header.trim());
  const normalizedHeaders = headers.map(normalizeHeader);
  const missingRequired = REQUIRED_FIELDS.filter((required) => !normalizedHeaders.includes(normalizeHeader(required)));
  if (missingRequired.length > 0) {
    throw new Error(`Missing required field${missingRequired.length > 1 ? "s" : ""}: ${missingRequired.join(", ")}. The current dataset was not changed.`);
  }

  const dataRows = rows.slice(1).filter((row) => row.some((value) => value.trim() !== ""));
  if (dataRows.length === 0) throw new Error("The CSV contains no declaration records.");
  if (dataRows.length > MAX_RECORDS) {
    throw new Error(`This milestone supports up to ${MAX_RECORDS.toLocaleString()} records. The selected file contains ${dataRows.length.toLocaleString()} records.`);
  }

  return dataRows.map((row, index) => {
    const raw = {};
    headers.forEach((header, columnIndex) => {
      raw[header] = row[columnIndex] ?? "";
    });
    return createRecord(raw, headers, index);
  });
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (inQuotes) throw new Error("The CSV has an unclosed quoted field.");
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

function createRecord(raw, headers, index) {
  const record = { id: index + 1, raw, headerOrder: headers };
  Object.entries(FIELD_ALIASES).forEach(([key, aliases]) => {
    record[key] = valueForAliases(raw, aliases);
  });
  return record;
}

function valueForAliases(raw, aliases) {
  const matchingKey = Object.keys(raw).find((key) => aliases.map(normalizeHeader).includes(normalizeHeader(key)));
  return matchingKey ? raw[matchingKey] : "";
}

function normalizeHeader(value) {
  return String(value).trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function finishDatasetLoad(records, sourceName, started) {
  const elapsed = performance.now() - started;
  state.records = records;
  state.filteredRecords = [...records];
  state.sourceName = sourceName;
  state.filters = defaultFilters();
  state.history = [];
  state.selectedRecord = null;
  clearImportMessage();
  populateFilterOptions();
  syncControlsFromFilters();
  updateUndoButton();
  setImportStatus(`${records.length.toLocaleString()} records loaded from ${sourceName} in ${formatMilliseconds(elapsed)}.`);
  elements.resumeSearchRow.hidden = false;
  elements.datasetSummary.textContent = `${records.length.toLocaleString()} records loaded from ${sourceName}. Required source fields were validated before the dataset replaced any previous data.`;
  renderResults(elapsed);
  showView("search");
}

function populateFilterOptions() {
  populateSelect(elements.companyFilter, uniqueValues("company"), "All companies");
  populateSelect(elements.typeFilter, uniqueValues("declarationType"), "All types");
  populateSelect(elements.generationFilter, uniqueValues("generation"), "All generations");
  populateSelect(elements.projectFilter, uniqueValues("project"), "All projects");
}

function uniqueValues(key) {
  return [...new Set(state.records.map((record) => record[key]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function populateSelect(select, values, allLabel) {
  select.replaceChildren(new Option(allLabel, ""));
  values.forEach((value) => select.add(new Option(value, value)));
}

function applyFiltersFromControls(recordHistory) {
  const nextFilters = {
    query: elements.searchInput.value.trim(),
    company: elements.companyFilter.value,
    declarationType: elements.typeFilter.value,
    generation: elements.generationFilter.value,
    project: elements.projectFilter.value
  };

  if (recordHistory && !filtersEqual(nextFilters, state.filters)) pushFilterHistory();
  state.filters = nextFilters;
  filterAndRender();
}

function filterAndRender() {
  const started = performance.now();
  const query = state.filters.query.toLocaleLowerCase();
  const searchableKeys = ["reference", "company", "standard", "specification", "project", "declarationType", "generation", "patentReference", "status", "notes"];

  state.filteredRecords = state.records.filter((record) => {
    const queryMatch = !query || searchableKeys.some((key) => String(record[key] || "").toLocaleLowerCase().includes(query));
    return queryMatch
      && (!state.filters.company || record.company === state.filters.company)
      && (!state.filters.declarationType || record.declarationType === state.filters.declarationType)
      && (!state.filters.generation || record.generation === state.filters.generation)
      && (!state.filters.project || record.project === state.filters.project);
  });

  renderResults(performance.now() - started);
  updateUndoButton();
}

function renderResults(elapsed) {
  elements.resultsBody.replaceChildren();
  const fragment = document.createDocumentFragment();

  state.filteredRecords.forEach((record) => {
    const row = document.createElement("tr");
    row.tabIndex = 0;
    row.setAttribute("aria-label", `Open details for ${displayValue(record.reference)} from ${displayValue(record.company)}`);
    row.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      openDetails(record, row);
    });
    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openDetails(record, row);
      }
    });

    row.appendChild(makeCell(displayValue(record.reference)));
    row.appendChild(makeCell(displayValue(record.company)));
    row.appendChild(makeCell(displayValue(record.standard || record.specification)));
    row.appendChild(makeCell(displayValue(record.generation)));
    row.appendChild(makeCell(displayValue(record.project), "optional-column"));
    row.appendChild(makeCell(displayValue(record.declarationType), "optional-column"));
    row.appendChild(makeCell(displayValue(record.declarationDate), "optional-column"));

    const actionCell = document.createElement("td");
    actionCell.className = "row-action";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = "View Details";
    button.addEventListener("click", () => openDetails(record, button));
    actionCell.appendChild(button);
    row.appendChild(actionCell);
    fragment.appendChild(row);
  });

  elements.resultsBody.appendChild(fragment);
  elements.resultCount.textContent = `${state.filteredRecords.length.toLocaleString()} of ${state.records.length.toLocaleString()} records shown`;
  elements.timingStatus.textContent = `Updated in ${formatMilliseconds(elapsed)}.`;
  const hasResults = state.filteredRecords.length > 0;
  elements.noResults.hidden = hasResults;
  elements.resultsTableWrapper.hidden = !hasResults;
}

function makeCell(text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function clearFilters(recordHistory) {
  const nextFilters = defaultFilters();
  if (recordHistory && !filtersEqual(nextFilters, state.filters)) pushFilterHistory();
  state.filters = nextFilters;
  syncControlsFromFilters();
  filterAndRender();
  elements.searchInput.focus();
}

function pushFilterHistory() {
  state.history.push({ ...state.filters });
  if (state.history.length > 20) state.history.shift();
}

function undoLastAction() {
  const previous = state.history.pop();
  if (!previous) return;
  state.filters = previous;
  syncControlsFromFilters();
  filterAndRender();
  elements.searchInput.focus();
}

function syncControlsFromFilters() {
  elements.searchInput.value = state.filters.query;
  elements.companyFilter.value = state.filters.company;
  elements.typeFilter.value = state.filters.declarationType;
  elements.generationFilter.value = state.filters.generation;
  elements.projectFilter.value = state.filters.project;
}

function updateUndoButton() {
  elements.undoButton.disabled = state.history.length === 0;
  elements.undoButton.textContent = state.history.length > 0 ? `Undo Last Action (${state.history.length})` : "Undo Last Action";
}

function filtersEqual(a, b) {
  return Object.keys(defaultFilters()).every((key) => a[key] === b[key]);
}

function openDetails(record, trigger) {
  state.selectedRecord = record;
  state.lastFocusedElement = trigger;
  elements.detailHeading.textContent = `Declaration ${displayValue(record.reference)}`;
  elements.breadcrumbCurrent.textContent = displayValue(record.reference);
  renderCoreDetails(record);
  renderAdvancedDetails(record);
  elements.advancedDetails.open = false;
  showView("detail");
}

function renderCoreDetails(record) {
  elements.coreDetails.replaceChildren();
  CORE_DETAIL_FIELDS.forEach(([label, key]) => {
    elements.coreDetails.appendChild(makeDetailItem(label, displayValue(record[key])));
  });
}

function renderAdvancedDetails(record) {
  elements.advancedDetailGrid.replaceChildren();
  const coreHeaderSet = new Set();
  CORE_DETAIL_FIELDS.forEach(([, key]) => {
    const aliases = FIELD_ALIASES[key] || [];
    aliases.forEach((alias) => coreHeaderSet.add(normalizeHeader(alias)));
  });

  const preferredAdvanced = [
    ["Patent reference", displayValue(record.patentReference)],
    ["Licensing commitment", displayValue(record.licensingCommitment)],
    ["Status", displayValue(record.status)],
    ["Notes", displayValue(record.notes)]
  ];
  preferredAdvanced.forEach(([label, value]) => elements.advancedDetailGrid.appendChild(makeDetailItem(label, value)));

  record.headerOrder.forEach((header) => {
    const normalized = normalizeHeader(header);
    const isKnownCore = coreHeaderSet.has(normalized);
    const isPreferredAdvanced = ["PATENT_REFERENCE", "LICENSING_COMMITMENT", "STATUS", "NOTES", "COMMENTS"].includes(normalized);
    if (!isKnownCore && !isPreferredAdvanced) {
      elements.advancedDetailGrid.appendChild(makeDetailItem(header, displayValue(record.raw[header])));
    }
  });
}

function makeDetailItem(label, value) {
  const wrapper = document.createElement("div");
  const term = document.createElement("dt");
  const description = document.createElement("dd");
  term.textContent = label;
  description.textContent = value;
  wrapper.append(term, description);
  return wrapper;
}

function returnToResults() {
  showView("search");
  const focusTarget = state.lastFocusedElement;
  if (focusTarget && document.contains(focusTarget)) {
    window.setTimeout(() => focusTarget.focus(), 0);
  }
}

function showView(viewName) {
  elements.importView.hidden = viewName !== "import";
  elements.searchView.hidden = viewName !== "search";
  elements.detailView.hidden = viewName !== "detail";

  elements.stepImport.classList.toggle("active", viewName === "import");
  elements.stepSearch.classList.toggle("active", viewName === "search");
  elements.stepReview.classList.toggle("active", viewName === "detail");
  [elements.stepImport, elements.stepSearch, elements.stepReview].forEach((step) => step.removeAttribute("aria-current"));
  const activeStep = viewName === "import" ? elements.stepImport : viewName === "search" ? elements.stepSearch : elements.stepReview;
  activeStep.setAttribute("aria-current", "step");

  elements["main-content"].focus();
}

function handleGlobalKeydown(event) {
  if (event.key === "Escape") {
    if (!elements.confirmDialog.hidden) {
      cancelDatasetReplacement();
    } else if (!elements.globalHelp.hidden) {
      closeGlobalHelp();
    } else if (!elements.detailView.hidden) {
      returnToResults();
    }
  }
}

function displayValue(value) {
  const text = String(value ?? "");
  return text.trim() === "" ? "Not provided" : text;
}

function formatMilliseconds(value) {
  return `${Math.max(0, value).toFixed(1)} ms`;
}

function setImportStatus(message) {
  elements.importStatus.textContent = message;
}

function showImportError(message) {
  elements.importError.textContent = message;
  elements.importError.hidden = false;
}

function clearImportMessage() {
  elements.importError.hidden = true;
  elements.importError.textContent = "";
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : "The dataset could not be loaded.";
}
