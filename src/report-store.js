import { mkdir, readdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { parseReport, reportToLead } from './lead-report.js';
import { nextJumpMessageId } from './jump.js';

export const REPORTS_FOLDER = 'leads';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const REPORT_EXTENSION = '.json';

const reportPath = (dataDir, sessionId) => join(dataDir, REPORTS_FOLDER, `${sessionId}${REPORT_EXTENSION}`);

const readStored = async (file) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
};

export const writeReport = async (dataDir, sessionId, report, messageId) => {
  if (!SESSION_ID_PATTERN.test(sessionId)) throw new Error(`Invalid session id: ${sessionId}`);
  await mkdir(join(dataDir, REPORTS_FOLDER), { recursive: true });
  const target = reportPath(dataDir, sessionId);
  const jumpMessageId = nextJumpMessageId(await readStored(target), report, messageId);
  const temporary = `${target}.tmp`;
  await writeFile(temporary, JSON.stringify({ sessionId, updatedAt: Date.now(), jumpMessageId, report }));
  await rename(temporary, target);
};

const readLead = async (file) => {
  const stored = await readStored(file);
  if (!stored) return null;
  const parsed = parseReport(stored.report);
  if (!parsed.ok) return null;
  return { ...reportToLead(stored.sessionId, parsed.report), updatedAt: stored.updatedAt ?? 0, jumpMessageId: stored.jumpMessageId ?? null };
};

export const readReportedLeads = async (dataDir) => {
  const folder = join(dataDir, REPORTS_FOLDER);
  let names;
  try { names = await readdir(folder); } catch { return []; }
  const files = names.filter((name) => name.endsWith(REPORT_EXTENSION)).sort();
  const leads = await Promise.all(files.map((name) => readLead(join(folder, name))));
  return leads.filter(Boolean);
};
