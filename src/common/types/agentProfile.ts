/** Agent profile availability status */
export type AgentProfileStatus = 'active' | 'disabled';

/** Persisted reusable agent profile */
export type AgentProfile = {
  id: string;
  name: string;
  description: string;
  roleLabel: string;
  systemPrompt: string;
  rules: string[];
  dna: Record<string, string>;
  skills: string[];
  memorySummary: string;
  growthSummary: string;
  status: AgentProfileStatus;
  source: 'manual' | 'factory';
  createdAt: number;
  updatedAt: number;
};

/** Persisted private memory summary for a profile */
export type AgentPrivateMemory = {
  id: string;
  profileId: string;
  summary: string;
  updatedAt: number;
};

/** Persisted shared memory summary for a team */
export type TeamSharedMemory = {
  id: string;
  teamId: string;
  summary: string;
  updatedAt: number;
};

/** Persisted growth event summary for a profile */
export type AgentGrowthDelta = {
  id: string;
  profileId: string;
  summary: string;
  createdAt: number;
};

/** Draft profile returned by the factory before persistence */
export type AgentFactoryDraftProfile = {
  name: string;
  roleLabel: string;
  description: string;
  systemPrompt: string;
  rules: string[];
  dna: Record<string, string>;
  skills: string[];
};

/** Draft output for factory-generated profile recommendations */
export type AgentFactoryDraft = {
  mission: string;
  profiles: AgentFactoryDraftProfile[];
};
