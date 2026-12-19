const DEFAULT_FALLBACK_TIMEOUT_MS = 15000;

const messageOf = (error) => (error instanceof Error ? error.message : String(error));

const withTimeout = (promise, timeoutMs) => {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Zeitüberschreitung nach ${timeoutMs / 1000} s`)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const loadLeads = async (fetchLeads) => {
  try {
    return { leads: await fetchLeads(), error: null };
  } catch (error) {
    return { leads: [], error: `Lead-Status nicht ladbar: ${messageOf(error)}` };
  }
};

const runFallback = async (pushPlanLeads, timeoutMs) => {
  try {
    await withTimeout(pushPlanLeads(), timeoutMs);
    return null;
  } catch (error) {
    return `Pläne als Rückfall nicht lesbar: ${messageOf(error)}`;
  }
};

export const refreshLeads = async ({
  pushPlanLeads,
  fetchLeads,
  show,
  fallbackTimeoutMs = DEFAULT_FALLBACK_TIMEOUT_MS,
}) => {
  const first = await loadLeads(fetchLeads);
  show({ ...first, warning: null });
  if (first.error) return { ...first, warning: null };
  const warning = await runFallback(pushPlanLeads, fallbackTimeoutMs);
  const result = warning ? { ...first, warning } : { ...(await loadLeads(fetchLeads)), warning };
  show(result);
  return result;
};
