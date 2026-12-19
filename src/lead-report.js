export const PHASE_STATES = ['done', 'running', 'open'];

const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isTextList = (value) => Array.isArray(value) && value.every(isText);
const PHASE_DETAIL_MAX = 200;
const isPhaseDetail = (detail) => detail === undefined || (typeof detail === 'string' && detail.length <= PHASE_DETAIL_MAX);
const isPhase = (phase) => phase && isText(phase.title) && PHASE_STATES.includes(phase.state) && isPhaseDetail(phase.detail);

const failure = (error) => ({ ok: false, error });

export const parseReport = (input) => {
  if (!input || !isText(input.title)) return failure('title is required: a short name for the work this lead session drives.');
  if (!Array.isArray(input.phases) || !input.phases.every(isPhase)) {
    return failure(`phases must be a list of { title, state, detail? } with state one of: ${PHASE_STATES.join(', ')}; detail is at most ${PHASE_DETAIL_MAX} characters.`);
  }
  const waiting = input.waiting ?? [];
  const blockers = input.blockers ?? [];
  if (!isTextList(waiting)) return failure('waiting must be a list of non-empty texts.');
  if (!isTextList(blockers)) return failure('blockers must be a list of non-empty texts.');
  const summary = input.summary ?? '';
  if (typeof summary !== 'string') return failure('summary must be a text.');
  return {
    ok: true,
    report: {
      title: input.title.trim(),
      summary: summary.trim(),
      phases: input.phases.map(({ title, state, detail }) => ({ title: title.trim(), state, detail: (detail ?? '').trim() })),
      waiting: waiting.map((text) => text.trim()),
      blockers: blockers.map((text) => text.trim()),
    },
  };
};

export const reportToLead = (sessionId, report) => ({
  sessionId,
  title: report.title,
  summary: report.summary,
  done: report.phases.filter((phase) => phase.state === 'done').length,
  total: report.phases.length,
  waiting: report.waiting.map((text, index) => ({ id: `${sessionId}-w${index}`, text })),
  blockers: report.blockers,
  phases: report.phases,
});
