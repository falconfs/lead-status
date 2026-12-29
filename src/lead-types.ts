export type LeadPhase = { title: string; state: 'done' | 'running' | 'open'; detail: string };

export type LeadDetails = {
  sessionId: string;
  title: string;
  sessionTitle: string;
  project: string;
  updatedAt: number;
  turnStartedAt: number;
  stale: boolean;
  jumpMessageId: string | null;
  summary: string;
  percent: number;
  done: number;
  total: number;
  phases: LeadPhase[];
  waiting: string[];
  blockers: string[];
};

export type SeenAt = Record<string, number>;

export type PluginOptions = Record<string, string | number | boolean>;

export type LeadsAnswer = { leads: LeadDetails[]; seenAt: SeenAt; dataDir: string; options?: PluginOptions };
