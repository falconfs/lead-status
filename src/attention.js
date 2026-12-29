export const ATTENTION = {
  blocked: { label: 'Blockiert', tone: 'error', order: 0 },
  waiting: { label: 'Wartet auf dich', tone: 'warning', order: 1 },
  fresh: { label: 'Neu fertig', tone: 'success', order: 2 },
  running: { label: 'Läuft', tone: 'info', order: 3 },
  done: { label: 'Fertig', tone: 'muted', order: 4 },
};

const DONE_GROUP = 'done';

const isComplete = (lead) => lead.total > 0 && lead.done === lead.total;

export const isFreshDone = (lead, seenAt) => isComplete(lead) && !((seenAt[lead.sessionId] ?? 0) >= lead.updatedAt);

export const freshSessionIds = (leads, seenAt) => leads.filter((lead) => isFreshDone(lead, seenAt)).map((lead) => lead.sessionId);

export const isStale = (lead) => (lead.turnStartedAt ?? 0) > lead.updatedAt;

export const attentionOf = (lead, seenAt) => {
  const current = !isStale(lead);
  if (current && lead.blockers.length > 0) return 'blocked';
  if (current && lead.waiting.length > 0) return 'waiting';
  if (isFreshDone(lead, seenAt)) return 'fresh';
  if (isComplete(lead)) return 'done';
  return 'running';
};

const percentOf = (lead) => (lead.total === 0 ? 0 : lead.done / lead.total);

const SORTERS = {
  updated: (a, b) => b.updatedAt - a.updatedAt,
  progress: (a, b) => percentOf(a) - percentOf(b),
  alpha: (a, b) => a.title.localeCompare(b.title, 'de'),
};

const byAttentionThen = (sorter, seenAt) => (a, b) =>
  ATTENTION[attentionOf(a, seenAt)].order - ATTENTION[attentionOf(b, seenAt)].order || sorter(a, b);

const doneGroup = (leads) => ({ id: DONE_GROUP, label: ATTENTION.done.label, tone: ATTENTION.done.tone, leads, collapsible: true });

const withDoneLast = (groups, done) => [...groups.filter((group) => group.leads.length > 0), ...(done.length > 0 ? [doneGroup(done)] : [])];

export const groupLeads = (leads, { group, sort }, seenAt) => {
  const sorted = [...leads].sort(byAttentionThen(SORTERS[sort] ?? SORTERS.updated, seenAt));
  const isDone = (lead) => attentionOf(lead, seenAt) === 'done';
  const active = sorted.filter((lead) => !isDone(lead));
  const done = sorted.filter(isDone);
  if (group === 'none') return withDoneLast([{ id: 'all', label: null, tone: null, leads: active, collapsible: false }], done);
  if (group === 'project') {
    const projects = [...new Set(active.map((lead) => lead.project))].sort((a, b) => a.localeCompare(b, 'de'));
    return withDoneLast(projects.map((project) => ({ id: `project:${project}`, label: project, tone: null, leads: active.filter((lead) => lead.project === project), collapsible: false })), done);
  }
  const states = Object.keys(ATTENTION).filter((key) => key !== DONE_GROUP);
  return withDoneLast(states.map((key) => ({ id: key, label: ATTENTION[key].label, tone: ATTENTION[key].tone, leads: active.filter((lead) => attentionOf(lead, seenAt) === key), collapsible: false })), done);
};
