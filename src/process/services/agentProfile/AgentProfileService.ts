import type { AgentFactoryDraft, AgentProfile } from '@/common/types/agentProfile';
import { uuid } from '@/common/utils';
import type { IAgentProfileRepository } from '@process/team/repository/IAgentProfileRepository';
import type { GenerateFactoryDraftInput } from './agentProfileTypes';
import { generateAgentProfileFactoryDraft } from './agentProfileFactoryDraft';

export type CreateAgentProfileInput = {
  name: string;
  description?: string;
  roleLabel?: string;
  systemPrompt?: string;
  rules?: string[];
  dna?: Record<string, string>;
  skills?: string[];
  memorySummary?: string;
  growthSummary?: string;
  status?: AgentProfile['status'];
  source?: AgentProfile['source'];
};

export type UpdateAgentProfileInput = Partial<CreateAgentProfileInput>;

function normalizeText(value: string | undefined): string {
  return (value ?? '').trim();
}

function normalizeOptionalText(value: string | undefined, fallback: string): string {
  const normalized = normalizeText(value);
  return normalized || fallback;
}

function normalizeList(values: string[] | undefined): string[] {
  return (values ?? []).map((value) => value.trim()).filter(Boolean);
}

function normalizeRecord(record: Record<string, string> | undefined): Record<string, string> {
  if (!record) return {};

  return Object.fromEntries(
    Object.entries(record)
      .map(([key, value]) => [key.trim(), value.trim()] as const)
      .filter(([key, value]) => key.length > 0 && value.length > 0)
  );
}

export class AgentProfileService {
  constructor(private readonly repository: IAgentProfileRepository) {}

  async listProfiles(): Promise<AgentProfile[]> {
    return this.repository.listProfiles();
  }

  async getProfile(id: string): Promise<AgentProfile | null> {
    return this.repository.getProfile(id.trim());
  }

  async createProfile(input: CreateAgentProfileInput): Promise<AgentProfile> {
    const now = Date.now();
    const name = normalizeText(input.name);
    if (!name) {
      throw new Error('Agent profile name is required');
    }

    const profile: AgentProfile = {
      id: `agent-profile-${uuid(12)}`,
      name,
      description: normalizeOptionalText(input.description, `${name} profile`),
      roleLabel: normalizeOptionalText(input.roleLabel, name),
      systemPrompt: normalizeOptionalText(input.systemPrompt, `Act as ${name} and help the team make reliable progress.`),
      rules: normalizeList(input.rules),
      dna: normalizeRecord(input.dna),
      skills: normalizeList(input.skills),
      memorySummary: normalizeText(input.memorySummary),
      growthSummary: normalizeText(input.growthSummary),
      status: input.status ?? 'active',
      source: input.source ?? 'manual',
      createdAt: now,
      updatedAt: now,
    };

    return this.repository.createProfile(profile);
  }

  async updateProfile(id: string, updates: UpdateAgentProfileInput): Promise<AgentProfile> {
    const profileId = id.trim();
    if (!profileId) {
      throw new Error('Agent profile id is required');
    }

    const current = await this.repository.getProfile(profileId);
    if (!current) {
      throw new Error(`Agent profile "${profileId}" not found`);
    }

    const nextName = updates.name === undefined ? current.name : normalizeText(updates.name);
    if (!nextName) {
      throw new Error('Agent profile name is required');
    }

    const nextUpdates: Partial<AgentProfile> = {
      name: nextName,
      description:
        updates.description === undefined
          ? current.description
          : normalizeOptionalText(updates.description, `${nextName} profile`),
      roleLabel: updates.roleLabel === undefined ? current.roleLabel : normalizeOptionalText(updates.roleLabel, nextName),
      systemPrompt:
        updates.systemPrompt === undefined
          ? current.systemPrompt
          : normalizeOptionalText(updates.systemPrompt, `Act as ${nextName} and help the team make reliable progress.`),
      rules: updates.rules === undefined ? current.rules : normalizeList(updates.rules),
      dna: updates.dna === undefined ? current.dna : normalizeRecord(updates.dna),
      skills: updates.skills === undefined ? current.skills : normalizeList(updates.skills),
      memorySummary: updates.memorySummary === undefined ? current.memorySummary : normalizeText(updates.memorySummary),
      growthSummary: updates.growthSummary === undefined ? current.growthSummary : normalizeText(updates.growthSummary),
      status: updates.status ?? current.status,
      source: updates.source ?? current.source,
      updatedAt: Date.now(),
    };

    return this.repository.updateProfile(profileId, nextUpdates);
  }

  async generateFactoryDraft(input: GenerateFactoryDraftInput): Promise<AgentFactoryDraft> {
    return generateAgentProfileFactoryDraft(input);
  }
}
