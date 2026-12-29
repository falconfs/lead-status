export const leadsSignature = (leads, seenAt) => JSON.stringify([
  leads.map((lead) => [lead.sessionId, lead.updatedAt ?? 0, lead.turnStartedAt ?? 0]),
  seenAt,
]);

export const createChangeNotifier = (onChange) => {
  let last;
  return (signature) => {
    const changed = last !== undefined && signature !== last;
    last = signature;
    if (changed) onChange();
  };
};
