import { parseReport, PHASE_STATES } from '../src/lead-report.js';
import { writeReport } from '../src/report-store.js';

export const TOOL_NAME = 'lead_status';
export const DATA_DIR_OPTION = 'dataDir';

const DESCRIPTION = 'Report the state of the work this lead session drives, shown in Work Status and the sidebar. '
  + 'Call it with the full current state whenever a phase starts or ends, you wait on the user, or something blocks you. '
  + 'Each call replaces the previous report. After the user answers a question or lifts a blocker, call it again first with that point removed.';

const textList = (description) => ({ type: 'array', items: { type: 'string' }, description });

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short name of the overall work, e.g. "Example pilot".' },
    summary: { type: 'string', description: 'One sentence on where things stand now.' },
    phases: {
      type: 'array',
      description: 'All phases in order, finished ones included.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          state: { type: 'string', enum: PHASE_STATES },
          detail: { type: 'string', maxLength: 200, description: 'One or two sentences on what this phase does or where it stands.' },
        },
        required: ['title', 'state'],
        additionalProperties: false,
      },
    },
    waiting: textList('Things only the user can do or decide, outside or inside the chat.'),
    blockers: textList('Problems that stop the work and are not a task for the user.'),
  },
  required: ['title', 'phases'],
  additionalProperties: false,
};

const SUBAGENT_REFUSED = 'lead_status is only for main sessions. A subagent session reports its progress to its parent instead.';

const isSubagent = async (ctx, sessionID) => {
  if (!ctx.session?.get) return false;
  try {
    const session = await ctx.session.get({ sessionID });
    return Boolean(session?.parentID);
  } catch {
    return false;
  }
};

const MISSING_DATA_DIR = 'The Lead-Status extension is not ready yet: its service has not started. Try again in a minute.';

export default {
  id: 'lead-status',
  setup: async (ctx) => {
    const dataDir = ctx.options?.[DATA_DIR_OPTION];
    await ctx.tool.transform((tools) => {
      tools.add({
        name: TOOL_NAME,
        description: DESCRIPTION,
        options: { codemode: false },
        input: INPUT_SCHEMA,
        async execute(input, context) {
          if (!dataDir) throw new Error(MISSING_DATA_DIR);
          if (await isSubagent(ctx, context.sessionID)) throw new Error(SUBAGENT_REFUSED);
          const parsed = parseReport(input);
          if (!parsed.ok) throw new Error(parsed.error);
          await writeReport(dataDir, context.sessionID, parsed.report, context.messageID);
          const { phases } = parsed.report;
          const done = phases.filter((phase) => phase.state === 'done').length;
          return { content: `Lead-Status gespeichert: ${done}/${phases.length} Phasen erledigt.` };
        },
      });
    });
  },
};
