import type { AgentGrowthDelta, AgentPrivateMemory, AgentProfile, TeamSharedMemory } from '@/common/types/agentProfile';
import { getDatabase } from '@process/services/database';
import type { ISqliteDriver } from '@process/services/database/drivers/ISqliteDriver';
import type { IAgentProfileRepository } from './IAgentProfileRepository';

type AgentProfileRow = {
  id: string;
  name: string;
  description: string;
  role_label: string;
  system_prompt: string;
  rules: string;
  dna: string;
  skills: string;
  memory_summary: string;
  growth_summary: string;
  status: AgentProfile['status'];
  source: AgentProfile['source'];
  created_at: number;
  updated_at: number;
};

type AgentPrivateMemoryRow = {
  id: string;
  profile_id: string;
  summary: string;
  updated_at: number;
};

type TeamSharedMemoryRow = {
  id: string;
  team_id: string;
  summary: string;
  updated_at: number;
};

type AgentGrowthDeltaRow = {
  id: string;
  profile_id: string;
  summary: string;
  created_at: number;
};

function rowToProfile(row: AgentProfileRow): AgentProfile {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    roleLabel: row.role_label,
    systemPrompt: row.system_prompt,
    rules: JSON.parse(row.rules) as string[],
    dna: JSON.parse(row.dna) as Record<string, string>,
    skills: JSON.parse(row.skills) as string[],
    memorySummary: row.memory_summary,
    growthSummary: row.growth_summary,
    status: row.status,
    source: row.source,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToPrivateMemory(row: AgentPrivateMemoryRow): AgentPrivateMemory {
  return {
    id: row.id,
    profileId: row.profile_id,
    summary: row.summary,
    updatedAt: row.updated_at,
  };
}

function rowToTeamSharedMemory(row: TeamSharedMemoryRow): TeamSharedMemory {
  return {
    id: row.id,
    teamId: row.team_id,
    summary: row.summary,
    updatedAt: row.updated_at,
  };
}

function rowToGrowthDelta(row: AgentGrowthDeltaRow): AgentGrowthDelta {
  return {
    id: row.id,
    profileId: row.profile_id,
    summary: row.summary,
    createdAt: row.created_at,
  };
}

export class AgentProfileRepository implements IAgentProfileRepository {
  private readonly _driver: ISqliteDriver | undefined;

  constructor(driver?: ISqliteDriver) {
    this._driver = driver;
  }

  private async getDb(): Promise<ISqliteDriver> {
    if (this._driver) return this._driver;
    const aionDb = await getDatabase();
    return aionDb.getDriver();
  }

  async listProfiles(): Promise<AgentProfile[]> {
    const db = await this.getDb();
    const rows = db.prepare('SELECT * FROM agent_profiles ORDER BY updated_at DESC, created_at DESC').all() as AgentProfileRow[];
    return rows.map(rowToProfile);
  }

  async getProfile(id: string): Promise<AgentProfile | null> {
    const db = await this.getDb();
    const row = db.prepare('SELECT * FROM agent_profiles WHERE id = ?').get(id) as AgentProfileRow | undefined;
    return row ? rowToProfile(row) : null;
  }

  async createProfile(profile: AgentProfile): Promise<AgentProfile> {
    const db = await this.getDb();
    db.prepare(
      `INSERT INTO agent_profiles (
        id, name, description, role_label, system_prompt, rules, dna, skills,
        memory_summary, growth_summary, status, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      profile.id,
      profile.name,
      profile.description,
      profile.roleLabel,
      profile.systemPrompt,
      JSON.stringify(profile.rules),
      JSON.stringify(profile.dna),
      JSON.stringify(profile.skills),
      profile.memorySummary,
      profile.growthSummary,
      profile.status,
      profile.source,
      profile.createdAt,
      profile.updatedAt
    );
    return profile;
  }

  async updateProfile(id: string, updates: Partial<AgentProfile>): Promise<AgentProfile> {
    const current = await this.getProfile(id);
    if (!current) throw new Error(`Agent profile "${id}" not found`);

    const merged: AgentProfile = { ...current, ...updates };
    const db = await this.getDb();
    db.prepare(
      `UPDATE agent_profiles
       SET name = ?, description = ?, role_label = ?, system_prompt = ?, rules = ?, dna = ?, skills = ?,
           memory_summary = ?, growth_summary = ?, status = ?, source = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      merged.name,
      merged.description,
      merged.roleLabel,
      merged.systemPrompt,
      JSON.stringify(merged.rules),
      JSON.stringify(merged.dna),
      JSON.stringify(merged.skills),
      merged.memorySummary,
      merged.growthSummary,
      merged.status,
      merged.source,
      merged.updatedAt,
      id
    );
    return merged;
  }

  async getPrivateMemory(profileId: string): Promise<AgentPrivateMemory | null> {
    const db = await this.getDb();
    const row = db.prepare('SELECT * FROM agent_private_memory WHERE profile_id = ?').get(profileId) as
      | AgentPrivateMemoryRow
      | undefined;
    return row ? rowToPrivateMemory(row) : null;
  }

  async upsertPrivateMemory(memory: AgentPrivateMemory): Promise<AgentPrivateMemory> {
    const db = await this.getDb();
    db.prepare(
      `INSERT INTO agent_private_memory (id, profile_id, summary, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(profile_id) DO UPDATE SET
         id = excluded.id,
         summary = excluded.summary,
         updated_at = excluded.updated_at`
    ).run(memory.id, memory.profileId, memory.summary, memory.updatedAt);
    return memory;
  }

  async getTeamSharedMemory(teamId: string): Promise<TeamSharedMemory | null> {
    const db = await this.getDb();
    const row = db.prepare('SELECT * FROM team_shared_memory WHERE team_id = ?').get(teamId) as
      | TeamSharedMemoryRow
      | undefined;
    return row ? rowToTeamSharedMemory(row) : null;
  }

  async upsertTeamSharedMemory(memory: TeamSharedMemory): Promise<TeamSharedMemory> {
    const db = await this.getDb();
    db.prepare(
      `INSERT INTO team_shared_memory (id, team_id, summary, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(team_id) DO UPDATE SET
         id = excluded.id,
         summary = excluded.summary,
         updated_at = excluded.updated_at`
    ).run(memory.id, memory.teamId, memory.summary, memory.updatedAt);
    return memory;
  }

  async listGrowthDeltas(profileId: string): Promise<AgentGrowthDelta[]> {
    const db = await this.getDb();
    const rows = db.prepare('SELECT * FROM agent_growth_deltas WHERE profile_id = ? ORDER BY created_at DESC').all(profileId) as AgentGrowthDeltaRow[];
    return rows.map(rowToGrowthDelta);
  }

  async appendGrowthDelta(delta: AgentGrowthDelta): Promise<AgentGrowthDelta> {
    const db = await this.getDb();
    db.prepare(
      `INSERT INTO agent_growth_deltas (id, profile_id, summary, created_at)
       VALUES (?, ?, ?, ?)`
    ).run(delta.id, delta.profileId, delta.summary, delta.createdAt);
    return delta;
  }
}
