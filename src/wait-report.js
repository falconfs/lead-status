const defaultSleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export const WAIT_INTERVAL_MS = 3000;
export const WAIT_ATTEMPTS = 40;

export const waitForNewReport = async ({
  readUpdatedAt,
  since,
  attempts = WAIT_ATTEMPTS,
  intervalMs = WAIT_INTERVAL_MS,
  sleep = defaultSleep,
}) => {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if ((await readUpdatedAt()) > since) return true;
    if (attempt < attempts - 1) await sleep(intervalMs);
  }
  return false;
};
