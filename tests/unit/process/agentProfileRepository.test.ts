import { beforeEach, describe, expect, it } from 'vitest';
import type { AgentGrowthDelta, AgentPrivateMemory, AgentProfile, TeamSharedMemory } from '@/common/types/agentProfile';
import { AgentProfileRepository } from '@process/team/repository/AgentProfileRepository';
import type { ISqliteDriver, IStatement } from '@process/services/database/drivers/ISqliteDriver';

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

class FakeStatement implements IStatement {
  constructor(
    private readonly handlers: {
      get?: (...args: unknown[]) => unknown;
      all?: (...args: unknown[]) => unknown[];
      run?: (...args: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
    }
  ) {}

  get(...args: unknown[]): unknown {
    return this.handlers.get?.(...args);
  }

  all(...args: unknown[]): unknown[] {
    return this.handlers.all?.(...args) ?? [];
  }

  run(...args: unknown[]): { changes: number; lastInsertRowid: number | bigint } {
    return this.handlers.run?.(...args) ?? { changes: 0, lastInsertRowid: 0 };
  }
}

class InMemoryAgentProfileDriver implements ISqliteDriver {
  private readonly profiles = new Map<string, AgentProfileRow>();
  private readonly privateMemoryByProfileId = new Map<string, AgentPrivateMemoryRow>();
  private readonly sharedMemoryByTeamId = new Map<string, TeamSharedMemoryRow>();
  private readonly growthDeltasByProfileId = new Map<string, AgentGrowthDeltaRow[]>();

  prepare(sql: string): IStatement {
    const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

    if (normalized.includes('from agent_profiles') && normalized.includes('order by updated_at desc')) {
      return new FakeStatement({
        all: () => [...this.profiles.values()].sort((a, b) => b.updated_at - a.updated_at || b.created_at - a.created_at),
      });
    }

    if (normalized.includes('from agent_profiles') && normalized.includes('where id = ?')) {
      return new FakeStatement({
        get: (id) => this.profiles.get(String(id)),
      });
    }

    if (normalized.startsWith('insert into agent_profiles')) {
      return new FakeStatement({
        run: (...args) => {
          const [
            id,
            name,
            description,
            roleLabel,
            systemPrompt,
            rules,
            dna,
            skills,
            memorySummary,
            growthSummary,
            status,
            source,
            createdAt,
            updatedAt,
          ] = args;
          this.profiles.set(String(id), {
            id: String(id),
            name: String(name),
            description: String(description),
            role_label: String(roleLabel),
            system_prompt: String(systemPrompt),
            rules: String(rules),
            dna: String(dna),
            skills: String(skills),
            memory_summary: String(memorySummary),
            growth_summary: String(growthSummary),
            status: status as AgentProfile['status'],
            source: source as AgentProfile['source'],
            created_at: Number(createdAt),
            updated_at: Number(updatedAt),
          });
          return { changes: 1, lastInsertRowid: 0 };
        },
      });
    }

    if (normalized.startsWith('update agent_profiles')) {
      return new FakeStatement({
        run: (...args) => {
          const [
            name,
            description,
            roleLabel,
            systemPrompt,
            rules,
            dna,
            skills,
            memorySummary,
            growthSummary,
            status,
            source,
            updatedAt,
            id,
          ] = args;
          const key = String(id);
          const current = this.profiles.get(key);
          if (!current) return { changes: 0, lastInsertRowid: 0 };
          this.profiles.set(key, {
            ...current,
            name: String(name),
            description: String(description),
            role_label: String(roleLabel),
            system_prompt: String(systemPrompt),
            rules: String(rules),
            dna: String(dna),
            skills: String(skills),
            memory_summary: String(memorySummary),
            growth_summary: String(growthSummary),
            status: status as AgentProfile['status'],
            source: source as AgentProfile['source'],
            updated_at: Number(updatedAt),
          });
          return { changes: 1, lastInsertRowid: 0 };
        },
      });
    }

    if (normalized.includes('from agent_private_memory') && normalized.includes('where profile_id = ?')) {
      return new FakeStatement({
        get: (profileId) => this.privateMemoryByProfileId.get(String(profileId)),
      });
    }

    if (normalized.startsWith('insert into agent_private_memory')) {
      return new FakeStatement({
        run: (...args) => {
          const [id, profileId, summary, updatedAt] = args;
          this.privateMemoryByProfileId.set(String(profileId), {
            id: String(id),
            profile_id: String(profileId),
            summary: String(summary),
            updated_at: Number(updatedAt),
          });
          return { changes: 1, lastInsertRowid: 0 };
        },
      });
    }

    if (normalized.includes('from team_shared_memory') && normalized.includes('where team_id = ?')) {
      return new FakeStatement({
        get: (teamId) => this.sharedMemoryByTeamId.get(String(teamId)),
      });
    }

    if (normalized.startsWith('insert into team_shared_memory')) {
      return new FakeStatement({
        run: (...args) => {
          const [id, teamId, summary, updatedAt] = args;
          this.sharedMemoryByTeamId.set(String(teamId), {
            id: String(id),
            team_id: String(teamId),
            summary: String(summary),
            updated_at: Number(updatedAt),
          });
          return { changes: 1, lastInsertRowid: 0 };
        },
      });
    }

    if (normalized.includes('from agent_growth_deltas') && normalized.includes('where profile_id = ?')) {
      return new FakeStatement({
        all: (profileId) =>
          [...(this.growthDeltasByProfileId.get(String(profileId)) ?? [])].sort((a, b) => b.created_at - a.created_at),
      });
    }

    if (normalized.startsWith('insert into agent_growth_deltas')) {
      return new FakeStatement({
        run: (...args) => {
          const [id, profileId, summary, createdAt] = args;
          const key = String(profileId);
          const rows = this.growthDeltasByProfileId.get(key) ?? [];
          rows.push({
            id: String(id),
            profile_id: key,
            summary: String(summary),
            created_at: Number(createdAt),
          });
          this.growthDeltasByProfileId.set(key, rows);
          return { changes: 1, lastInsertRowid: 0 };
        },
      });
    }

    throw new Error(`Unsupported SQL in InMemoryAgentProfileDriver: ${sql}`);
  }

  exec(): void {}

  pragma(): unknown {
    return undefined;
  }

  transaction<T>(fn: (...args: unknown[]) => T): (...args: unknown[]) => T {
    return (...args: unknown[]) => fn(...args);
  }

  close(): void {}
}

function makeProfile(overrides: Partial<AgentProfile> = {}): AgentProfile {
  return {
    id: 'profile-1',
    name: 'Planner',
    description: 'Creates plans for the team',
    roleLabel: 'Planning Lead',
    systemPrompt: 'You are a careful planner.',
    rules: ['Be concise', 'Prefer actionable steps'],
    dna: { temperament: 'methodical' },
    skills: ['planning', 'prioritization'],
    memorySummary: 'Understands current roadmap',
    growthSummary: 'Improved estimation quality',
    status: 'active',
    source: 'manual',
    createdAt: 1000,
    updatedAt: 1000,
    ...overrides,
  };
}

describe('AgentProfileRepository', () => {
  let repo: AgentProfileRepository;

  beforeEach(() => {
    repo = new AgentProfileRepository(new InMemoryAgentProfileDriver());
  });

  it('creates, reads, lists, and updates profile summaries', async () => {
    const createdProfile = makeProfile();
    await repo.createProfile(createdProfile);

    await expect(repo.getProfile('profile-1')).resolves.toEqual(createdProfile);

    const updatedProfile = await repo.updateProfile('profile-1', {
      memorySummary: 'Tracks current roadmap and milestones',
      growthSummary: 'Improved estimation and handoff quality',
      updatedAt: 2000,
    });

    expect(updatedProfile).toEqual(
      makeProfile({
        memorySummary: 'Tracks current roadmap and milestones',
        growthSummary: 'Improved estimation and handoff quality',
        updatedAt: 2000,
      })
    );
    await expect(repo.getProfile('profile-1')).resolves.toEqual(updatedProfile);
    await expect(repo.listProfiles()).resolves.toEqual([updatedProfile]);
  });

  it('upserts private and shared memory summaries', async () => {
    await repo.createProfile(makeProfile());

    await repo.upsertPrivateMemory({
      id: 'pm-1',
      profileId: 'profile-1',
      summary: 'Remembers reviewer preferences',
      updatedAt: 1100,
    });
    await repo.upsertPrivateMemory({
      id: 'pm-2',
      profileId: 'profile-1',
      summary: 'Remembers reviewer preferences and release habits',
      updatedAt: 1200,
    });

    await repo.upsertTeamSharedMemory({
      id: 'tm-1',
      teamId: 'team-1',
      summary: 'Team agreed on API-first rollout',
      updatedAt: 1300,
    });
    await repo.upsertTeamSharedMemory({
      id: 'tm-2',
      teamId: 'team-1',
      summary: 'Team agreed on API-first rollout with weekly checkpoints',
      updatedAt: 1400,
    });

    await expect(repo.getPrivateMemory('profile-1')).resolves.toEqual({
      id: 'pm-2',
      profileId: 'profile-1',
      summary: 'Remembers reviewer preferences and release habits',
      updatedAt: 1200,
    });
    await expect(repo.getTeamSharedMemory('team-1')).resolves.toEqual({
      id: 'tm-2',
      teamId: 'team-1',
      summary: 'Team agreed on API-first rollout with weekly checkpoints',
      updatedAt: 1400,
    });
  });

  it('appends and lists growth delta summaries in reverse chronological order', async () => {
    await repo.createProfile(makeProfile());

    await repo.appendGrowthDelta({
      id: 'gd-1',
      profileId: 'profile-1',
      summary: 'Learned to split tasks more clearly',
      createdAt: 1001,
    });
    await repo.appendGrowthDelta({
      id: 'gd-2',
      profileId: 'profile-1',
      summary: 'Improved teammate briefing quality',
      createdAt: 1002,
    });

    await expect(repo.listGrowthDeltas('profile-1')).resolves.toEqual([
      {
        id: 'gd-2',
        profileId: 'profile-1',
        summary: 'Improved teammate briefing quality',
        createdAt: 1002,
      },
      {
        id: 'gd-1',
        profileId: 'profile-1',
        summary: 'Learned to split tasks more clearly',
        createdAt: 1001,
      },
    ]);
  });
});
