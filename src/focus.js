export const FOCUS_ACTION = 'show-question';

export const focusItemFor = (lead) => ({
  kind: 'session',
  action: FOCUS_ACTION,
  sessionId: lead.sessionId,
  sessionTitle: lead.sessionTitle || lead.title,
  directory: null,
});

export const focusedSessionIdOf = (item) => {
  if (!item || item.kind !== 'session' || item.action !== FOCUS_ACTION) return null;
  return item.sessionId;
};
