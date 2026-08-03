"use strict";

async function exportFilteredResults() {
  if (state.filteredRecords.length === 0) return;

  setPill(elements.exportStatus, "Requesting CSV", null);
  elements.exportButton.disabled = true;
  try {
    const columns = state.headers.length > 0 ? state.headers : Object.keys(state.filteredRecords[0].raw);
    const records = state.filteredRecords.map((record) => record.raw);
    const { text, response, requestId } = await callTextService("csvExport", "/export", {
      filename: "filtered_3gpp_etsi_declarations.csv",
      columns,
      records
    });

    const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = downloadUrl;
    anchor.download = filenameFromDisposition(response.headers.get("Content-Disposition"))
      || "filtered_3gpp_etsi_declarations.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(downloadUrl);

    setPill(
      elements.exportStatus,
      `${response.headers.get("X-Record-Count") || records.length} records exported`,
      true
    );
    elements.exportStatus.title = `Request ID ${requestId}`;
  } catch (error) {
    setPill(elements.exportStatus, "Export failed", false);
    window.alert(`CSV Export microservice error: ${getErrorMessage(error)}`);
  } finally {
    elements.exportButton.disabled = state.filteredRecords.length === 0;
  }
}

function filenameFromDisposition(value) {
  const match = String(value || "").match(/filename="?([^";]+)"?/i);
  return match ? match[1] : null;
}

async function openDetails(record, focusedElement) {
  state.selectedRecord = record;
  state.lastFocusedElement = focusedElement;
  elements.detailHeading.textContent = `Declaration details: ${displayValue(record.reference)}`;
  elements.breadcrumbCurrent.textContent = displayValue(record.reference);
  renderDetailList(elements.coreDetails, CORE_DETAIL_FIELDS.map(([label, key]) => [label, record[key]]));

  const coreHeaders = new Set(
    CORE_DETAIL_FIELDS.flatMap(([, key]) => FIELD_ALIASES[key] || []).map(normalizeHeader)
  );
  const advanced = record.headerOrder
    .filter((header) => !coreHeaders.has(normalizeHeader(header)))
    .map((header) => [header, record.raw[header]]);
  renderDetailList(elements.advancedDetailGrid, advanced);
  elements.advancedDetails.open = false;

  renderSelectedFieldHelp(record);
  showView("detail");
  elements.backToResultsButton.focus();
}

function renderSelectedFieldHelp(record) {
  const definition = state.fieldHelp && state.fieldHelp.definitions
    ? state.fieldHelp.definitions.SPECIFICATION
    : "Field guidance is unavailable.";
  const sourceKey = String(record.sourceCategory || record.declarationType || "").toUpperCase();
  const sourceWarning = state.fieldHelp && state.fieldHelp.sourceWarnings
    ? state.fieldHelp.sourceWarnings[sourceKey]
    : null;
  elements.selectedFieldHelp.innerHTML = `
    <span class="pool-badge big-pool">Field Help response</span>
    <p><strong>Specification:</strong> ${escapeHtml(definition)}</p>
    ${sourceWarning ? `<p><strong>${escapeHtml(sourceKey)} warning:</strong> ${escapeHtml(sourceWarning)}</p>` : ""}`;
}

function renderDetailList(container, entries) {
  container.replaceChildren();
  entries.forEach(([label, value]) => {
    const wrapper = document.createElement("div");
    const term = document.createElement("dt");
    term.textContent = label;
    const definition = document.createElement("dd");
    definition.textContent = displayValue(value);
    wrapper.append(term, definition);
    container.appendChild(wrapper);
  });
}

function returnToResults() {
  showView("search");
  if (state.lastFocusedElement && document.contains(state.lastFocusedElement)) {
    state.lastFocusedElement.focus();
  } else {
    elements.searchInput.focus();
  }
}

function showView(viewName) {
  elements.importView.hidden = viewName !== "import";
  elements.searchView.hidden = viewName !== "search";
  elements.detailView.hidden = viewName !== "detail";

  [elements.stepImport, elements.stepSearch, elements.stepReview].forEach((step) => {
    step.classList.remove("active");
    step.removeAttribute("aria-current");
  });

  const activeStep = viewName === "import"
    ? elements.stepImport
    : viewName === "search"
      ? elements.stepSearch
      : elements.stepReview;
  activeStep.classList.add("active");
  activeStep.setAttribute("aria-current", "step");
  elements["main-content"].focus();
}

function handleGlobalKeydown(event) {
  if (event.key !== "Escape") return;
  if (!elements.confirmDialog.hidden) {
    cancelDatasetReplacement();
  } else if (!elements.integrationPanel.hidden) {
    closeIntegrationPanel();
  } else if (!elements.globalHelp.hidden) {
    closeGlobalHelp();
  } else if (!elements.detailView.hidden) {
    returnToResults();
  }
}

function setImportStatus(message) {
  elements.importStatus.textContent = message;
}

function showImportError(message) {
  elements.importError.textContent = message;
  elements.importError.hidden = false;
  elements.resumeSearchRow.hidden = state.records.length === 0;
}

function clearImportMessage() {
  elements.importError.hidden = true;
  elements.importError.textContent = "";
}

function setPill(element, text, success) {
  element.textContent = text;
  element.classList.remove("checking", "online", "offline");
  if (success === true) element.classList.add("online");
  else if (success === false) element.classList.add("offline");
  else element.classList.add("checking");
}

function displayValue(value) {
  return String(value || "").trim() || "Not provided";
}

function formatMilliseconds(value) {
  return `${Math.max(0, value).toFixed(value >= 100 ? 0 : 1)} ms`;
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value);
}
