import { requestResultLabel } from './report-request.js';
import { waitForNewReport } from './wait-report.js';

export const REQUEST_LABEL = 'Status anfordern';
const SENDING_LABEL = 'Sendet …';
const WAITING_LABEL = 'Wartet auf Meldung …';
const UPDATED_LABEL = 'Aktualisiert';
const NO_REPORT_LABEL = 'Keine neue Meldung';

export const runReportRequest = async ({ send, reload, updatedAt, showLabel }) => {
  try {
    showLabel(SENDING_LABEL, false);
    const since = updatedAt();
    const result = await send();
    if (!result.sent) {
      showLabel(requestResultLabel(result), true);
      return;
    }
    showLabel(WAITING_LABEL, false);
    const updated = await waitForNewReport({
      readUpdatedAt: async () => {
        await reload();
        return updatedAt();
      },
      since,
    });
    showLabel(updated ? UPDATED_LABEL : NO_REPORT_LABEL, true);
  } catch {
    showLabel(requestResultLabel({ sent: false, reason: 'error' }), true);
  }
};
