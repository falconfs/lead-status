const openPointsOf = (report) => [...report.blockers.map((text) => `b:${text}`), ...report.waiting.map((text) => `w:${text}`)];

export const nextJumpMessageId = (previous, report, messageId) => {
  const current = openPointsOf(report);
  if (current.length === 0) return null;
  const known = new Set(previous ? openPointsOf(previous.report) : []);
  const hasNewPoint = current.some((point) => !known.has(point));
  if (hasNewPoint) return messageId ?? previous?.jumpMessageId ?? null;
  return previous?.jumpMessageId ?? messageId ?? null;
};
