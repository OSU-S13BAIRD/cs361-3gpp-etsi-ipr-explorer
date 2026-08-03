"use strict";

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
    await loadDatasetFromText(text, "Included fictional sample", started);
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
    await loadDatasetFromText(text, file.name, started);
  } catch (error) {
    showImportError(getErrorMessage(error));
  }
}

async function loadDatasetFromText(text, sourceName, started) {
  const parsed = parseCsvToRawRecords(text, sourceName);
  setPill(elements.validatorState, "Requesting validation", null);
  elements.validatorSummaryCard.hidden = false;

  try {
    const { payload } = await callJsonService("datasetValidator", "/validate", {
      method: "POST",
      body: {
        sourceName,
        headers: parsed.headers,
        records: parsed.rawRecords
      }
    });
    state.validatorResponse = payload;
    renderValidatorSummary(payload);
    setPill(elements.validatorState, "Validated", true);
    finishDatasetLoad(parsed.records, parsed.headers, sourceName, started, payload);
  } catch (error) {
    setPill(elements.validatorState, "Rejected", false);
    const message = error.payload && error.payload.message
      ? `${error.payload.message} The current dataset was not changed.`
      : `Dataset Validator unavailable: ${getErrorMessage(error)} The current dataset was not changed.`;
    showImportError(message);
  }
}

function parseCsvToRawRecords(text, sourceName) {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    throw new Error(`${sourceName} does not contain a header row and at least one data row.`);
  }

  const headers = rows[0].map((header) => header.trim());
  const dataRows = rows.slice(1).filter((row) => row.some((value) => value.trim() !== ""));
  if (dataRows.length === 0) throw new Error("The CSV contains no declaration records.");
  if (dataRows.length > MAX_RECORDS) {
    throw new Error(`The browser Main Program supports up to ${MAX_RECORDS.toLocaleString()} records. The selected file contains ${dataRows.length.toLocaleString()} records.`);
  }

  const rawRecords = dataRows.map((row) => {
    const raw = {};
    headers.forEach((header, columnIndex) => {
      raw[header] = row[columnIndex] ?? "";
    });
    return raw;
  });

  const records = rawRecords.map((raw, index) => createRecord(raw, headers, index));
  return { headers, rawRecords, records };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        index += 1;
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
  const normalizedAliases = aliases.map(normalizeHeader);
  const matchingKey = Object.keys(raw).find((key) => normalizedAliases.includes(normalizeHeader(key)));
  return matchingKey ? raw[matchingKey] : "";
}

function normalizeHeader(value) {
  return String(value).trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function renderValidatorSummary(payload) {
  elements.validatorSummary.textContent = payload.summary;
  const metrics = [
    ["Records", payload.recordCount],
    ["Columns", payload.columnCount],
    ["Unique declarants", payload.uniqueCompanyCount],
    ["Validator time", `${payload.elapsedMs} ms`]
  ];
  elements.validatorMetrics.replaceChildren();
  metrics.forEach(([label, value]) => {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`;
    elements.validatorMetrics.appendChild(wrapper);
  });
}

function finishDatasetLoad(records, headers, sourceName, started, validatorPayload) {
  const elapsed = performance.now() - started;
  state.records = records;
  state.filteredRecords = [...records];
  state.sourceName = sourceName;
  state.headers = headers;
  state.filters = defaultFilters();
  state.history = [];
  state.selectedRecord = null;
  clearImportMessage();
  populateFilterOptions();
  syncControlsFromFilters();
  updateUndoButton();
  setImportStatus(`${records.length.toLocaleString()} records loaded from ${sourceName} in ${formatMilliseconds(elapsed)}.`);
  elements.resumeSearchRow.hidden = false;
  elements.datasetSummary.textContent = `${validatorPayload.summary} Source: ${sourceName}.`;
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
  const searchableKeys = [
    "reference", "company", "standard", "specification", "project",
    "declarationType", "generation", "patentReference", "status", "notes"
  ];

  state.filteredRecords = state.records.filter((record) => {
    const queryMatch = !query || searchableKeys.some(
      (key) => String(record[key] || "").toLocaleLowerCase().includes(query)
    );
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
  elements.exportButton.disabled = !hasResults;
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
}

function updateUndoButton() {
  elements.undoButton.disabled = state.history.length === 0;
}

function syncControlsFromFilters() {
  elements.searchInput.value = state.filters.query;
  elements.companyFilter.value = state.filters.company;
  elements.typeFilter.value = state.filters.declarationType;
  elements.generationFilter.value = state.filters.generation;
  elements.projectFilter.value = state.filters.project;
}

function filtersEqual(left, right) {
  return Object.keys(defaultFilters()).every((key) => left[key] === right[key]);
}
