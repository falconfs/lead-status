export type LeadPhase = { title: string; state: 'done' | 'running' | 'open'; detail: string };

export type LeadDetails = {
  sessionId: string;
  title: string;
  sessionTitle: string;
  project: string;
  updatedAt: number;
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

export type LeadsAnswer = { leads: LeadDetails[]; seenAt: SeenAt; dataDir: string };
