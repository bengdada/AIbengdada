import type { AgentGrowthDelta, AgentPrivateMemory, AgentProfile, TeamSharedMemory } from '@/common/types/agentProfile';

/** Agent profile persistence */
export interface IAgentProfileRepository {
  listProfiles(): Promise<AgentProfile[]>;
  getProfile(id: string): Promise<AgentProfile | null>;
  createProfile(profile: AgentProfile): Promise<AgentProfile>;
  updateProfile(id: string, updates: Partial<AgentProfile>): Promise<AgentProfile>;
  getPrivateMemory(profileId: string): Promise<AgentPrivateMemory | null>;
  upsertPrivateMemory(memory: AgentPrivateMemory): Promise<AgentPrivateMemory>;
  getTeamSharedMemory(teamId: string): Promise<TeamSharedMemory | null>;
  upsertTeamSharedMemory(memory: TeamSharedMemory): Promise<TeamSharedMemory>;
  listGrowthDeltas(profileId: string): Promise<AgentGrowthDelta[]>;
  appendGrowthDelta(delta: AgentGrowthDelta): Promise<AgentGrowthDelta>;
}
