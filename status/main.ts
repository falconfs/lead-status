import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { installStyle, renderLeadDetail, renderNoLead, type PanelActions } from '../src/render.js';
import { refreshLeads } from '../src/refresh.js';
import { syncPlanLeads } from '../src/plan-sync.js';
import { findLeadForSession } from '../src/lead-view.js';
import { watchSettings } from '../src/host-settings.js';
import type { LeadDetails, LeadsAnswer, SeenAt } from '../src/lead-types.js';

const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const NO_LEAD_BODY = 'Diese Session ist keine Lead-Session.';
const REFRESH_LABEL = 'Aktualisieren';

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root')!;
root.style.padding = '4px 8px';
installStyle();
const toolbarRoot = document.createElement('div');
toolbarRoot.style.display = 'flex';
toolbarRoot.style.justifyContent = 'flex-end';
const contentRoot = document.createElement('div');
root.append(toolbarRoot, contentRoot);
const refreshButton = document.createElement('button');
refreshButton.type = 'button';
refreshButton.className = 'ls-btn';
refreshButton.textContent = REFRESH_LABEL;
refreshButton.addEventListener('click', () => { void refresh(); });
toolbarRoot.append(refreshButton);

let sessionId: string | undefined;
let leads: LeadDetails[] = [];
let seenAt: SeenAt = {};

const fitHeight = () => {
  void host.setHeight(Math.ceil(root.getBoundingClientRect().height));
};

new ResizeObserver(fitHeight).observe(root);

const actions: PanelActions = {
  openSession: (id) => { void host.openSession(id); },
  jump: (lead) => { void host.openSession(lead.sessionId, lead.jumpMessageId ? { messageId: lead.jumpMessageId } : undefined); },
  markSeen: (id) => {
    void host.serviceRequest({ method: 'POST', path: SEEN_PATH, body: JSON.stringify({ sessionId: id }) }).then((response) => {
      seenAt = (JSON.parse(response.body) as { seenAt: SeenAt }).seenAt ?? seenAt;
      draw();
    });
  },
};

let settings = watchSettings(host, (next) => {
  settings = next;
  draw();
});

const draw = () => {
  const lead = findLeadForSession(leads, sessionId);
  if (lead) renderLeadDetail(contentRoot, lead, settings.session, seenAt, actions);
  else renderNoLead(contentRoot, NO_LEAD_BODY);
  fitHeight();
};

const fetchLeads = async (): Promise<LeadDetails[]> => {
  const response = await host.serviceRequest({ method: 'GET', path: LEADS_PATH });
  const answer = JSON.parse(response.body) as LeadsAnswer;
  seenAt = answer.seenAt ?? {};
  return answer.leads;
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
        draw();
      },
    });
  } finally {
    refreshing = false;
  }
};

host.onReady((context) => applyHostReady(context, document.documentElement));
void host.onSession((session) => {
  sessionId = session?.id;
  void refresh();
});
