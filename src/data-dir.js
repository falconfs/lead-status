import { join } from 'node:path';

const FALLBACK_SEGMENTS = ['.config', 'openchamber', 'guest-data', 'lead-status'];

export const resolveDataDir = (env, home) =>
  env.OPENCHAMBER_SERVICE_DATA_DIR || join(home, ...FALLBACK_SEGMENTS);
