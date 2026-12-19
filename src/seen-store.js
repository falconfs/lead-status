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

export const markSeen = async (dataDir, sessionId, at) => {
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new Error(`Invalid session id: ${sessionId}`);
  await mkdir(dataDir, { recursive: true });
  const seen = { ...(await readSeen(dataDir)), [sessionId]: at };
  const target = join(dataDir, SEEN_FILE);
  await writeFile(`${target}.tmp`, JSON.stringify(seen));
  await rename(`${target}.tmp`, target);
};
