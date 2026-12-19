import { connectHost } from '@openchamber/sdk';
import { applyHostReady, mountBanner, mountButton } from '@openchamber/sdk/ui';
import { renderNoLead, renderPanel, type PanelActions, type PanelView } from '../src/render.js';
import { refreshLeads } from '../src/refresh.js';
import { syncPlanLeads } from '../src/plan-sync.js';
import { watchSettings } from '../src/host-settings.js';
import type { LeadDetails, LeadsAnswer, SeenAt } from '../src/lead-types.js';

const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const REFRESH_LABEL = 'Aktualisieren';
const DONE_GROUP = 'done';
const EMPTY_BODY = 'Noch keine Lead-Session gemeldet. Lead-Sessions melden sich über das Tool lead_status.';

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root')!;
const toolbarRoot = document.createElement('div');
const bannerRoot = document.createElement('div');
const listRoot = document.createElement('div');
const diagnosisRoot = document.createElement('div');
root.append(toolbarRoot, bannerRoot, listRoot, diagnosisRoot);
Object.assign(root.style, { display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px' });

let leads: LeadDetails[] = [];
let seenAt: SeenAt = {};
let dataDir = '';
const view: PanelView = { collapsed: new Set([DONE_GROUP]), open: new Set(), rerender: () => draw() };

const actions: PanelActions = {
  openSession: (sessionId) => { void host.openSession(sessionId); },
  jump: (lead) => { void host.openSession(lead.sessionId, lead.jumpMessageId ? { messageId: lead.jumpMessageId } : undefined); },
  markSeen: (sessionId) => { void markSeen(sessionId); },
};

let settings = watchSettings(host, (next) => {
  settings = next;
  draw();
});

const draw = () => {
  diagnosisRoot.replaceChildren();
  if (leads.length === 0) {
    renderNoLead(listRoot, EMPTY_BODY);
    renderNoLead(diagnosisRoot, `Datenordner: ${dataDir}`);
    return;
  }
  renderPanel(listRoot, leads, settings.panel, seenAt, view, actions);
};

const applyAnswer = (answer: LeadsAnswer) => {
  dataDir = answer.dataDir;
  seenAt = answer.seenAt ?? {};
  return answer.leads;
};

const fetchLeads = async (): Promise<LeadDetails[]> => {
  const response = await host.serviceRequest({ method: 'GET', path: LEADS_PATH });
  return applyAnswer(JSON.parse(response.body) as LeadsAnswer);
};

async function markSeen(sessionId: string) {
  const response = await host.serviceRequest({ method: 'POST', path: SEEN_PATH, body: JSON.stringify({ sessionId }) });
  seenAt = (JSON.parse(response.body) as { seenAt: SeenAt }).seenAt ?? seenAt;
  draw();
}

const drawBanner = (warning: string | null, error: string | null) => {
  bannerRoot.replaceChildren();
  if (error) mountBanner(bannerRoot, { tone: 'error', title: error });
  else if (warning) mountBanner(bannerRoot, { tone: 'warning', title: warning });
};

let refreshing = false;
const refresh = async () => {
  if (refreshing) return;
  refreshing = true;
  try {
    await refreshLeads({
      pushPlanLeads: () => syncPlanLeads(host),
      fetchLeads,
      show: (update) => {
        leads = update.leads;
        drawBanner(update.warning, update.error);
        draw();
      },
    });
  } finally {
    refreshing = false;
  }
};

let mounted = false;
host.onReady((context) => {
  applyHostReady(context, document.documentElement);
  if (mounted) return;
  mounted = true;
  mountButton(toolbarRoot, { label: REFRESH_LABEL, variant: 'outline', size: 'sm', onClick: () => { void refresh(); } });
  void refresh();
});
