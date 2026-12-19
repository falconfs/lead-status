export const excludeSessions = (leads, excludedIds) => {
  const excluded = new Set(excludedIds);
  return leads.filter((lead) => !excluded.has(lead.sessionId));
};

export const subagentIdsOf = (sessions) =>
  sessions.filter((session) => session.parentId).map((session) => session.id);

export const sessionInfoOf = (sessions, project) =>
  Object.fromEntries(sessions.map((session) => [session.id, { title: session.title ?? '', project }]));

export const withSessionInfo = (leads, info) =>
  leads.map((lead) => ({ ...lead, sessionTitle: info[lead.sessionId]?.title ?? '', project: info[lead.sessionId]?.project ?? '' }));
