import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { installStyle, renderLeadDetail, renderNoLead, type PanelActions } from '../src/render.js';
import { refreshLeads } from '../src/refresh.js';
import { createRefresher } from '../src/refresher.js';
import { syncPlanLeads } from '../src/plan-sync.js';
import { findLeadForSession } from '../src/lead-view.js';
import { watchSettings } from '../src/host-settings.js';
import { readSettings } from '../src/settings.js';
import { focusItemFor } from '../src/focus.js';
import { REQUEST_LABEL, runReportRequest } from '../src/report-request-flow.js';
import type { LeadDetails, LeadsAnswer, SeenAt } from '../src/lead-types.js';

const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const PANEL_SURFACE = 'plugin:lead-status';
const LEADS_CHANGED_TOPIC = 'leads-changed';
const REQUEST_REPORT_PATH = '/request-report';
const NO_LEAD_BODY = 'Diese Session ist keine Lead-Session.';
const RESULT_LABEL_MS = 2500;

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root')!;
root.style.padding = '4px 8px';
installStyle();
const contentRoot = document.createElement('div');
root.append(contentRoot);
const refreshButton = document.createElement('button');
refreshButton.type = 'button';
refreshButton.className = 'ls-btn';
refreshButton.textContent = REQUEST_LABEL;
refreshButton.title = 'Bittet die Session, ihren Stand mit lead_status neu zu melden';
refreshButton.addEventListener('click', () => { void requestNewReport(); });

let labelTimer: ReturnType<typeof setTimeout> | undefined;
const showLabel = (label: string, temporary: boolean) => {
  clearTimeout(labelTimer);
  refreshButton.textContent = label;
  if (temporary) labelTimer = setTimeout(() => { refreshButton.textContent = REQUEST_LABEL; }, RESULT_LABEL_MS);
};

let sessionId: string | undefined;
let leads: LeadDetails[] = [];
let seenAt: SeenAt = {};

const fitHeight = () => {
  void host.setHeight(Math.ceil(root.getBoundingClientRect().height));
};

new ResizeObserver(fitHeight).observe(root);

const actions: PanelActions = {
  openSession: (id) => { void host.openSession(id); },
  jump: (lead) => { void host.openSurface(PANEL_SURFACE, { item: focusItemFor(lead) }); },
  markSeen: (id) => {
    void host.serviceRequest({ method: 'POST', path: SEEN_PATH, body: JSON.stringify({ sessionId: id }) }).then((response) => {
      seenAt = (JSON.parse(response.body) as { seenAt: SeenAt }).seenAt ?? seenAt;
      draw();
    });
  },
};

let settings = readSettings({});

const draw = () => {
  const lead = findLeadForSession(leads, sessionId);
  if (lead) renderLeadDetail(contentRoot, lead, settings.session, seenAt, actions, refreshButton);
  else renderNoLead(contentRoot, NO_LEAD_BODY, refreshButton);
  fitHeight();
};

watchSettings(host, (next) => {
  settings = next;
  draw();
});

const fetchLeads = async (): Promise<LeadDetails[]> => {
  const response = await host.serviceRequest({ method: 'GET', path: LEADS_PATH });
  const answer = JSON.parse(response.body) as LeadsAnswer;
  seenAt = answer.seenAt ?? {};
  if (answer.options) settings = readSettings(answer.options);
  return answer.leads;
};

const refresh = createRefresher(() => refreshLeads({
  pushPlanLeads: () => syncPlanLeads(host),
  fetchLeads,
  show: (update) => {
    leads = update.leads;
    draw();
  },
}));

host.onReady((context) => applyHostReady(context, document.documentElement));
const currentUpdatedAt = () => leads.find((lead) => lead.sessionId === sessionId)?.updatedAt ?? 0;

let requesting = false;
async function requestNewReport() {
  if (requesting || !sessionId) return;
  requesting = true;
  refreshButton.disabled = true;
  try {
    await runReportRequest({
      send: async () => JSON.parse((await host.serviceRequest({ method: 'POST', path: REQUEST_REPORT_PATH, body: JSON.stringify({ sessionId }) })).body),
      reload: () => refresh(),
      updatedAt: currentUpdatedAt,
      showLabel,
    });
  } finally {
    requesting = false;
    refreshButton.disabled = false;
  }
}

host.onServiceEvent?.((event) => {
  if (event.topic === LEADS_CHANGED_TOPIC) void refresh();
});

let sessionKnown = false;
void host.onSession((session) => {
  if (sessionKnown && session?.id === sessionId) return;
  sessionKnown = true;
  sessionId = session?.id;
  void refresh();
});
