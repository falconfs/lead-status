import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const TURNS_FILE = 'turns.json';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;

export const readTurns = async (dataDir) => {
  try {
    return JSON.parse(await readFile(join(dataDir, TURNS_FILE), 'utf8'));
  } catch {
    return {};
  }
};

export const recordTurnStart = async (dataDir, sessionId, at) => {
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new Error(`Invalid session id: ${sessionId}`);
  await mkdir(dataDir, { recursive: true });
  const turns = await readTurns(dataDir);
  if ((turns[sessionId] ?? 0) >= at) return;
  const target = join(dataDir, TURNS_FILE);
  await writeFile(`${target}.tmp`, JSON.stringify({ ...turns, [sessionId]: at }));
  await rename(`${target}.tmp`, target);
};

export const withTurns = (leads, turns) => leads.map((lead) => ({ ...lead, turnStartedAt: turns[lead.sessionId] ?? 0 }));
