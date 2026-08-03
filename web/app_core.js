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
  notes: ["NOTES", "COMMENTS"],
  sourceCategory: ["SOURCE_CATEGORY", "SOURCE CATEGORY"]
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
  headers: [],
  filters: defaultFilters(),
  history: [],
  selectedRecord: null,
  pendingLoader: null,
  lastFocusedElement: null,
  serviceConfig: {},
  serviceHealth: {},
  fieldHelp: null,
  sourceCatalog: null,
  validatorResponse: null,
  integrationLog: []
};

const elements = {};
document.addEventListener("DOMContentLoaded", initialize);

async function initialize() {
  cacheElements();
  bindEvents();
  showView("import");
  await loadRuntimeConfig();
  await Promise.all([
    refreshAllServiceHealth(),
    loadSourceCatalog(),
    loadFieldHelp()
  ]);
}

function cacheElements() {
  const ids = [
    "helpButton", "globalHelp", "closeHelpButton", "integrationButton", "integrationPanel",
    "closeIntegrationButton", "refreshIntegrationButton", "serviceStatusGrid", "integrationLog",
    "importView", "searchView", "detailView", "stepImport", "stepSearch", "stepReview",
    "sourceCatalogState", "sourceOptions", "fieldHelpState", "fieldHelpContent", "importStatus",
    "importError", "resumeSearchRow", "resumeSearchButton", "sampleButton", "fileInput",
    "loadFileButton", "validatorSummaryCard", "validatorState", "validatorSummary",
    "validatorMetrics", "backToImportButton", "filterForm", "searchInput", "companyFilter",
    "typeFilter", "generationFilter", "projectFilter", "clearFiltersButton", "undoButton",
    "densityToggle", "exportButton", "exportStatus", "resultCount", "timingStatus", "noResults",
    "emptyClearButton", "browseAllButton", "resultsTableWrapper", "resultsBody", "datasetSummary",
    "backToResultsButton", "breadcrumbImport", "breadcrumbResults", "breadcrumbCurrent",
    "detailHeading", "coreDetails", "advancedDetailGrid", "advancedDetails", "selectedFieldHelp",
    "confirmDialog", "confirmReplaceButton", "cancelReplaceButton", "main-content"
  ];
  ids.forEach((id) => { elements[id] = document.getElementById(id); });
}

function bindEvents() {
  elements.helpButton.addEventListener("click", toggleGlobalHelp);
  elements.closeHelpButton.addEventListener("click", closeGlobalHelp);
  elements.integrationButton.addEventListener("click", toggleIntegrationPanel);
  elements.closeIntegrationButton.addEventListener("click", closeIntegrationPanel);
  elements.refreshIntegrationButton.addEventListener("click", refreshAllServiceHealth);
  elements.sampleButton.addEventListener("click", () => requestDatasetReplacement(loadSampleData));
  elements.loadFileButton.addEventListener("click", () => requestDatasetReplacement(loadSelectedFile));
  elements.resumeSearchButton.addEventListener("click", () => showView("search"));
  elements.backToImportButton.addEventListener("click", () => showView("import"));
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
  elements.exportButton.addEventListener("click", exportFilteredResults);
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

async function loadRuntimeConfig() {
  const response = await fetch("/api/config", { cache: "no-store" });
  if (!response.ok) throw new Error("Main Program configuration could not be loaded.");
  const payload = await response.json();
  state.serviceConfig = payload.services;
  renderServiceStatus();
}

async function callJsonService(serviceKey, path, options = {}) {
  const service = state.serviceConfig[serviceKey];
  if (!service) throw new Error(`No configuration is available for ${serviceKey}.`);

  const method = options.method || "GET";
  const requestId = `${serviceKey}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const url = `${service.baseUrl}${path}`;
  const started = performance.now();
  const fetchOptions = {
    method,
    cache: "no-store",
    headers: {
      "X-Request-ID": requestId,
      ...(options.body ? { "Content-Type": "application/json" } : {})
    }
  };
  if (options.body) fetchOptions.body = JSON.stringify(options.body);

  addIntegrationLog(serviceKey, method, path, "request", requestId, null);

  try {
    const response = await fetch(url, fetchOptions);
    const contentType = response.headers.get("Content-Type") || "";
    const payload = contentType.includes("application/json")
      ? await response.json()
      : await response.text();
    const elapsed = performance.now() - started;
    addIntegrationLog(serviceKey, method, path, response.ok ? "response" : "error", requestId, {
      status: response.status,
      elapsedMs: Number(elapsed.toFixed(2)),
      summary: summarizePayload(payload)
    });
    if (!response.ok) {
      const message = typeof payload === "object" && payload && payload.error
        ? payload.error
        : `Service returned HTTP ${response.status}.`;
      const error = new Error(message);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }
    return { payload, response, requestId, elapsed };
  } catch (error) {
    if (!error.status) {
      addIntegrationLog(serviceKey, method, path, "error", requestId, {
        summary: getErrorMessage(error)
      });
    }
    throw error;
  }
}

async function callTextService(serviceKey, path, body) {
  const service = state.serviceConfig[serviceKey];
  if (!service) throw new Error(`No configuration is available for ${serviceKey}.`);

  const requestId = `${serviceKey}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  const url = `${service.baseUrl}${path}`;
  const started = performance.now();
  addIntegrationLog(serviceKey, "POST", path, "request", requestId, null);

  try {
    const response = await fetch(url, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "X-Request-ID": requestId
      },
      body: JSON.stringify(body)
    });
    const text = await response.text();
    const elapsed = performance.now() - started;
    addIntegrationLog(serviceKey, "POST", path, response.ok ? "response" : "error", requestId, {
      status: response.status,
      elapsedMs: Number(elapsed.toFixed(2)),
      summary: response.ok ? `${response.headers.get("X-Record-Count") || "0"} CSV records returned` : text.slice(0, 140)
    });
    if (!response.ok) throw new Error(text || `Service returned HTTP ${response.status}.`);
    return { text, response, requestId, elapsed };
  } catch (error) {
    addIntegrationLog(serviceKey, "POST", path, "error", requestId, {
      summary: getErrorMessage(error)
    });
    throw error;
  }
}

function summarizePayload(payload) {
  if (typeof payload === "string") return payload.slice(0, 120);
  if (!payload || typeof payload !== "object") return String(payload);
  if (payload.summary) return payload.summary;
  if (payload.sources) return `${payload.sources.length} source options returned`;
  if (payload.definitions) return `${Object.keys(payload.definitions).length} field definitions returned`;
  if (payload.status) return `${payload.status}; PID ${payload.pid ?? "not provided"}`;
  return Object.keys(payload).slice(0, 6).join(", ");
}

function addIntegrationLog(serviceKey, method, path, kind, requestId, detail) {
  const service = state.serviceConfig[serviceKey] || { name: serviceKey, pool: "" };
  state.integrationLog.unshift({
    timestamp: new Date().toLocaleTimeString(),
    serviceKey,
    serviceName: service.name,
    pool: service.pool,
    method,
    path,
    kind,
    requestId,
    detail
  });
  state.integrationLog = state.integrationLog.slice(0, 30);
  renderIntegrationLog();
}

function renderIntegrationLog() {
  elements.integrationLog.replaceChildren();
  state.integrationLog.forEach((entry) => {
    const item = document.createElement("li");
    item.className = entry.kind === "error" ? "log-error" : entry.kind === "response" ? "log-success" : "";
    const detail = entry.detail
      ? ` — HTTP ${entry.detail.status ?? "n/a"}, ${entry.detail.elapsedMs ?? "n/a"} ms, ${entry.detail.summary ?? ""}`
      : "";
    item.innerHTML = `<span class="log-method">${escapeHtml(entry.method)} ${escapeHtml(entry.path)}</span> · ${escapeHtml(entry.serviceName)} (${escapeHtml(entry.pool)}) · ${escapeHtml(entry.kind)} · request ${escapeHtml(entry.requestId)}${escapeHtml(detail)}`;
    elements.integrationLog.appendChild(item);
  });
}

async function refreshAllServiceHealth() {
  const keys = Object.keys(state.serviceConfig);
  await Promise.all(keys.map(refreshServiceHealth));
  renderServiceStatus();
}

async function refreshServiceHealth(serviceKey) {
  try {
    const { payload, elapsed } = await callJsonService(serviceKey, "/health");
    state.serviceHealth[serviceKey] = {
      online: true,
      pid: payload.pid,
      status: payload.status,
      elapsedMs: Number(elapsed.toFixed(2)),
      requestId: payload.requestId
    };
  } catch (error) {
    state.serviceHealth[serviceKey] = {
      online: false,
      error: getErrorMessage(error)
    };
  }
  renderServiceStatus();
}

function renderServiceStatus() {
  if (!elements.serviceStatusGrid) return;
  elements.serviceStatusGrid.replaceChildren();

  Object.entries(state.serviceConfig).forEach(([key, service]) => {
    const health = state.serviceHealth[key] || {};
    const card = document.createElement("article");
    card.className = "service-card";
    const stateLabel = health.online ? "Online" : health.error ? "Offline" : "Checking";
    const stateClass = health.online ? "online" : health.error ? "offline" : "checking";
    card.innerHTML = `
      <span class="pool-badge ${service.pool === "Small Pool" ? "small-pool" : "big-pool"}">${escapeHtml(service.pool)}</span>
      <h3>${escapeHtml(service.name)}</h3>
      <span class="service-pill ${stateClass}">${stateLabel}</span>
      <dl>
        <dt>Process ID</dt><dd>${escapeHtml(health.pid ?? "Waiting")}</dd>
        <dt>Endpoint</dt><dd>${escapeHtml(service.baseUrl)}</dd>
        <dt>Feature</dt><dd>${escapeHtml(service.feature)}</dd>
        <dt>Health response</dt><dd>${health.online ? `${escapeHtml(health.elapsedMs)} ms` : escapeHtml(health.error ?? "Pending")}</dd>
      </dl>`;
    elements.serviceStatusGrid.appendChild(card);
  });

  const catalogHealth = state.serviceHealth.sourceCatalog;
  if (catalogHealth) setPill(elements.sourceCatalogState, catalogHealth.online ? "Online" : "Offline", catalogHealth.online);
  const helpHealth = state.serviceHealth.fieldHelp;
  if (helpHealth) setPill(elements.fieldHelpState, helpHealth.online ? "Online" : "Offline", helpHealth.online);
}

async function loadSourceCatalog() {
  try {
    const { payload } = await callJsonService("sourceCatalog", "/sources");
    state.sourceCatalog = payload;
    renderSourceCatalog(payload.sources);
    setPill(elements.sourceCatalogState, "Online", true);
  } catch (error) {
    elements.sourceOptions.innerHTML = `<p class="error-message">Source Catalog unavailable: ${escapeHtml(getErrorMessage(error))}</p>`;
    setPill(elements.sourceCatalogState, "Offline", false);
  }
}

function renderSourceCatalog(sources) {
  elements.sourceOptions.replaceChildren();
  sources.forEach((source) => {
    const card = document.createElement("article");
    card.className = "source-card";
    card.innerHTML = `
      <span class="pool-badge small-pool">${escapeHtml(source.category)}</span>
      <h3>${escapeHtml(source.name)}</h3>
      <p>${escapeHtml(source.description)}</p>
      <p class="microcopy"><strong>Cost:</strong> ${escapeHtml(source.cost)}</p>`;

    const actionButton = document.createElement("button");
    actionButton.type = "button";
    actionButton.className = source.id === "sample" ? "primary-button" : "secondary-button";
    actionButton.textContent = source.action;
    actionButton.addEventListener("click", () => selectCatalogSource(source.id));
    card.appendChild(actionButton);
    elements.sourceOptions.appendChild(card);
  });
}

async function selectCatalogSource(sourceId) {
  try {
    const { payload } = await callJsonService("sourceCatalog", "/resolve", {
      method: "POST",
      body: { sourceId }
    });
    const source = payload.source;
    setImportStatus(`Source Catalog selected: ${source.name}.`);
    if (source.id === "sample") {
      requestDatasetReplacement(loadSampleData);
    } else if (source.url) {
      window.open(source.url, "_blank", "noopener,noreferrer");
    }
  } catch (error) {
    showImportError(`Source Catalog error: ${getErrorMessage(error)}`);
  }
}

async function loadFieldHelp() {
  try {
    const { payload } = await callJsonService("fieldHelp", "/fields");
    state.fieldHelp = payload;
    renderFieldHelp(payload);
    setPill(elements.fieldHelpState, "Online", true);
  } catch (error) {
    elements.fieldHelpContent.innerHTML = `<p class="error-message">Field Help unavailable: ${escapeHtml(getErrorMessage(error))}</p>`;
    setPill(elements.fieldHelpState, "Offline", false);
  }
}

function renderFieldHelp(payload) {
  const definitionItems = Object.entries(payload.definitions).map(([field, definition]) => (
    `<div><dt>${escapeHtml(field)}</dt><dd>${escapeHtml(definition)}</dd></div>`
  )).join("");
  const warnings = payload.generalWarnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join("");
  elements.fieldHelpContent.innerHTML = `
    <dl class="definition-list">${definitionItems}</dl>
    <h4>Responsible-use warnings</h4>
    <ul class="warning-list">${warnings}</ul>`;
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

function toggleIntegrationPanel() {
  const willOpen = elements.integrationPanel.hidden;
  elements.integrationPanel.hidden = !willOpen;
  elements.integrationButton.setAttribute("aria-expanded", String(willOpen));
  if (willOpen) {
    refreshAllServiceHealth();
    elements.closeIntegrationButton.focus();
  }
}

function closeIntegrationPanel() {
  elements.integrationPanel.hidden = true;
  elements.integrationButton.setAttribute("aria-expanded", "false");
  elements.integrationButton.focus();
}
