import { isStale } from './attention.js';

const PERCENT_MAX = 100;

export const progressPercent = (lead) =>
  (lead.total === 0 ? 0 : Math.round((lead.done / lead.total) * PERCENT_MAX));

export const findLeadForSession = (leads, sessionId) =>
  (sessionId ? leads.find((lead) => lead.sessionId === sessionId) ?? null : null);

export const leadDetails = (lead) => ({
  sessionId: lead.sessionId,
  title: lead.title,
  sessionTitle: lead.sessionTitle ?? '',
  project: lead.project ?? '',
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
  blockers: lead.blockers,
});
