import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SEEN_FILE = 'seen.json';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export const readSeen = async (dataDir) => {
  try {
    return JSON.parse(await readFile(join(dataDir, SEEN_FILE), 'utf8'));
  } catch {
    return {};
  }
};

export const markAllSeen = async (dataDir, sessionIds, at) => {
  const invalid = sessionIds.find((sessionId) => !SESSION_ID_PATTERN.test(sessionId));
  if (invalid !== undefined) throw new Error(`Invalid session id: ${invalid}`);
  await mkdir(dataDir, { recursive: true });
  const seen = { ...(await readSeen(dataDir)), ...Object.fromEntries(sessionIds.map((sessionId) => [sessionId, at])) };
  const target = join(dataDir, SEEN_FILE);
  await writeFile(`${target}.tmp`, JSON.stringify(seen));
  await rename(`${target}.tmp`, target);
};

export const markSeen = (dataDir, sessionId, at) => markAllSeen(dataDir, [sessionId], at);
