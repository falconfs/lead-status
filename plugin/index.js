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

// src/report-store.js
import { mkdir, readdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

// src/jump.js
var openPointsOf = (report) => [...report.blockers.map((text) => `b:${text}`), ...report.waiting.map((text) => `w:${text}`)];
var nextJumpMessageId = (previous, report, messageId) => {
  const current = openPointsOf(report);
  if (current.length === 0)
    return null;
  const known = new Set(previous ? openPointsOf(previous.report) : []);
  const hasNewPoint = current.some((point) => !known.has(point));
  if (hasNewPoint)
    return messageId ?? previous?.jumpMessageId ?? null;
  return previous?.jumpMessageId ?? messageId ?? null;
};

// src/report-store.js
var REPORTS_FOLDER = "leads";
var SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
var REPORT_EXTENSION = ".json";
var reportPath = (dataDir, sessionId) => join(dataDir, REPORTS_FOLDER, `${sessionId}${REPORT_EXTENSION}`);
var readStored = async (file) => {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch {
    return null;
  }
};
var writeReport = async (dataDir, sessionId, report, messageId) => {
  if (!SESSION_ID_PATTERN.test(sessionId))
    throw new Error(`Invalid session id: ${sessionId}`);
  await mkdir(join(dataDir, REPORTS_FOLDER), { recursive: true });
  const target = reportPath(dataDir, sessionId);
  const jumpMessageId = nextJumpMessageId(await readStored(target), report, messageId);
  const temporary = `${target}.tmp`;
  await writeFile(temporary, JSON.stringify({ sessionId, updatedAt: Date.now(), jumpMessageId, report }));
  await rename(temporary, target);
};

// plugin/source.js
var TOOL_NAME = "lead_status";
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
var SUBAGENT_REFUSED = "lead_status is only for main sessions. A subagent session reports its progress to its parent instead.";
var isSubagent = async (ctx, sessionID) => {
  if (!ctx.session?.get)
    return false;
  try {
    const session = await ctx.session.get({ sessionID });
    return Boolean(session?.parentID);
  } catch {
    return false;
  }
};
var MISSING_DATA_DIR = "The Lead-Status extension is not ready yet: its service has not started. Try again in a minute.";
var source_default = {
  id: "lead-status",
  setup: async (ctx) => {
    const dataDir = ctx.options?.[DATA_DIR_OPTION];
    await ctx.tool.transform((tools) => {
      tools.add({
        name: TOOL_NAME,
        description: DESCRIPTION,
        options: { codemode: false },
        input: INPUT_SCHEMA,
        async execute(input, context) {
          if (!dataDir)
            throw new Error(MISSING_DATA_DIR);
          if (await isSubagent(ctx, context.sessionID))
            throw new Error(SUBAGENT_REFUSED);
          const parsed = parseReport(input);
          if (!parsed.ok)
            throw new Error(parsed.error);
          await writeReport(dataDir, context.sessionID, parsed.report, context.messageID);
          const { phases } = parsed.report;
          const done = phases.filter((phase) => phase.state === "done").length;
          return { content: `Lead-Status gespeichert: ${done}/${phases.length} Phasen erledigt.` };
        }
      });
    });
  }
};

// plugin/entry.js
var entry_default = source_default;
export {
  entry_default as default
};
