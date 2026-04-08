import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentProfile } from '@/common/types/agentProfile';
import { AgentProfileService } from '@process/services/agentProfile/AgentProfileService';
import type { IAgentProfileRepository } from '@process/team/repository/IAgentProfileRepository';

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

describe('AgentProfileService', () => {
  let repository: IAgentProfileRepository;
  let service: AgentProfileService;

  beforeEach(() => {
    repository = {
      listProfiles: vi.fn().mockResolvedValue([makeProfile()]),
      getProfile: vi.fn().mockResolvedValue(makeProfile()),
      createProfile: vi.fn(async (profile) => profile),
      updateProfile: vi.fn(async (_id, updates) => ({ ...makeProfile(), ...updates })),
      getPrivateMemory: vi.fn(),
      upsertPrivateMemory: vi.fn(),
      getTeamSharedMemory: vi.fn(),
      upsertTeamSharedMemory: vi.fn(),
      listGrowthDeltas: vi.fn(),
      appendGrowthDelta: vi.fn(),
    };

    service = new AgentProfileService(repository);
  });

  it('lists and gets profiles through the focused repository contract', async () => {
    await expect(service.listProfiles()).resolves.toEqual([makeProfile()]);
    await expect(service.getProfile(' profile-1 ')).resolves.toEqual(makeProfile());

    expect(repository.listProfiles).toHaveBeenCalledTimes(1);
    expect(repository.getProfile).toHaveBeenCalledWith('profile-1');
  });

  it('creates a normalized profile with defaults and timestamps', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000);

    const created = await service.createProfile({
      name: '  Planner  ',
      description: '  Creates plans for releases  ',
      roleLabel: '  Planning Lead  ',
      systemPrompt: '  Help the team plan clearly.  ',
      rules: [' Be concise ', ' ', 'Prefer actions'],
      dna: { temperament: ' methodical ', empty: '   ' },
      skills: [' planning ', '', 'prioritization '],
      memorySummary: '  remembers roadmap context ',
      growthSummary: ' improved review quality ',
    });

    expect(repository.createProfile).toHaveBeenCalledTimes(1);
    const createdProfile = vi.mocked(repository.createProfile).mock.calls[0]?.[0];
    expect(createdProfile).toMatchObject({
      name: 'Planner',
      description: 'Creates plans for releases',
      roleLabel: 'Planning Lead',
      systemPrompt: 'Help the team plan clearly.',
      rules: ['Be concise', 'Prefer actions'],
      dna: { temperament: 'methodical' },
      skills: ['planning', 'prioritization'],
      memorySummary: 'remembers roadmap context',
      growthSummary: 'improved review quality',
      status: 'active',
      source: 'manual',
      createdAt: 1700000000000,
      updatedAt: 1700000000000,
    });
    expect(createdProfile.id).toMatch(/^agent-profile-/);
    expect(created).toEqual(createdProfile);
  });

  it('rejects creating a profile without a usable name', async () => {
    await expect(service.createProfile({ name: '   ' })).rejects.toThrow('Agent profile name is required');
    expect(repository.createProfile).not.toHaveBeenCalled();
  });

  it('updates a profile with normalized fields and preserves current values when omitted', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1700000001234);
    vi.mocked(repository.getProfile).mockResolvedValue(
      makeProfile({
        id: 'profile-2',
        name: 'Builder',
        description: 'Builds deliverables',
        roleLabel: 'Delivery Builder',
        systemPrompt: 'Ship the work.',
        rules: ['Keep moving'],
        dna: { pace: 'fast' },
        skills: ['implementation'],
        memorySummary: 'Knows current sprint',
        growthSummary: 'Learned better testing habits',
      })
    );

    await service.updateProfile(' profile-2 ', {
      name: '  Builder Prime ',
      rules: [' Build ', '', ' Verify '],
      dna: { pace: ' steady ', style: ' practical ' },
      skills: [' execution ', ' coordination '],
      memorySummary: ' updated memory ',
      description: '  ',
      roleLabel: '   ',
      systemPrompt: '   ',
    });

    expect(repository.getProfile).toHaveBeenCalledWith('profile-2');
    expect(repository.updateProfile).toHaveBeenCalledWith('profile-2', {
      name: 'Builder Prime',
      description: 'Builder Prime profile',
      roleLabel: 'Builder Prime',
      systemPrompt: 'Act as Builder Prime and help the team make reliable progress.',
      rules: ['Build', 'Verify'],
      dna: { pace: 'steady', style: 'practical' },
      skills: ['execution', 'coordination'],
      memorySummary: 'updated memory',
      growthSummary: 'Learned better testing habits',
      status: 'active',
      source: 'manual',
      updatedAt: 1700000001234,
    });
  });

  it('rejects updates when the profile does not exist', async () => {
    vi.mocked(repository.getProfile).mockResolvedValue(null);

    await expect(service.updateProfile('missing', { name: 'Anything' })).rejects.toThrow(
      'Agent profile "missing" not found'
    );
    expect(repository.updateProfile).not.toHaveBeenCalled();
  });

  it('generates a deterministic factory draft for a mission', async () => {
    const firstDraft = await service.generateFactoryDraft({ mission: 'Launch the reporting revamp', count: 3 });
    const secondDraft = await service.generateFactoryDraft({ mission: 'Launch the reporting revamp', count: 3 });

    expect(firstDraft).toEqual(secondDraft);
    expect(firstDraft).toMatchObject({
      mission: 'Launch the reporting revamp',
      profiles: expect.arrayContaining([
        expect.objectContaining({
          name: expect.stringContaining('Launch The Reporting'),
          description: expect.stringContaining('Mission focus: Launch the reporting revamp.'),
          systemPrompt: expect.stringContaining('Mission: Launch the reporting revamp.'),
        }),
      ]),
    });
    expect(firstDraft.profiles).toHaveLength(3);
    expect(firstDraft.profiles[0]?.rules.at(-1)).toBe(
      'Keep recommendations aligned with mission: Launch the reporting revamp'
    );
    expect(firstDraft.profiles[0]?.dna.missionFocus).toBe('launch-the-reporting');
  });

  it('bounds generated factory draft count and requires a mission', async () => {
    const boundedDraft = await service.generateFactoryDraft({ mission: 'Stabilize deploys', count: 99 });
    expect(boundedDraft.profiles).toHaveLength(5);

    await expect(service.generateFactoryDraft({ mission: '   ' })).rejects.toThrow('Mission is required');
  });
});
