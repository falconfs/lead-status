import { contentMatrix, settingsSections } from './settings.js';
import { element, installStyle } from './render.js';
import type { PluginOptions } from './lead-types.js';

type OptionValue = string | boolean;
type Field = { id: string; label: string; type: string; description?: string; placeholder?: string; default?: OptionValue; choices?: { value: string; label: string }[] };
type MatrixRow = { key: string; label: string; panel: Field | null; session: Field | null };
export type SaveOption = (id: string, value: OptionValue) => void;

const TEXT_SAVE_DELAY_MS = 600;
const CONTENT_TITLE = 'Inhalt';
const PANEL_COLUMN = 'Panel';
const SESSION_COLUMN = 'Sitzung';

const currentValue = (field: Field, options: PluginOptions): OptionValue => {
  const stored = options[field.id];
  if (field.type === 'boolean') return typeof stored === 'boolean' ? stored : Boolean(field.default);
  if (typeof stored === 'string') return stored;
  return typeof field.default === 'string' ? field.default : '';
};

const checkbox = (field: Field, options: PluginOptions, save: SaveOption): HTMLInputElement => {
  const input = element('input');
  input.type = 'checkbox';
  input.checked = currentValue(field, options) === true;
  input.setAttribute('aria-label', field.label);
  input.addEventListener('change', () => save(field.id, input.checked));
  return input;
};

const selectInput = (field: Field, options: PluginOptions, save: SaveOption): HTMLSelectElement => {
  const select = element('select', 'ls-input');
  for (const choice of field.choices ?? []) select.append(new Option(choice.label, choice.value));
  select.value = String(currentValue(field, options));
  select.addEventListener('change', () => save(field.id, select.value));
  return select;
};

const textInput = (field: Field, options: PluginOptions, save: SaveOption): HTMLInputElement => {
  const input = element('input', 'ls-input');
  input.type = 'text';
  input.value = String(currentValue(field, options));
  if (field.placeholder) input.placeholder = field.placeholder;
  let timer: ReturnType<typeof setTimeout> | undefined;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => save(field.id, input.value), TEXT_SAVE_DELAY_MS);
  });
  return input;
};

const controlFor = (field: Field, options: PluginOptions, save: SaveOption): HTMLElement => {
  if (field.type === 'boolean') return checkbox(field, options, save);
  if (field.type === 'select') return selectInput(field, options, save);
  return textInput(field, options, save);
};

const fieldRow = (field: Field, options: PluginOptions, save: SaveOption): HTMLElement => {
  const row = element('label', 'ls-set-row');
  const text = element('span', 'ls-set-text');
  text.append(element('span', undefined, field.label));
  if (field.description) text.append(element('span', 'ls-set-hint', field.description));
  row.append(text, controlFor(field, options, save));
  return row;
};

const section = (title: string, children: HTMLElement[]): HTMLElement => {
  const node = element('section', 'ls-set-section');
  node.append(element('h3', 'ls-set-title', title), ...children);
  return node;
};

const matrixCell = (field: Field | null, options: PluginOptions, save: SaveOption): HTMLElement => {
  const cell = element('td');
  cell.append(field ? checkbox(field, options, save) : element('span', 'ls-meta', '–'));
  return cell;
};

const contentTable = (options: PluginOptions, save: SaveOption): HTMLElement => {
  const table = element('table', 'ls-set-table');
  const head = element('tr');
  head.append(element('th'), element('th', undefined, PANEL_COLUMN), element('th', undefined, SESSION_COLUMN));
  table.append(head);
  for (const row of contentMatrix() as MatrixRow[]) {
    const line = element('tr');
    line.append(element('td', undefined, row.label), matrixCell(row.panel, options, save), matrixCell(row.session, options, save));
    table.append(line);
  }
  return table;
};

export const renderSettingsPage = (root: HTMLElement, options: PluginOptions, save: SaveOption) => {
  installStyle();
  const sections = (settingsSections() as { title: string; fields: Field[] }[])
    .map(({ title, fields }) => section(title, fields.map((field) => fieldRow(field, options, save))));
  const page = element('div', 'ls-settings');
  page.append(...sections, section(CONTENT_TITLE, [contentTable(options, save)]));
  root.replaceChildren(page);
};
