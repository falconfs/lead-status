export const REPORT_REQUEST_PROMPT = 'Bitte rufe jetzt das Tool lead_status mit deinem aktuellen Stand auf, inklusive einer Kurzfassung pro Phase. Antworte danach nur kurz.';

const IDLE = 'idle';

export const requestReport = async (sessions, sessionId) => {
  const { status } = await sessions.status(sessionId);
  if (status !== IDLE) return { sent: false, reason: status };
  await sessions.send(sessionId, REPORT_REQUEST_PROMPT);
  return { sent: true, reason: null };
};

const RESULT_LABELS = {
  sent: 'Angefordert',
  busy: 'Session arbeitet',
  waiting: 'Wartet auf dich',
  failed: 'Fehlgeschlagen',
};

export const requestResultLabel = (result) => {
  if (result.sent) return RESULT_LABELS.sent;
  return RESULT_LABELS[result.reason] ?? RESULT_LABELS.failed;
};
