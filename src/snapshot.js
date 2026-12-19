import { buildMarks } from './status.js';

export const applySnapshot = (previousSessionIds, leads, seenAt) => {
  const currentSessionIds = leads.map((lead) => lead.sessionId);
  return {
    marks: buildMarks(leads, seenAt),
    removedSessionIds: previousSessionIds.filter((id) => !currentSessionIds.includes(id)),
  };
};
