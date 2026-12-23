import http from 'node:http';
import { homedir } from 'node:os';
import { createServiceHost } from '@openchamber/sdk';
import { applySnapshot } from '../src/snapshot.js';
import { mergeLeads } from '../src/merge-leads.js';
import { readReportedLeads } from '../src/report-store.js';
import { findLeadForSession, leadDetails } from '../src/lead-view.js';
import { DATA_DIR_OPTION } from '../plugin/source.js';
import { resolveDataDir } from '../src/data-dir.js';
import { excludeSessions, withSessionInfo } from '../src/exclude-sessions.js';
import { markSeen, readSeen } from '../src/seen-store.js';
import { requestReport } from '../src/report-request.js';
import { sanitizeUpdate } from '../src/settings.js';

const SNAPSHOT_PATH = '/snapshot';
const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const REQUEST_REPORT_PATH = '/request-report';
const SETTINGS_PATH = '/settings';
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const HEALTH_PATH = '/health';
const JSON_HEADERS = { 'Content-Type': 'application/json' };
const REPORT_POLL_MS = 5000;
const LEAD_INSTRUCTION = 'Lead-Session (you coordinate multi-step work, own a plan or spec, or start sub-sessions): '
  + 'call the lead_status tool with the full current state at the start, whenever a phase starts or ends, '
  + 'when you wait on the user, and when something blocks you.';

const host = createServiceHost({ env: process.env });
const token = process.env.OPENCHAMBER_SERVICE_TOKEN;
const dataDir = resolveDataDir(process.env, homedir());

const state = {
  planLeads: [],
  subagentIds: [],
  sessionInfo: {},
  seenAt: {},
  leads: [],
  sessionIds: [],
};

const replaceMarks = async ({ marks, removedSessionIds }) => {
  await Promise.allSettled([
    ...marks.map((entry) => host.setMark({ sessionId: entry.sessionId }, entry.mark)),
    ...removedSessionIds.map((sessionId) => host.setMark({ sessionId }, null)),
  ]);
};

const refresh = async () => {
  const reported = dataDir ? await readReportedLeads(dataDir) : [];
  const leads = withSessionInfo(excludeSessions(mergeLeads(reported, state.planLeads), state.subagentIds), state.sessionInfo);
  const seenAt = await readSeen(dataDir);
  const result = applySnapshot(state.sessionIds, leads, seenAt);
  state.seenAt = seenAt;
  state.leads = leads;
  state.sessionIds = leads.map((lead) => lead.sessionId);
  await replaceMarks(result);
};

const acceptPlanLeads = async ({ leads, subagentIds, sessionInfo }) => {
  state.planLeads = leads;
  if (Array.isArray(subagentIds)) state.subagentIds = subagentIds;
  if (sessionInfo && typeof sessionInfo === 'object') state.sessionInfo = sessionInfo;
  await refresh();
  return { ok: true };
};

const readOptions = async () => (await host.opencodePlugin?.getOptions().catch(() => null))?.options ?? {};

const leadsAnswer = async (sessionId) => ({
  options: await readOptions(),
  current: findLeadForSession(state.leads, sessionId)
    ? leadDetails(findLeadForSession(state.leads, sessionId))
    : null,
  leads: state.leads.map(leadDetails),
  seenAt: state.seenAt,
  dataDir,
});

const route = async (url, body) => {
  const { pathname, searchParams } = new URL(url, 'http://localhost');
  if (pathname === LEADS_PATH) {
    await refresh();
    return leadsAnswer(searchParams.get('sessionId') ?? undefined);
  }
  if (pathname === SETTINGS_PATH) {
    const update = sanitizeUpdate(JSON.parse(body || '{}'));
    if (Object.keys(update).length > 0) await host.opencodePlugin?.setOptions(update);
    return { options: await readOptions() };
  }
  if (pathname === REQUEST_REPORT_PATH) {
    const { sessionId } = JSON.parse(body);
    if (!SESSION_ID_PATTERN.test(sessionId ?? '')) return { sent: false, reason: 'invalid' };
    try {
      return await requestReport(host.sessions, sessionId);
    } catch (error) {
      return { sent: false, reason: 'error', message: error instanceof Error ? error.message : String(error) };
    }
  }
  if (pathname === SEEN_PATH) {
    const { sessionId } = JSON.parse(body);
    await markSeen(dataDir, sessionId, Date.now());
    await refresh();
    return { ok: true, seenAt: state.seenAt };
  }
  if (pathname !== SNAPSHOT_PATH) return null;
  const parsed = JSON.parse(body);
  if (!Array.isArray(parsed?.leads)) return null;
  return acceptPlanLeads(parsed);
};

const handle = (req, res) => {
  if (req.headers.authorization !== `Bearer ${token}`) {
    res.writeHead(401).end();
    return;
  }
  if (new URL(req.url ?? '/', 'http://localhost').pathname === HEALTH_PATH) {
    res.writeHead(200, JSON_HEADERS).end('{}');
    return;
  }
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    route(req.url ?? '/', body).then((answer) => {
      res.writeHead(answer ? 200 : 404, JSON_HEADERS).end(JSON.stringify(answer ?? {}));
    }, () => {
      res.writeHead(500, JSON_HEADERS).end('{}');
    });
  });
};

const ignore = () => {};

const start = () => {
  host.setInstructions(null, LEAD_INSTRUCTION).catch(ignore);
  host.opencodePlugin?.setOptions({ [DATA_DIR_OPTION]: dataDir }).catch(ignore);
  setInterval(() => { refresh().catch(ignore); }, REPORT_POLL_MS);
  refresh().catch(ignore);
  http.createServer(handle).listen(Number(process.env.OPENCHAMBER_SERVICE_PORT), '127.0.0.1');
};

start();
