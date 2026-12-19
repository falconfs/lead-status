import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';
import { renderLeadDetail, renderNoLead, type PanelActions } from '../src/render.js';
import { refreshLeads } from '../src/refresh.js';
import { syncPlanLeads } from '../src/plan-sync.js';
import { findLeadForSession } from '../src/lead-view.js';
import { watchSettings } from '../src/host-settings.js';
import type { LeadDetails, LeadsAnswer, SeenAt } from '../src/lead-types.js';

const LEADS_PATH = '/leads';
const SEEN_PATH = '/seen';
const NO_LEAD_BODY = 'Diese Session ist keine Lead-Session.';
const COLLAPSED_HEIGHT = 24;

const host = connectHost();
const root = document.querySelector<HTMLElement>('#root')!;
root.style.padding = '4px 8px';

let sessionId: string | undefined;
let leads: LeadDetails[] = [];
let seenAt: SeenAt = {};

const fitHeight = () => {
  const isLead = findLeadForSession(leads, sessionId) !== null;
  void host.setHeight(isLead ? Math.ceil(root.getBoundingClientRect().height) : COLLAPSED_HEIGHT);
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
  if (lead) renderLeadDetail(root, lead, settings.session, seenAt, actions);
  else renderNoLead(root, NO_LEAD_BODY);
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
