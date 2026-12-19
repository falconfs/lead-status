import type { connectHost } from '@openchamber/sdk';
import { buildLeads } from './lead-model.js';
import { readAllKnowledge } from './knowledge-pages.js';
import { sessionInfoOf, subagentIdsOf } from './exclude-sessions.js';

type Host = ReturnType<typeof connectHost>;

const SNAPSHOT_PATH = '/snapshot';

const loadKnowledge = async (host: Host) => {
  const projects = await host.listProjects();
  return Promise.all(projects.projects.map(async (project) => ({
    projectId: project.id,
    ...(await readAllKnowledge((projectId, offsets) => host.listKnowledge(projectId, offsets), project.id)),
  })));
};

const loadSessions = async (host: Host) => {
  const projects = await host.listProjects();
  const perProject = await Promise.all(projects.projects.map(async (project) => ({
    name: project.name,
    sessions: (await host.listSessions(project.id)).sessions,
  })));
  const sessions = perProject.flatMap((entry) => entry.sessions);
  const sessionInfo = Object.assign({}, ...perProject.map((entry) => sessionInfoOf(entry.sessions, entry.name)));
  return { subagentIds: subagentIdsOf(sessions), sessionInfo };
};

export const syncPlanLeads = async (host: Host): Promise<void> => {
  const [knowledge, sessions] = await Promise.all([loadKnowledge(host), loadSessions(host)]);
  const leads = buildLeads(knowledge.map((entry) => ({ projectId: entry.projectId, plans: entry.plans, todos: entry.todos })));
  await host.serviceRequest({ method: 'POST', path: SNAPSHOT_PATH, body: JSON.stringify({ leads, ...sessions }) });
};
