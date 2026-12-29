import { ATTENTION, attentionOf, groupLeads } from './attention.js';
import { ageText } from './age.js';
import { barSegments } from './progress-bar.js';
import type { LeadDetails, LeadPhase, SeenAt } from './lead-types.js';

type Attention = keyof typeof ATTENTION;
type BarStyle = 'continuous' | 'segments' | 'off';

export type PanelSettings = {
  variant: 'cards' | 'list' | 'columns';
  group: 'state' | 'project' | 'none';
  sort: 'updated' | 'progress' | 'alpha';
  bar: BarStyle;
  buttonStyle: 'label' | 'icon';
  titleWrap: boolean;
  expandAttention: boolean;
  projects: string[];
  show: Record<string, boolean>;
};

export type SessionSettings = { bar: BarStyle; show: Record<string, boolean> };

export type LabelSetter = (label: string, temporary: boolean) => void;

export type PanelActions = {
  openSession: (sessionId: string) => void;
  jump: (lead: LeadDetails) => void;
  markSeen: (sessionId: string) => void;
  requestReport?: (lead: LeadDetails, showLabel: LabelSetter) => Promise<void>;
};

const REQUEST_BUTTON_LABEL = 'Status anfordern';
const RESULT_LABEL_MS = 2500;

type RequestState = { label: string; busy: boolean; timer?: ReturnType<typeof setTimeout> };
const requestStates = new Map<string, RequestState>();

const findRequestButton = (sessionId: string): HTMLButtonElement | null =>
  document.querySelector<HTMLButtonElement>(`button[data-request-for="${CSS.escape(sessionId)}"]`);

const paintRequestButton = (sessionId: string) => {
  const node = findRequestButton(sessionId);
  const state = requestStates.get(sessionId);
  if (!node) return;
  node.textContent = state?.label ?? REQUEST_BUTTON_LABEL;
  node.disabled = state?.busy ?? false;
};

const requestButton = (lead: LeadDetails, request: NonNullable<PanelActions['requestReport']>): HTMLButtonElement => {
  const node = button(REQUEST_BUTTON_LABEL, async () => {
    if (requestStates.get(lead.sessionId)?.busy) return;
    requestStates.set(lead.sessionId, { label: REQUEST_BUTTON_LABEL, busy: true });
    try {
      await request(lead, (label, temporary) => {
        const state = requestStates.get(lead.sessionId) ?? { label, busy: true };
        clearTimeout(state.timer);
        state.label = label;
        if (temporary) {
          state.timer = setTimeout(() => {
            requestStates.delete(lead.sessionId);
            paintRequestButton(lead.sessionId);
          }, RESULT_LABEL_MS);
        }
        requestStates.set(lead.sessionId, state);
        paintRequestButton(lead.sessionId);
      });
    } finally {
      const state = requestStates.get(lead.sessionId);
      if (state) state.busy = false;
      paintRequestButton(lead.sessionId);
    }
  });
  node.dataset.requestFor = lead.sessionId;
  node.title = 'Bittet die Session, ihren Stand mit lead_status neu zu melden';
  const state = requestStates.get(lead.sessionId);
  if (state) {
    node.textContent = state.label;
    node.disabled = state.busy;
  }
  return node;
};

type Group = { id: string; label: string | null; tone: string | null; leads: LeadDetails[]; collapsible: boolean };

const PHASE_LABELS: Record<LeadPhase['state'], string> = { done: 'erledigt', running: 'läuft', open: 'offen' };
const NO_DETAIL = 'Keine Kurzfassung gemeldet.';
const STYLE_ID = 'lead-status-style';

const ICONS = {
  flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22V3"/><path d="M5 4h12l-2 4 2 4H5"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
  open: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>',
};

const STYLE = `
.ls-root { display: flex; flex-direction: column; gap: 14px; font-weight: 400; }
.ls-group-head { display: flex; align-items: center; gap: 8px; color: var(--oc-muted); font-size: .78em; text-transform: uppercase; letter-spacing: .04em; margin: 0 0 8px; }
.ls-group-head[data-collapsible] { cursor: pointer; }
.ls-count { background: var(--oc-subtle); border-radius: 10px; padding: 0 7px; text-transform: none; }
.ls-chev { transition: transform .15s; }
.ls-group[data-collapsed] .ls-chev { transform: rotate(-90deg); }
.ls-group[data-collapsed] .ls-group-body { display: none; }
.ls-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 340px)); gap: 12px; align-items: start; }
.ls-card { background: var(--oc-elevated, var(--oc-subtle)); color: var(--oc-elevated-fg, var(--oc-fg)); border: 1px solid var(--oc-border); border-radius: var(--oc-radius, 8px); box-shadow: 0 1px 2px rgba(0, 0, 0, .25); }
.ls-card[data-attention='blocked'] { border-color: color-mix(in srgb, var(--oc-error) 55%, var(--oc-border)); }
.ls-card[data-attention='waiting'] { border-color: color-mix(in srgb, var(--oc-warning) 45%, var(--oc-border)); }
.ls-card[data-attention='fresh'] { border-color: color-mix(in srgb, var(--oc-success) 55%, var(--oc-border)); }
.ls-card-sum { padding: 11px 12px; display: flex; flex-direction: column; gap: 7px; cursor: pointer; }
.ls-card-body { display: none; padding: 0 12px 12px; flex-direction: column; gap: 6px; }
.ls-card[data-open] .ls-card-body { display: flex; }
.ls-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ls-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ls-wrap .ls-title { white-space: normal; }
.ls-meta { color: var(--oc-muted); font-size: .85em; white-space: nowrap; }
.ls-sub { color: var(--oc-muted); font-size: .82em; display: flex; flex-wrap: wrap; gap: 0 6px; }
.ls-sub > span + span::before { content: '· '; }
.ls-icon { width: 16px; height: 16px; flex: none; display: inline-flex; }
.ls-icon svg { width: 100%; height: 100%; }
.ls-tone-error { color: var(--oc-error); } .ls-tone-warning { color: var(--oc-warning); } .ls-tone-info { color: var(--oc-info); } .ls-tone-success { color: var(--oc-success); } .ls-tone-muted { color: var(--oc-muted); }
.ls-bar { height: 5px; border-radius: 3px; background: var(--oc-subtle); overflow: hidden; display: flex; gap: 2px; }
.ls-bar > span { display: block; height: 100%; background: var(--oc-primary); }
.ls-bar[data-style='segments'] { background: transparent; }
.ls-bar[data-style='segments'] > span { flex: 1; border-radius: 2px; background: var(--oc-subtle); }
.ls-bar[data-style='segments'] > span[data-state='done'] { background: var(--oc-primary); }
.ls-bar[data-style='segments'] > span[data-state='running'] { background: color-mix(in srgb, var(--oc-primary) 45%, var(--oc-subtle)); }
[data-attention='fresh'] .ls-bar > span, [data-attention='fresh'] .ls-bar[data-style='segments'] > span[data-state='done'] { background: var(--oc-success); }
.ls-chip { font-size: .78em; border-radius: 10px; padding: 1px 8px; white-space: nowrap; background: color-mix(in srgb, var(--oc-success) 18%, transparent); color: var(--oc-success); }
.ls-btn { flex: none; font: inherit; font-size: .8em; color: var(--oc-primary-text, var(--oc-primary)); background: transparent; border: 1px solid var(--oc-border); border-radius: 6px; padding: 1px 8px; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; }
.ls-btn:hover { background: var(--oc-hover, var(--oc-subtle)); }
.ls-btn[data-icon] { padding: 2px 5px; }
.ls-btn[data-tone='error'] { color: var(--oc-error-text, var(--oc-error)); }
.ls-btn[data-tone='warning'] { color: var(--oc-warning-text, var(--oc-warning)); }
.ls-btn[data-tone='success'] { color: var(--oc-success-text, var(--oc-success)); }
.ls-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.ls-note { margin: 0; font-size: .92em; }
.ls-note[data-tone='muted'] { color: var(--oc-muted); }
.ls-note[data-tone='warning'] { color: var(--oc-warning-text, var(--oc-warning)); }
.ls-note[data-tone='error'] { color: var(--oc-error-text, var(--oc-error)); }
.ls-note[data-tone='stale'] { color: var(--oc-muted); text-decoration: line-through; text-decoration-color: color-mix(in srgb, var(--oc-muted) 60%, transparent); }
.ls-phases { display: flex; flex-direction: column; }
.ls-phase > summary { display: flex; align-items: center; gap: 8px; cursor: pointer; list-style: none; padding: 3px 0; font-size: .92em; }
.ls-phase > summary::-webkit-details-marker { display: none; }
.ls-phase > summary::before { content: '\\203A'; color: var(--oc-muted); width: .7em; transition: transform .15s; }
.ls-phase[open] > summary::before { transform: rotate(90deg); }
.ls-phases[data-plain] .ls-phase > summary { cursor: default; }
.ls-phases[data-plain] .ls-phase > summary::before { content: none; }
.ls-card .ls-phase, .ls-row .ls-phase { border-top: 1px solid var(--oc-border); }
.ls-phase-title { flex: 1; min-width: 0; }
.ls-detail { margin: 0 0 6px 1.5em; color: var(--oc-muted); font-size: .88em; }
.ls-dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.ls-dot[data-state='done'] { background: var(--oc-success); }
.ls-dot[data-state='running'] { background: var(--oc-info); }
.ls-dot[data-state='open'] { background: var(--oc-border); }
.ls-list { background: var(--oc-elevated, var(--oc-subtle)); border: 1px solid var(--oc-border); border-radius: var(--oc-radius, 8px); overflow: hidden; box-shadow: 0 1px 2px rgba(0, 0, 0, .25); }
.ls-row + .ls-row { border-top: 1px solid var(--oc-border); }
.ls-row[data-attention='blocked'] { box-shadow: inset 3px 0 0 var(--oc-error); }
.ls-row[data-attention='waiting'] { box-shadow: inset 3px 0 0 var(--oc-warning); }
.ls-row[data-attention='fresh'] { box-shadow: inset 3px 0 0 var(--oc-success); }
.ls-row-sum { display: grid; grid-template-columns: 16px minmax(0, 1fr) minmax(70px, 140px) auto; gap: 10px; align-items: center; padding: 8px 12px; cursor: pointer; }
.ls-row-sum:hover { background: var(--oc-hover, transparent); }
.ls-row-main { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ls-row-progress { display: flex; flex-direction: column; gap: 3px; }
.ls-row-body { display: none; padding: 0 12px 12px 38px; flex-direction: column; gap: 6px; }
.ls-row[data-open] .ls-row-body { display: flex; }
@media (max-width: 520px) { .ls-row-sum { grid-template-columns: 16px minmax(0, 1fr) auto; } .ls-row-progress { display: none; } }
.ls-board { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(240px, 300px); gap: 12px; overflow-x: auto; align-items: start; padding-bottom: 6px; }
.ls-col { background: color-mix(in srgb, var(--oc-subtle) 70%, transparent); border-radius: var(--oc-radius, 8px); padding: 8px; display: flex; flex-direction: column; gap: 8px; }
.ls-col-head { display: flex; align-items: center; gap: 6px; font-size: .85em; color: var(--oc-muted); padding: 2px 4px; }
.ls-col-head .ls-count { margin-left: auto; }
.ls-col-head[data-collapsible] { cursor: pointer; }
@media (max-width: 520px) { .ls-board { grid-auto-flow: row; grid-auto-columns: auto; } }
.ls-lead { display: flex; flex-direction: column; gap: 8px; }
.ls-progress { display: flex; justify-content: flex-end; gap: 8px; }
.ls-settings { display: flex; flex-direction: column; gap: 14px; max-width: 560px; }
.ls-set-section { background: var(--oc-elevated, var(--oc-subtle)); border: 1px solid var(--oc-border); border-radius: var(--oc-radius, 8px); padding: 4px 12px 8px; }
.ls-set-title { font-size: .78em; font-weight: 400; color: var(--oc-muted); text-transform: uppercase; letter-spacing: .04em; margin: 8px 0 4px; }
.ls-set-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 7px 0; }
.ls-set-row + .ls-set-row { border-top: 1px solid var(--oc-border); }
.ls-set-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ls-set-hint { color: var(--oc-muted); font-size: .8em; }
.ls-input { font: inherit; font-size: .9em; color: var(--oc-fg); background: var(--oc-bg); border: 1px solid var(--oc-border); border-radius: 6px; padding: 3px 6px; max-width: 55%; }
.ls-set-table { width: 100%; border-collapse: collapse; font-size: .92em; }
.ls-set-table th { font-weight: 400; color: var(--oc-muted); font-size: .85em; text-align: center; padding: 4px; }
.ls-set-table td { padding: 6px 4px; border-top: 1px solid var(--oc-border); }
.ls-set-table td + td { text-align: center; width: 70px; }
`;

export const element = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const installStyle = () => {
  if (document.getElementById(STYLE_ID)) return;
  const style = element('style');
  style.id = STYLE_ID;
  style.textContent = STYLE;
  document.head.append(style);
};

const iconNode = (name: keyof typeof ICONS, tone?: string): HTMLElement => {
  const node = element('span', `ls-icon${tone ? ` ls-tone-${tone}` : ''}`);
  node.innerHTML = ICONS[name];
  return node;
};

const STATUS_ICONS: Record<Attention, { icon: keyof typeof ICONS; tone: string }> = {
  blocked: { icon: 'flag', tone: 'error' },
  waiting: { icon: 'flag', tone: 'warning' },
  fresh: { icon: 'check', tone: 'success' },
  running: { icon: 'flag', tone: 'info' },
  done: { icon: 'flag', tone: 'muted' },
};

const button = (label: string, onClick: () => void, tone?: string): HTMLButtonElement => {
  const node = element('button', 'ls-btn', label);
  node.type = 'button';
  if (tone) node.dataset.tone = tone;
  node.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return node;
};

const renderBar = (lead: LeadDetails, style: BarStyle): HTMLElement | null => {
  if (style === 'off') return null;
  const bar = element('div', 'ls-bar');
  bar.dataset.style = style;
  if (style === 'segments' && lead.phases.length > 0) {
    barSegments(lead.phases).forEach((state: string) => {
      const segment = element('span');
      segment.dataset.state = state;
      bar.append(segment);
    });
    return bar;
  }
  bar.dataset.style = 'continuous';
  const fill = element('span');
  fill.style.width = `${lead.percent}%`;
  bar.append(fill);
  return bar;
};

const progressText = (lead: LeadDetails, show: Record<string, boolean>): string =>
  [show.count ? `${lead.done}/${lead.total}` : '', show.percent ? `${lead.percent} %` : ''].filter(Boolean).join(' · ');

const metaNode = (text: string): HTMLElement | null => (text ? element('span', 'ls-meta', text) : null);

const append = (parent: HTMLElement, ...children: (HTMLElement | null)[]) => {
  children.forEach((child) => { if (child) parent.append(child); });
};

const STALE_SUFFIX = 'vermutlich erledigt';
const staleLabel = (lead: LeadDetails, label: string): string => (lead.stale ? `${label} (${STALE_SUFFIX})` : label);

const renderNotes = (lead: LeadDetails, show: Record<string, boolean>): HTMLElement[] => {
  const note = (text: string, tone: string) => {
    const node = element('p', 'ls-note', text);
    node.dataset.tone = tone;
    return node;
  };
  return [
    ...(show.summary && lead.summary ? [note(lead.summary, 'muted')] : []),
    ...(show.blockers && lead.blockers.length > 0 ? [note(`${staleLabel(lead, 'Blockiert')}: ${lead.blockers.join(', ')}`, lead.stale ? 'stale' : 'error')] : []),
    ...(show.waiting && lead.waiting.length > 0 ? [note(`${staleLabel(lead, 'Wartet auf dich')}: ${lead.waiting.join(' · ')}`, lead.stale ? 'stale' : 'warning')] : []),
  ];
};

const renderPhases = (lead: LeadDetails, show: Record<string, boolean>): HTMLElement | null => {
  if (!show.phases) return null;
  const list = element('div', 'ls-phases');
  if (!show.phaseDetail) list.dataset.plain = '';
  if (lead.phases.length === 0) list.append(element('p', 'ls-note', 'Noch keine Phasen gemeldet.'));
  lead.phases.forEach((phase) => {
    const item = element('details', 'ls-phase');
    const summary = element('summary');
    const dot = element('span', 'ls-dot');
    dot.dataset.state = phase.state;
    summary.append(dot, element('span', 'ls-phase-title', phase.title), element('span', 'ls-meta', PHASE_LABELS[phase.state]));
    if (!show.phaseDetail) summary.addEventListener('click', (event) => event.preventDefault());
    item.append(summary);
    if (show.phaseDetail) item.append(element('p', 'ls-detail', phase.detail || NO_DETAIL));
    list.append(item);
  });
  return list;
};

const renderActions = (lead: LeadDetails, show: Record<string, boolean>, attention: Attention, actions: PanelActions): HTMLElement | null => {
  const row = element('div', 'ls-actions');
  if (show.jumpButton && lead.jumpMessageId && (attention === 'blocked' || attention === 'waiting')) {
    const blocked = attention === 'blocked';
    row.append(button(blocked ? 'Zum Blocker' : 'Zur Frage', () => actions.jump(lead), blocked ? 'error' : 'warning'));
  }
  if (actions.requestReport) row.append(requestButton(lead, actions.requestReport));
  return row.childElementCount > 0 ? row : null;
};

const renderBody = (lead: LeadDetails, show: Record<string, boolean>, attention: Attention, actions: PanelActions, className: string): HTMLElement => {
  const body = element('div', className);
  append(body, ...renderNotes(lead, show), renderActions(lead, show, attention, actions), renderPhases(lead, show));
  return body;
};

const seenButton = (lead: LeadDetails, attention: Attention, actions: PanelActions): HTMLElement => {
  const node = button('Gesehen', () => actions.markSeen(lead.sessionId), attention === 'fresh' ? 'success' : undefined);
  node.title = attention === 'fresh' ? 'Als gesehen markieren' : 'Bereits gesehen oder noch nicht fertig';
  return node;
};

const openButton = (lead: LeadDetails, settings: PanelSettings, actions: PanelActions): HTMLElement | null => {
  if (!settings.show.openButton) return null;
  const open = () => {
    actions.markSeen(lead.sessionId);
    actions.openSession(lead.sessionId);
  };
  if (settings.buttonStyle === 'icon') {
    const node = button('', open);
    node.dataset.icon = '';
    node.title = 'Zur Session';
    node.append(iconNode('open'));
    return node;
  }
  return button('Zur Session', open);
};

const subLine = (lead: LeadDetails, show: Record<string, boolean>, now: number): HTMLElement | null => {
  const parts = [
    show.sessionTitle && lead.sessionTitle && lead.sessionTitle !== lead.title ? lead.sessionTitle : '',
    show.project ? lead.project : '',
    show.age ? ageText(lead.updatedAt, now) : '',
  ].filter(Boolean);
  if (parts.length === 0) return null;
  const line = element('div', 'ls-sub');
  parts.forEach((part) => line.append(element('span', '', part)));
  return line;
};

const statusIcon = (attention: Attention, show: Record<string, boolean>): HTMLElement | null =>
  (show.flag ? iconNode(STATUS_ICONS[attention].icon, STATUS_ICONS[attention].tone) : null);

const freshChip = (attention: Attention): HTMLElement | null => (attention === 'fresh' ? element('span', 'ls-chip', 'Neu fertig') : null);

type RenderContext = { settings: PanelSettings; actions: PanelActions; seenAt: SeenAt; open: Set<string>; now: number };

const isOpen = (lead: LeadDetails, attention: Attention, context: RenderContext) =>
  context.open.has(lead.sessionId) || (context.settings.expandAttention && (attention === 'blocked' || attention === 'waiting'));

const toggleOpen = (node: HTMLElement, lead: LeadDetails, context: RenderContext) => () => {
  if (context.open.has(lead.sessionId)) context.open.delete(lead.sessionId);
  else context.open.add(lead.sessionId);
  node.toggleAttribute('data-open');
};

const renderCard = (lead: LeadDetails, context: RenderContext, compact: boolean): HTMLElement => {
  const { settings, actions, now } = context;
  const show = settings.show;
  const attention = attentionOf(lead, context.seenAt) as Attention;
  const card = element('div', `ls-card${settings.titleWrap ? ' ls-wrap' : ''}`);
  card.dataset.attention = attention;
  card.dataset.sessionId = lead.sessionId;
  if (isOpen(lead, attention, context)) card.dataset.open = '';
  const summary = element('div', 'ls-card-sum');
  summary.addEventListener('click', toggleOpen(card, lead, context));
  const head = element('div', 'ls-head');
  const title = element('span', 'ls-title', lead.title);
  title.title = lead.title;
  append(head, statusIcon(attention, show), title, compact ? null : metaNode(progressText(lead, show)), seenButton(lead, attention, actions), openButton(lead, settings, actions));
  summary.append(head);
  if (compact) {
    const second = element('div', 'ls-head');
    append(second, freshChip(attention), element('span', 'ls-title'), metaNode(progressText(lead, show)));
    summary.append(second);
  } else if (attention === 'fresh') {
    const chipRow = element('div');
    append(chipRow, freshChip(attention));
    summary.append(chipRow);
  }
  append(summary, subLine(lead, show, now), renderBar(lead, settings.bar));
  card.append(summary, renderBody(lead, show, attention, actions, 'ls-card-body'));
  return card;
};

const renderRow = (lead: LeadDetails, context: RenderContext): HTMLElement => {
  const { settings, actions, now } = context;
  const show = settings.show;
  const attention = attentionOf(lead, context.seenAt) as Attention;
  const row = element('div', `ls-row${settings.titleWrap ? ' ls-wrap' : ''}`);
  row.dataset.attention = attention;
  if (isOpen(lead, attention, context)) row.dataset.open = '';
  const summary = element('div', 'ls-row-sum');
  summary.addEventListener('click', toggleOpen(row, lead, context));
  const iconCell = element('span');
  append(iconCell, statusIcon(attention, show));
  const main = element('div', 'ls-row-main');
  const head = element('div', 'ls-head');
  const title = element('span', 'ls-title', lead.title);
  title.title = lead.title;
  append(head, title, freshChip(attention));
  append(main, head, subLine(lead, show, now));
  const progress = element('div', 'ls-row-progress');
  append(progress, renderBar(lead, settings.bar), metaNode(progressText(lead, show)));
  const buttons = element('div', 'ls-actions');
  append(buttons, seenButton(lead, attention, actions), openButton(lead, settings, actions));
  summary.append(iconCell, main, progress, buttons);
  row.append(summary, renderBody(lead, show, attention, actions, 'ls-row-body'));
  return row;
};

const groupHead = (group: Group, collapsed: Set<string>, onToggle: () => void, className: string): HTMLElement => {
  const head = element('div', className);
  if (group.collapsible) {
    head.dataset.collapsible = '';
    head.append(element('span', 'ls-chev', '▾'));
    head.addEventListener('click', onToggle);
  }
  if (group.tone) {
    const dot = element('span', 'ls-dot');
    dot.style.background = `var(--oc-${group.tone === 'muted' ? 'border' : group.tone})`;
    head.append(dot);
  }
  head.append(element('span', '', group.label ?? 'Aktiv'), element('span', 'ls-count', String(group.leads.length)));
  return head;
};

export type PanelView = { collapsed: Set<string>; open: Set<string>; rerender: () => void };

const renderGrouped = (groups: Group[], view: PanelView, inner: (leads: LeadDetails[]) => HTMLElement): HTMLElement => {
  const root = element('div', 'ls-root');
  groups.forEach((group) => {
    const section = element('section', 'ls-group');
    if (group.collapsible && view.collapsed.has(group.id)) section.dataset.collapsed = '';
    const toggle = () => {
      if (view.collapsed.has(group.id)) view.collapsed.delete(group.id);
      else view.collapsed.add(group.id);
      section.toggleAttribute('data-collapsed');
    };
    if (group.label || group.collapsible) section.append(groupHead(group, view.collapsed, toggle, 'ls-group-head'));
    const body = element('div', 'ls-group-body');
    body.append(inner(group.leads));
    section.append(body);
    root.append(section);
  });
  return root;
};

const renderBoard = (groups: Group[], view: PanelView, context: RenderContext): HTMLElement => {
  const board = element('div', 'ls-board');
  groups.forEach((group) => {
    const column = element('div', 'ls-col');
    const collapsed = group.collapsible && view.collapsed.has(group.id);
    column.append(groupHead(group, view.collapsed, () => {
      if (view.collapsed.has(group.id)) view.collapsed.delete(group.id);
      else view.collapsed.add(group.id);
      view.rerender();
    }, 'ls-col-head'));
    if (collapsed) column.append(element('div', 'ls-sub', 'Eingeklappt, Spaltenkopf antippen.'));
    else group.leads.forEach((lead) => column.append(renderCard(lead, context, true)));
    board.append(column);
  });
  return board;
};

export const filterByProjects = (leads: LeadDetails[], projects: string[]) =>
  (projects.length === 0 ? leads : leads.filter((lead) => projects.includes(lead.project)));

export const renderPanel = (root: HTMLElement, leads: LeadDetails[], settings: PanelSettings, seenAt: SeenAt, view: PanelView, actions: PanelActions) => {
  installStyle();
  const context: RenderContext = { settings, actions, seenAt, open: view.open, now: Date.now() };
  const groups = groupLeads(filterByProjects(leads, settings.projects), settings, seenAt) as Group[];
  if (settings.variant === 'columns') {
    root.replaceChildren(renderBoard(groups, view, context));
    return;
  }
  if (settings.variant === 'list') {
    root.replaceChildren(renderGrouped(groups, view, (items) => {
      const list = element('div', 'ls-list');
      items.forEach((lead) => list.append(renderRow(lead, context)));
      return list;
    }));
    return;
  }
  root.replaceChildren(renderGrouped(groups, view, (items) => {
    const grid = element('div', 'ls-grid');
    items.forEach((lead) => grid.append(renderCard(lead, context, false)));
    return grid;
  }));
};

export const renderLeadDetail = (root: HTMLElement, lead: LeadDetails, settings: SessionSettings, seenAt: SeenAt, actions: PanelActions, leading?: HTMLElement) => {
  installStyle();
  const show = settings.show;
  const attention = attentionOf(lead, seenAt) as Attention;
  const container = element('div', 'ls-lead');
  container.dataset.attention = attention;
  const progress = element('div', 'ls-progress');
  append(progress, leading ?? null, metaNode(show.age ? ageText(lead.updatedAt, Date.now()) : ''), metaNode(progressText(lead, show)));
  const sessionActions = renderActions(lead, show, attention, actions) ?? element('div', 'ls-actions');
  if (attention === 'fresh') sessionActions.prepend(seenButton(lead, attention, actions));
  append(container, progress.childElementCount > 0 ? progress : null, renderBar(lead, settings.bar), ...renderNotes(lead, show), sessionActions.childElementCount > 0 ? sessionActions : null, renderPhases(lead, show));
  root.replaceChildren(container);
};

export const renderNoLead = (root: HTMLElement, body: string, leading?: HTMLElement) => {
  installStyle();
  root.replaceChildren(...(leading ? [leading] : []), element('p', 'ls-note', body));
};
