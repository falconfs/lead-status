export const mergeLeads = (reportedLeads, planLeads) => {
  const reportedIds = new Set(reportedLeads.map((lead) => lead.sessionId));
  return [...reportedLeads, ...planLeads.filter((lead) => !reportedIds.has(lead.sessionId))];
};
