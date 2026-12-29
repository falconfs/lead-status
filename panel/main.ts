import { connectHost } from '@openchamber/sdk';
import { applyHostReady, mountBanner, mountButton } from '@openchamber/sdk/ui';
import { renderNoLead, renderPanel, type PanelActions, type PanelView } from '../src/render.js';
import { refreshLeads } from '../src/refresh.js';
import { createRefresher } from '../src/refresher.js';
import { syncPlanLeads } from '../src/plan-sync.js';
import { watchSettings } from '../src/host-settings.js';
import { readSettings } from '../src/settings.js';
import { focusedSessionIdOf } from '../src/focus.js';
import { runReportRequest } from '../src/report-request-flow.js';
import { renderSettingsPage } from '../src/settings-page.js';
import { freshSessionIds } from '../src/attention.js';
import type { LeadDetails, LeadsAnswer, PluginOptions, SeenAt } from '../src/lead-types.js';

const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const REQUEST_REPORT_PATH = '/request-report';
const REFRESH_LABEL = 'Aktualisieren';
const SETTINGS_PATH = '/settings';
const LEADS_CHANGED_TOPIC = 'leads-changed';
const SETTINGS_LABEL = 'Einstellungen';
const ALL_SEEN_LABEL = 'Alle gesehen';
const BACK_LABEL = 'Zurück zur Übersicht';
const DONE_GROUP = 'done';
const EMPTY_BODY = 'Noch keine Lead-Session gemeldet. Lead-Sessions melden sich über das Tool lead_status.';

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root')!;
const toolbarRoot = document.createElement('div');
const bannerRoot = document.createElement('div');
const listRoot = document.createElement('div');
const diagnosisRoot = document.createElement('div');
const settingsRoot = document.createElement('div');
root.append(toolbarRoot, bannerRoot, listRoot, diagnosisRoot, settingsRoot);
Object.assign(toolbarRoot.style, { display: 'flex', gap: '8px' });
Object.assign(root.style, { display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px' });

let leads: LeadDetails[] = [];
let seenAt: SeenAt = {};
let dataDir = '';
const view: PanelView = { collapsed: new Set([DONE_GROUP]), open: new Set(), rerender: () => draw() };

const actions: PanelActions = {
  openSession: (sessionId) => { void host.openSession(sessionId); },
  jump: (lead) => focusSession(lead.sessionId),
  markSeen: (sessionId) => { void markSeen(sessionId); },
  requestReport: (lead, showLabel) => runReportRequest({
    send: async () => JSON.parse((await host.serviceRequest({ method: 'POST', path: REQUEST_REPORT_PATH, body: JSON.stringify({ sessionId: lead.sessionId }) })).body),
    reload: () => refresh(),
    updatedAt: () => leads.find((entry) => entry.sessionId === lead.sessionId)?.updatedAt ?? 0,
    showLabel,
  }),
};

let settings = readSettings({});
let allSeenButton: ReturnType<typeof mountButton> | undefined;

const updateAllSeenButton = () => {
  const count = freshSessionIds(leads, seenAt).length;
  allSeenButton?.update({ label: count > 0 ? `${ALL_SEEN_LABEL} (${count})` : ALL_SEEN_LABEL, disabled: count === 0 });
};
let options: PluginOptions = {};
let showingSettings = false;

const applyOptions = (next: PluginOptions) => {
  options = next;
  settings = readSettings(next);
};

const saveOption = async (id: string, value: string | boolean) => {
  const response = await host.serviceRequest({ method: 'POST', path: SETTINGS_PATH, body: JSON.stringify({ [id]: value }) });
  applyOptions((JSON.parse(response.body) as { options: PluginOptions }).options ?? options);
};

const focusSession = (sessionId) => {
  view.open.add(sessionId);
  draw();
  listRoot.querySelector<HTMLElement>(`[data-session-id="${CSS.escape(sessionId)}"]`)?.scrollIntoView({ block: 'center' });
};

host.onItem?.((item) => {
  const sessionId = focusedSessionIdOf(item);
  if (sessionId) focusSession(sessionId);
});

const draw = () => {
  updateAllSeenButton();
  diagnosisRoot.replaceChildren();
  settingsRoot.hidden = !showingSettings;
  listRoot.hidden = showingSettings;
  diagnosisRoot.hidden = showingSettings;
  if (showingSettings) return;
  if (leads.length === 0) {
    renderNoLead(listRoot, EMPTY_BODY);
    renderNoLead(diagnosisRoot, `Datenordner: ${dataDir}`);
    return;
  }
  renderPanel(listRoot, leads, settings.panel, seenAt, view, actions);
};

watchSettings(host, (next) => {
  settings = next;
  draw();
});

const toggleSettings = () => {
  showingSettings = !showingSettings;
  settingsButton?.update({ label: showingSettings ? BACK_LABEL : SETTINGS_LABEL });
  if (showingSettings) renderSettingsPage(settingsRoot, options, (id, value) => { void saveOption(id, value); });
  draw();
};

const applyAnswer = (answer: LeadsAnswer) => {
  dataDir = answer.dataDir;
  seenAt = answer.seenAt ?? {};
  if (answer.options) applyOptions(answer.options);
  return answer.leads;
};

const fetchLeads = async (): Promise<LeadDetails[]> => {
  const response = await host.serviceRequest({ method: 'GET', path: LEADS_PATH });
  return applyAnswer(JSON.parse(response.body) as LeadsAnswer);
};

async function markSeen(sessionId: string) {
  await postSeen([sessionId]);
}

async function markAllFreshSeen() {
  const sessionIds = freshSessionIds(leads, seenAt);
  if (sessionIds.length > 0) await postSeen(sessionIds);
}

async function postSeen(sessionIds: string[]) {
  const response = await host.serviceRequest({ method: 'POST', path: SEEN_PATH, body: JSON.stringify({ sessionIds }) });
  seenAt = (JSON.parse(response.body) as { seenAt: SeenAt }).seenAt ?? seenAt;
  draw();
}

const drawBanner = (warning: string | null, error: string | null) => {
  bannerRoot.replaceChildren();
  if (error) mountBanner(bannerRoot, { tone: 'error', title: error });
  else if (warning) mountBanner(bannerRoot, { tone: 'warning', title: warning });
};

let refreshButton: ReturnType<typeof mountButton> | undefined;
let settingsButton: ReturnType<typeof mountButton> | undefined;
const showBusy = (busy: boolean) => refreshButton?.update({ loading: busy });

const refresh = createRefresher(() => refreshLeads({
  pushPlanLeads: () => syncPlanLeads(host),
  fetchLeads,
  show: (update) => {
    leads = update.leads;
    drawBanner(update.warning, update.error);
    draw();
  },
}), showBusy);

host.onServiceEvent?.((event) => {
  if (event.topic === LEADS_CHANGED_TOPIC) void refresh();
});

let mounted = false;
host.onReady((context) => {
  applyHostReady(context, document.documentElement);
  if (mounted) return;
  mounted = true;
  refreshButton = mountButton(toolbarRoot, { label: REFRESH_LABEL, variant: 'outline', size: 'sm', onClick: () => { void refresh(); } });
  allSeenButton = mountButton(toolbarRoot, { label: ALL_SEEN_LABEL, variant: 'outline', size: 'sm', disabled: true, onClick: () => { void markAllFreshSeen(); } });
  updateAllSeenButton();
  settingsButton = mountButton(toolbarRoot, { label: SETTINGS_LABEL, variant: 'ghost', size: 'sm', onClick: toggleSettings });
  void refresh();
});
