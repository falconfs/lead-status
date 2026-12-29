// service/server.js
import http from "node:http";
import { homedir } from "node:os";
// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = new WeakMap;
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== undefined)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1000));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;
// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);
// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_PATH = "/session-events";
var SESSION_EVENTS_WIRE_VERSION = 1;
var SESSION_EVENTS_IDLE_MS = 10 * 60000;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
var isGuestSessionEventType = (value) => EVENT_TYPES.has(value);
var readSessionEventRequest = (body) => {
  let wire;
  try {
    const parsed = JSON.parse(body);
    if (Object(parsed) !== parsed || parsed === null)
      return null;
    wire = parsed;
  } catch {
    return null;
  }
  const { v, requestId, event, content } = wire;
  if (v !== SESSION_EVENTS_WIRE_VERSION)
    return null;
  if (String(requestId) !== requestId || requestId.length === 0)
    return null;
  if (Object(event) !== event || event === undefined)
    return null;
  const { id, type, at, session, project, linked, permission, question } = event;
  if (String(id) !== id || id.length === 0)
    return null;
  if (String(type) !== type || !isGuestSessionEventType(type))
    return null;
  if (!Number.isFinite(at))
    return null;
  if (Object(session) !== session || session === undefined)
    return null;
  const sessionId = session.id;
  if (String(sessionId) !== sessionId || sessionId.length === 0)
    return null;
  const parentId = session.parentId;
  if (parentId !== null && (String(parentId) !== parentId || parentId.length === 0))
    return null;
  if (Object(project) !== project || project === undefined)
    return null;
  const directory = project.directory;
  if (directory !== null && (String(directory) !== directory || directory.length === 0))
    return null;
  if (!Array.isArray(linked))
    return null;
  const request = {
    v: SESSION_EVENTS_WIRE_VERSION,
    requestId,
    event: { id, type, at: Number(at), session: { id: sessionId, parentId }, project: { directory }, linked }
  };
  if (permission !== undefined) {
    if (Object(permission) !== permission)
      return null;
    const permissionRequestId = permission.requestId;
    if (String(permissionRequestId) !== permissionRequestId || permissionRequestId.length === 0)
      return null;
    request.event.permission = { requestId: permissionRequestId };
  }
  if (question !== undefined) {
    if (Object(question) !== question)
      return null;
    const { kind, id: questionId } = question;
    if (kind !== "form" && kind !== "page")
      return null;
    if (String(questionId) !== questionId || questionId.length === 0)
      return null;
    request.event.question = { kind, id: questionId };
  }
  if (content !== undefined) {
    if (Object(content) !== content || content.type !== type)
      return null;
    request.content = content;
  }
  return request;
};
// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_HOST_TIMEOUT_MS = 30000;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 60000;
var MENTIONS_IDLE_MS = 10 * 60000;
class ServiceHostError extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
}
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== undefined)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === undefined ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    readLocale: () => call("locale.read", {}).then(({ locale }) => locale),
    opencodePlugin: {
      getOptions: () => call("opencodePlugin.getOptions", {}),
      setOptions: (options, update) => {
        const input = { options };
        if (update?.unset !== undefined)
          input.unset = update.unset;
        if (update?.replace !== undefined)
          input.replace = update.replace;
        return call("opencodePlugin.setOptions", input);
      }
    },
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    notify: (input) => call("notifications.send", input),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};
// node_modules/@openchamber/sdk/dist/file-editor.js
var patternExpressions = new Map;
// node_modules/@openchamber/sdk/dist/opencode-plugin.js
var RESERVED_OPTION_KEYS = new Set(["prototype", "constructor"]);
// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 60000;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "TOO_MANY_NOTIFICATIONS",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
var HOST_PUSH_TYPES = new Set([
  "workspace",
  "shells",
  "knowledge",
  "workflow-runs",
  "ready",
  "directory",
  "session",
  "connection",
  "settings",
  "opencode-plugin-options",
  "session-lifecycle",
  "item",
  "resolve",
  "action",
  "service-event",
  "status-control-event",
  "popover-closed",
  "file-open",
  "file-snapshot",
  "file-saved",
  "generate-late",
  "microphone-audio",
  "microphone-ended"
]);
// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 60000;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 60000;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_IDLE_MS = 10 * 60000;
// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);
// src/attention.js
var isComplete = (lead) => lead.total > 0 && lead.done === lead.total;
var isFreshDone = (lead, seenAt) => isComplete(lead) && !((seenAt[lead.sessionId] ?? 0) >= lead.updatedAt);
var isStale = (lead) => (lead.turnStartedAt ?? 0) > lead.updatedAt;
var attentionOf = (lead, seenAt) => {
  const current = !isStale(lead);
  if (current && lead.blockers.length > 0)
    return "blocked";
  if (current && lead.waiting.length > 0)
    return "waiting";
  if (isFreshDone(lead, seenAt))
    return "fresh";
  if (isComplete(lead))
    return "done";
  return "running";
};

// src/status.js
var MARK_TEXT_MAX = 200;
var ELLIPSIS = "…";
var cut = (text, max) => text.length <= max ? text : `${text.slice(0, max - 1)}${ELLIPSIS}`;
var listText = (texts) => texts.join(", ");
var MARKS = {
  blocked: (lead) => ({ icon: "flag", tone: "error", text: `${lead.title}: Blockiert: ${listText(lead.blockers)}` }),
  waiting: (lead) => ({ icon: "flag", tone: "warning", text: `${lead.title}: Wartet auf dich: ${listText(lead.waiting.map((item) => item.text))}` }),
  fresh: (lead) => ({ icon: "checkbox-circle", tone: "success", text: `${lead.title}: Neu fertig` }),
  running: (lead) => ({ icon: "flag", tone: "info", text: `${lead.title}: ${lead.done}/${lead.total}` }),
  done: () => null
};
var buildLeadMark = (lead, seenAt) => {
  const mark = MARKS[attentionOf(lead, seenAt)](lead);
  return { sessionId: lead.sessionId, mark: mark ? { ...mark, text: cut(mark.text, MARK_TEXT_MAX) } : null };
};
var buildMarks = (leads, seenAt) => leads.map((lead) => buildLeadMark(lead, seenAt));

// src/snapshot.js
var applySnapshot = (previousSessionIds, leads, seenAt) => {
  const currentSessionIds = leads.map((lead) => lead.sessionId);
  return {
    marks: buildMarks(leads, seenAt),
    removedSessionIds: previousSessionIds.filter((id) => !currentSessionIds.includes(id))
  };
};

// src/merge-leads.js
var mergeLeads = (reportedLeads, planLeads) => {
  const reportedIds = new Set(reportedLeads.map((lead) => lead.sessionId));
  return [...reportedLeads, ...planLeads.filter((lead) => !reportedIds.has(lead.sessionId))];
};

// src/report-store.js
import { mkdir, readdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

// src/lead-report.js
var PHASE_STATES = ["done", "running", "open"];
var isText = (value) => typeof value === "string" && value.trim().length > 0;
var isTextList = (value) => Array.isArray(value) && value.every(isText);
var PHASE_DETAIL_MAX = 200;
var isPhaseDetail = (detail) => detail === undefined || typeof detail === "string" && detail.length <= PHASE_DETAIL_MAX;
var isPhase = (phase) => phase && isText(phase.title) && PHASE_STATES.includes(phase.state) && isPhaseDetail(phase.detail);
var failure = (error) => ({ ok: false, error });
var parseReport = (input) => {
  if (!input || !isText(input.title))
    return failure("title is required: a short name for the work this lead session drives.");
  if (!Array.isArray(input.phases) || !input.phases.every(isPhase)) {
    return failure(`phases must be a list of { title, state, detail? } with state one of: ${PHASE_STATES.join(", ")}; detail is at most ${PHASE_DETAIL_MAX} characters.`);
  }
  const waiting = input.waiting ?? [];
  const blockers = input.blockers ?? [];
  if (!isTextList(waiting))
    return failure("waiting must be a list of non-empty texts.");
  if (!isTextList(blockers))
    return failure("blockers must be a list of non-empty texts.");
  const summary = input.summary ?? "";
  if (typeof summary !== "string")
    return failure("summary must be a text.");
  return {
    ok: true,
    report: {
      title: input.title.trim(),
      summary: summary.trim(),
      phases: input.phases.map(({ title, state, detail }) => ({ title: title.trim(), state, detail: (detail ?? "").trim() })),
      waiting: waiting.map((text) => text.trim()),
      blockers: blockers.map((text) => text.trim())
    }
  };
};
var reportToLead = (sessionId, report) => ({
  sessionId,
  title: report.title,
  summary: report.summary,
  done: report.phases.filter((phase) => phase.state === "done").length,
  total: report.phases.length,
  waiting: report.waiting.map((text, index) => ({ id: `${sessionId}-w${index}`, text })),
  blockers: report.blockers,
  phases: report.phases
});

// src/report-store.js
var REPORTS_FOLDER = "leads";
var REPORT_EXTENSION = ".json";
var readStored = async (file) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
};
var readLead = async (file) => {
  const stored = await readStored(file);
  if (!stored)
    return null;
  const parsed = parseReport(stored.report);
  if (!parsed.ok)
    return null;
  return { ...reportToLead(stored.sessionId, parsed.report), updatedAt: stored.updatedAt ?? 0, jumpMessageId: stored.jumpMessageId ?? null };
};
var readReportedLeads = async (dataDir) => {
  const folder = join(dataDir, REPORTS_FOLDER);
  let names;
  try {
    names = await readdir(folder);
  } catch {
    return [];
  }
  const files = names.filter((name) => name.endsWith(REPORT_EXTENSION)).sort();
  const leads = await Promise.all(files.map((name) => readLead(join(folder, name))));
  return leads.filter(Boolean);
};

// src/lead-view.js
var PERCENT_MAX = 100;
var progressPercent = (lead) => lead.total === 0 ? 0 : Math.round(lead.done / lead.total * PERCENT_MAX);
var findLeadForSession = (leads, sessionId) => sessionId ? leads.find((lead) => lead.sessionId === sessionId) ?? null : null;
var leadDetails = (lead) => ({
  sessionId: lead.sessionId,
  title: lead.title,
  sessionTitle: lead.sessionTitle ?? "",
  project: lead.project ?? "",
  updatedAt: lead.updatedAt ?? 0,
  turnStartedAt: lead.turnStartedAt ?? 0,
  stale: isStale({ ...lead, updatedAt: lead.updatedAt ?? 0 }),
  jumpMessageId: lead.jumpMessageId ?? null,
  summary: lead.summary,
  percent: progressPercent(lead),
  done: lead.done,
  total: lead.total,
  phases: lead.phases,
  waiting: lead.waiting.map((item) => item.text),
  blockers: lead.blockers
});

// plugin/source.js
var DATA_DIR_OPTION = "dataDir";
var DESCRIPTION = "Report the state of the work this lead session drives, shown in Work Status and the sidebar. " + "Call it with the full current state whenever a phase starts or ends, you wait on the user, or something blocks you. " + "Each call replaces the previous report. After the user answers a question or lifts a blocker, call it again first with that point removed.";
var textList = (description) => ({ type: "array", items: { type: "string" }, description });
var INPUT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: 'Short name of the overall work, e.g. "Example pilot".' },
    summary: { type: "string", description: "One sentence on where things stand now." },
    phases: {
      type: "array",
      description: "All phases in order, finished ones included.",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          state: { type: "string", enum: PHASE_STATES },
          detail: { type: "string", maxLength: 200, description: "One or two sentences on what this phase does or where it stands." }
        },
        required: ["title", "state"],
        additionalProperties: false
      }
    },
    waiting: textList("Things only the user can do or decide, outside or inside the chat."),
    blockers: textList("Problems that stop the work and are not a task for the user.")
  },
  required: ["title", "phases"],
  additionalProperties: false
};

// src/data-dir.js
import { join as join2 } from "node:path";
var FALLBACK_SEGMENTS = [".config", "openchamber", "guest-data", "lead-status"];
var resolveDataDir = (env, home) => env.OPENCHAMBER_SERVICE_DATA_DIR || join2(home, ...FALLBACK_SEGMENTS);

// src/exclude-sessions.js
var excludeSessions = (leads, excludedIds) => {
  const excluded = new Set(excludedIds);
  return leads.filter((lead) => !excluded.has(lead.sessionId));
};
var withSessionInfo = (leads, info) => leads.map((lead) => ({ ...lead, sessionTitle: info[lead.sessionId]?.title ?? "", project: info[lead.sessionId]?.project ?? "" }));

// src/seen-store.js
import { mkdir as mkdir2, readFile as readFile2, rename as rename2, writeFile as writeFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";
var SEEN_FILE = "seen.json";
var SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
var readSeen = async (dataDir) => {
  try {
    return JSON.parse(await readFile2(join3(dataDir, SEEN_FILE), "utf8"));
  } catch {
    return {};
  }
};
var markAllSeen = async (dataDir, sessionIds, at) => {
  const invalid = sessionIds.find((sessionId) => !SESSION_ID_PATTERN.test(sessionId));
  if (invalid !== undefined)
    throw new Error(`Invalid session id: ${invalid}`);
  await mkdir2(dataDir, { recursive: true });
  const seen = { ...await readSeen(dataDir), ...Object.fromEntries(sessionIds.map((sessionId) => [sessionId, at])) };
  const target = join3(dataDir, SEEN_FILE);
  await writeFile2(`${target}.tmp`, JSON.stringify(seen));
  await rename2(`${target}.tmp`, target);
};

// src/report-request.js
var REPORT_REQUEST_PROMPT = "Bitte rufe jetzt das Tool lead_status mit deinem aktuellen Stand auf, inklusive einer Kurzfassung pro Phase. Antworte danach nur kurz.";
var IDLE = "idle";
var requestReport = async (sessions, sessionId) => {
  const { status } = await sessions.status(sessionId);
  if (status !== IDLE)
    return { sent: false, reason: status };
  await sessions.send(sessionId, REPORT_REQUEST_PROMPT);
  return { sent: true, reason: null };
};

// src/settings.js
var BAR_CHOICES = [
  { value: "continuous", label: "Durchgehend" },
  { value: "segments", label: "In Abschnitte geteilt" }
];
var withDescription = (field, description) => description ? { ...field, description } : field;
var select = (id, label, choices, fallback, description) => withDescription({ id, label, type: "select", choices, default: fallback }, description);
var toggle = (id, label, fallback = true) => ({ id, label, type: "boolean", default: fallback });
var PANEL_CONTENT = [
  ["flag", "Statussymbol"],
  ["sessionTitle", "Session-Name"],
  ["project", "Projektname", false],
  ["count", "Anzahl „x/y“"],
  ["percent", "Prozentwert"],
  ["age", "Alter der Meldung"],
  ["summary", "Zusammenfassung"],
  ["waiting", "Wartet auf dich"],
  ["blockers", "Blocker"],
  ["phases", "Phasenliste"],
  ["phaseDetail", "Kurzfassung pro Phase"],
  ["openButton", "Button „Zur Session“"],
  ["jumpButton", "Button „Zur Frage / Zum Blocker“"]
];
var SESSION_CONTENT = [
  ["count", "Anzahl „x/y“"],
  ["percent", "Prozentwert"],
  ["age", "Alter der Meldung"],
  ["summary", "Zusammenfassung"],
  ["waiting", "Wartet auf dich"],
  ["blockers", "Blocker"],
  ["phases", "Phasenliste"],
  ["phaseDetail", "Kurzfassung pro Phase"],
  ["jumpButton", "Button „Zur Frage / Zum Blocker“"]
];
var contentFields = (scope, scopeLabel, entries) => entries.map(([key, label, fallback]) => toggle(`${scope}.${key}`, `${scopeLabel} · Inhalt · ${label}`, fallback ?? true));
var SETTING_FIELDS = [
  select("panel.variant", "Panel · Ansicht", [
    { value: "cards", label: "Karten" },
    { value: "list", label: "Liste" },
    { value: "columns", label: "Spalten nach Zustand" }
  ], "cards"),
  select("panel.group", "Panel · Gruppieren nach", [
    { value: "state", label: "Zustand" },
    { value: "project", label: "Projekt" },
    { value: "none", label: "Keine Gruppen" }
  ], "state", "Fertige Leads landen immer eingeklappt am Ende."),
  select("panel.sort", "Panel · Sortieren innerhalb", [
    { value: "updated", label: "Zuletzt gemeldet" },
    { value: "progress", label: "Fortschritt, wenig zuerst" },
    { value: "alpha", label: "Alphabetisch" }
  ], "updated", "Blockierte und wartende Leads bleiben immer oben."),
  select("panel.bar", "Panel · Fortschrittsbalken", [...BAR_CHOICES, { value: "off", label: "Aus" }], "continuous"),
  select("panel.buttonStyle", "Panel · Button „Zur Session“", [
    { value: "label", label: "Mit Text" },
    { value: "icon", label: "Nur Symbol" }
  ], "label"),
  toggle("panel.titleWrap", "Panel · Lange Titel umbrechen", false),
  toggle("panel.expandAttention", "Panel · Blockierte und wartende aufgeklappt", false),
  select("session.bar", "Sitzung · Fortschrittsbalken", [...BAR_CHOICES, { value: "off", label: "Aus" }], "continuous"),
  { id: "panel.projects", label: "Filter · Nur diese Projekte", type: "string", placeholder: "project-b, project-a", description: "Projektnamen mit Komma getrennt. Leer zeigt alle." },
  ...contentFields("panel", "Panel", PANEL_CONTENT),
  ...contentFields("session", "Sitzung", SESSION_CONTENT)
];
var isValidValue = (field, value) => {
  if (field.type === "boolean")
    return typeof value === "boolean";
  if (field.type === "select")
    return field.choices.some((choice) => choice.value === value);
  return typeof value === "string";
};
var sanitizeUpdate = (input) => Object.fromEntries(SETTING_FIELDS.filter((field) => input && Object.hasOwn(input, field.id) && isValidValue(field, input[field.id])).map((field) => [field.id, input[field.id]]));

// src/turn-store.js
import { mkdir as mkdir3, readFile as readFile3, rename as rename3, writeFile as writeFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";
var TURNS_FILE = "turns.json";
var SESSION_ID_PATTERN2 = /^[A-Za-z0-9_-]+$/;
var readTurns = async (dataDir) => {
  try {
    return JSON.parse(await readFile3(join4(dataDir, TURNS_FILE), "utf8"));
  } catch {
    return {};
  }
};
var recordTurnStart = async (dataDir, sessionId, at) => {
  if (!SESSION_ID_PATTERN2.test(sessionId))
    throw new Error(`Invalid session id: ${sessionId}`);
  await mkdir3(dataDir, { recursive: true });
  const turns = await readTurns(dataDir);
  if ((turns[sessionId] ?? 0) >= at)
    return;
  const target = join4(dataDir, TURNS_FILE);
  await writeFile3(`${target}.tmp`, JSON.stringify({ ...turns, [sessionId]: at }));
  await rename3(`${target}.tmp`, target);
};
var withTurns = (leads, turns) => leads.map((lead) => ({ ...lead, turnStartedAt: turns[lead.sessionId] ?? 0 }));

// src/change-notifier.js
var leadsSignature = (leads, seenAt) => JSON.stringify([
  leads.map((lead) => [lead.sessionId, lead.updatedAt ?? 0, lead.turnStartedAt ?? 0]),
  seenAt
]);
var createChangeNotifier = (onChange) => {
  let last;
  return (signature) => {
    const changed = last !== undefined && signature !== last;
    last = signature;
    if (changed)
      onChange();
  };
};

// service/server.js
var LEADS_CHANGED_TOPIC = "leads-changed";
var SNAPSHOT_PATH = "/snapshot";
var LEADS_PATH = "/leads";
var SEEN_PATH = "/seen";
var REQUEST_REPORT_PATH = "/request-report";
var SETTINGS_PATH = "/settings";
var SESSION_ID_PATTERN3 = /^[A-Za-z0-9_-]+$/;
var HEALTH_PATH = "/health";
var JSON_HEADERS = { "Content-Type": "application/json" };
var REPORT_POLL_MS = 5000;
var LEAD_INSTRUCTION = "Lead-Session (you coordinate multi-step work, own a plan or spec, or start sub-sessions): " + "call the lead_status tool with the full current state at the start, whenever a phase starts or ends, " + "when you wait on the user, and when something blocks you. " + "When the user answers a question or lifts a blocker, call lead_status again first, with that point removed.";
var host = createServiceHost({ env: process.env });
var token = process.env.OPENCHAMBER_SERVICE_TOKEN;
var dataDir = resolveDataDir(process.env, homedir());
var state = {
  planLeads: [],
  subagentIds: [],
  sessionInfo: {},
  seenAt: {},
  leads: [],
  sessionIds: []
};
var notifyChange = createChangeNotifier(() => {
  host.emit?.(LEADS_CHANGED_TOPIC).catch(() => {});
});
var replaceMarks = async ({ marks, removedSessionIds }) => {
  await Promise.allSettled([
    ...marks.map((entry) => host.setMark({ sessionId: entry.sessionId }, entry.mark)),
    ...removedSessionIds.map((sessionId) => host.setMark({ sessionId }, null))
  ]);
};
var refresh = async () => {
  const reported = dataDir ? await readReportedLeads(dataDir) : [];
  const turns = dataDir ? await readTurns(dataDir) : {};
  const leads = withTurns(withSessionInfo(excludeSessions(mergeLeads(reported, state.planLeads), state.subagentIds), state.sessionInfo), turns);
  const seenAt = await readSeen(dataDir);
  const result = applySnapshot(state.sessionIds, leads, seenAt);
  state.seenAt = seenAt;
  state.leads = leads;
  state.sessionIds = leads.map((lead) => lead.sessionId);
  await replaceMarks(result);
  notifyChange(leadsSignature(leads, seenAt));
};
var acceptPlanLeads = async ({ leads, subagentIds, sessionInfo }) => {
  state.planLeads = leads;
  if (Array.isArray(subagentIds))
    state.subagentIds = subagentIds;
  if (sessionInfo && typeof sessionInfo === "object")
    state.sessionInfo = sessionInfo;
  await refresh();
  return { ok: true };
};
var readOptions = async () => (await host.opencodePlugin?.getOptions().catch(() => null))?.options ?? {};
var leadsAnswer = async (sessionId) => ({
  options: await readOptions(),
  current: findLeadForSession(state.leads, sessionId) ? leadDetails(findLeadForSession(state.leads, sessionId)) : null,
  leads: state.leads.map(leadDetails),
  seenAt: state.seenAt,
  dataDir
});
var acceptSessionEvent = async (body) => {
  const request = readSessionEventRequest(body);
  if (!request)
    return null;
  const { type, at, session } = request.event;
  if (type === "turn-started" && !session.parentId && dataDir) {
    await recordTurnStart(dataDir, session.id, at);
    await refresh();
  }
  return { ok: true };
};
var route = async (url, body) => {
  const { pathname, searchParams } = new URL(url, "http://localhost");
  if (pathname === SESSION_EVENTS_PATH)
    return acceptSessionEvent(body);
  if (pathname === LEADS_PATH) {
    await refresh();
    return leadsAnswer(searchParams.get("sessionId") ?? undefined);
  }
  if (pathname === SETTINGS_PATH) {
    const update = sanitizeUpdate(JSON.parse(body || "{}"));
    if (Object.keys(update).length > 0)
      await host.opencodePlugin?.setOptions(update);
    return { options: await readOptions() };
  }
  if (pathname === REQUEST_REPORT_PATH) {
    const { sessionId } = JSON.parse(body);
    if (!SESSION_ID_PATTERN3.test(sessionId ?? ""))
      return { sent: false, reason: "invalid" };
    try {
      return await requestReport(host.sessions, sessionId);
    } catch (error) {
      return { sent: false, reason: "error", message: error instanceof Error ? error.message : String(error) };
    }
  }
  if (pathname === SEEN_PATH) {
    const { sessionId, sessionIds } = JSON.parse(body);
    await markAllSeen(dataDir, Array.isArray(sessionIds) ? sessionIds : [sessionId], Date.now());
    await refresh();
    return { ok: true, seenAt: state.seenAt };
  }
  if (pathname !== SNAPSHOT_PATH)
    return null;
  const parsed = JSON.parse(body);
  if (!Array.isArray(parsed?.leads))
    return null;
  return acceptPlanLeads(parsed);
};
var handle = (req, res) => {
  if (req.headers.authorization !== `Bearer ${token}`) {
    res.writeHead(401).end();
    return;
  }
  if (new URL(req.url ?? "/", "http://localhost").pathname === HEALTH_PATH) {
    res.writeHead(200, JSON_HEADERS).end("{}");
    return;
  }
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });
  req.on("end", () => {
    route(req.url ?? "/", body).then((answer) => {
      res.writeHead(answer ? 200 : 404, JSON_HEADERS).end(JSON.stringify(answer ?? {}));
    }, () => {
      res.writeHead(500, JSON_HEADERS).end("{}");
    });
  });
};
var ignore = () => {};
var start = () => {
  host.setInstructions(null, LEAD_INSTRUCTION).catch(ignore);
  host.opencodePlugin?.setOptions({ [DATA_DIR_OPTION]: dataDir }).catch(ignore);
  setInterval(() => {
    refresh().catch(ignore);
  }, REPORT_POLL_MS);
  refresh().catch(ignore);
  http.createServer(handle).listen(Number(process.env.OPENCHAMBER_SERVICE_PORT), "127.0.0.1");
};
start();
