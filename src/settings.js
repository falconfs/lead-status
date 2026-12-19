export const DATA_DIR_FIELD = {
  id: 'dataDir',
  label: 'Datenordner',
  type: 'string',
  description: 'Wird vom Lead-Status-Dienst automatisch gesetzt.',
};

const BAR_CHOICES = [
  { value: 'continuous', label: 'Durchgehend' },
  { value: 'segments', label: 'In Abschnitte geteilt' },
];

const withDescription = (field, description) => (description ? { ...field, description } : field);
const select = (id, label, choices, fallback, description) => withDescription({ id, label, type: 'select', choices, default: fallback }, description);
const toggle = (id, label, fallback = true) => ({ id, label, type: 'boolean', default: fallback });

const PANEL_CONTENT = [
  ['flag', 'Statussymbol'],
  ['sessionTitle', 'Session-Name'],
  ['project', 'Projektname', false],
  ['count', 'Anzahl „x/y“'],
  ['percent', 'Prozentwert'],
  ['age', 'Alter der Meldung'],
  ['summary', 'Zusammenfassung'],
  ['waiting', 'Wartet auf dich'],
  ['blockers', 'Blocker'],
  ['phases', 'Phasenliste'],
  ['phaseDetail', 'Kurzfassung pro Phase'],
  ['openButton', 'Button „Zur Session“'],
  ['jumpButton', 'Button „Zur Frage / Zum Blocker“'],
];

const SESSION_CONTENT = [
  ['count', 'Anzahl „x/y“'],
  ['percent', 'Prozentwert'],
  ['age', 'Alter der Meldung'],
  ['summary', 'Zusammenfassung'],
  ['waiting', 'Wartet auf dich'],
  ['blockers', 'Blocker'],
  ['phases', 'Phasenliste'],
  ['phaseDetail', 'Kurzfassung pro Phase'],
  ['jumpButton', 'Button „Zur Frage / Zum Blocker“'],
];

const contentFields = (scope, scopeLabel, entries) =>
  entries.map(([key, label, fallback]) => toggle(`${scope}.${key}`, `${scopeLabel}: ${label}`, fallback ?? true));

export const SETTING_FIELDS = [
  select('panel.variant', 'Panel: Ansicht', [
    { value: 'cards', label: 'Karten' },
    { value: 'list', label: 'Liste' },
    { value: 'columns', label: 'Spalten nach Zustand' },
  ], 'cards'),
  select('panel.group', 'Panel: Gruppieren nach', [
    { value: 'state', label: 'Zustand' },
    { value: 'project', label: 'Projekt' },
    { value: 'none', label: 'Keine Gruppen' },
  ], 'state', 'Fertige Leads landen immer eingeklappt am Ende.'),
  select('panel.sort', 'Panel: Sortieren innerhalb', [
    { value: 'updated', label: 'Zuletzt gemeldet' },
    { value: 'progress', label: 'Fortschritt, wenig zuerst' },
    { value: 'alpha', label: 'Alphabetisch' },
  ], 'updated', 'Blockierte und wartende Leads bleiben immer oben.'),
  select('panel.bar', 'Panel: Fortschrittsbalken', [...BAR_CHOICES, { value: 'off', label: 'Aus' }], 'continuous'),
  select('panel.buttonStyle', 'Panel: Button „Zur Session“', [
    { value: 'label', label: 'Mit Text' },
    { value: 'icon', label: 'Nur Symbol' },
  ], 'label'),
  toggle('panel.titleWrap', 'Panel: Lange Titel umbrechen', false),
  toggle('panel.expandAttention', 'Panel: Blockierte und wartende aufgeklappt', false),
  { id: 'panel.projects', label: 'Panel: Nur diese Projekte', type: 'string', placeholder: 'project-b, project-a', description: 'Projektnamen mit Komma getrennt. Leer zeigt alle.' },
  ...contentFields('panel', 'Panel', PANEL_CONTENT),
  select('session.bar', 'Sitzung: Fortschrittsbalken', [...BAR_CHOICES, { value: 'off', label: 'Aus' }], 'continuous'),
  ...contentFields('session', 'Sitzung', SESSION_CONTENT),
];

export const manifestOptions = () => [DATA_DIR_FIELD, ...SETTING_FIELDS];

const valueOf = (options, field) => {
  const stored = options?.[field.id];
  if (field.type === 'boolean') return typeof stored === 'boolean' ? stored : field.default;
  if (field.type === 'select') return field.choices.some((choice) => choice.value === stored) ? stored : field.default;
  return typeof stored === 'string' ? stored : '';
};

const parseProjects = (text) => text.split(',').map((name) => name.trim()).filter(Boolean);

const contentOf = (options, scope, entries) =>
  Object.fromEntries(entries.map(([key]) => [key, valueOf(options, SETTING_FIELDS.find((field) => field.id === `${scope}.${key}`))]));

const setting = (options, id) => valueOf(options, SETTING_FIELDS.find((field) => field.id === id));

export const readSettings = (options) => ({
  panel: {
    variant: setting(options, 'panel.variant'),
    group: setting(options, 'panel.group'),
    sort: setting(options, 'panel.sort'),
    bar: setting(options, 'panel.bar'),
    buttonStyle: setting(options, 'panel.buttonStyle'),
    titleWrap: setting(options, 'panel.titleWrap'),
    expandAttention: setting(options, 'panel.expandAttention'),
    projects: parseProjects(setting(options, 'panel.projects')),
    show: contentOf(options, 'panel', PANEL_CONTENT),
  },
  session: {
    bar: setting(options, 'session.bar'),
    show: contentOf(options, 'session', SESSION_CONTENT),
  },
});
