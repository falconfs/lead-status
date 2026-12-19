import { attentionOf } from './attention.js';

const MARK_TEXT_MAX = 200;
const ELLIPSIS = '…';

const cut = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1)}${ELLIPSIS}`);
const listText = (texts) => texts.join(', ');

const MARKS = {
  blocked: (lead) => ({ icon: 'flag', tone: 'error', text: `${lead.title}: Blockiert: ${listText(lead.blockers)}` }),
  waiting: (lead) => ({ icon: 'flag', tone: 'warning', text: `${lead.title}: Wartet auf dich: ${listText(lead.waiting.map((item) => item.text))}` }),
  fresh: (lead) => ({ icon: 'checkbox-circle', tone: 'success', text: `${lead.title}: Neu fertig` }),
  running: (lead) => ({ icon: 'flag', tone: 'info', text: `${lead.title}: ${lead.done}/${lead.total}` }),
  done: () => null,
};

const buildLeadMark = (lead, seenAt) => {
  const mark = MARKS[attentionOf(lead, seenAt)](lead);
  return { sessionId: lead.sessionId, mark: mark ? { ...mark, text: cut(mark.text, MARK_TEXT_MAX) } : null };
};

export const buildMarks = (leads, seenAt) => leads.map((lead) => buildLeadMark(lead, seenAt));
