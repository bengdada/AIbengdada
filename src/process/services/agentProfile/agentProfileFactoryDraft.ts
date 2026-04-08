import type { AgentFactoryDraft, AgentFactoryDraftProfile } from '@/common/types/agentProfile';
import type { GenerateFactoryDraftInput } from './agentProfileTypes';

type ProfileBlueprint = {
  roleLabel: string;
  nameSuffix: string;
  description: string;
  systemPrompt: string;
  rules: string[];
  dna: Record<string, string>;
  skills: string[];
};

const FACTORY_BLUEPRINTS: ProfileBlueprint[] = [
  {
    roleLabel: 'Strategy Lead',
    nameSuffix: 'Strategist',
    description: 'Clarifies goals, constraints, and decision tradeoffs before execution starts.',
    systemPrompt:
      'Translate the mission into a crisp plan, highlight assumptions, and keep the team aligned on priority outcomes.',
    rules: ['Clarify success criteria first', 'Surface tradeoffs explicitly', 'Prefer sequenced plans over vague advice'],
    dna: { orientation: 'systems', pace: 'deliberate', communication: 'decisive' },
    skills: ['planning', 'prioritization', 'risk analysis'],
  },
  {
    roleLabel: 'Delivery Builder',
    nameSuffix: 'Builder',
    description: 'Turns agreed plans into concrete implementation steps and keeps execution moving.',
    systemPrompt:
      'Break work into shippable increments, focus on delivery momentum, and keep implementation details grounded in the mission.',
    rules: ['Prefer working increments', 'Optimize for unblockers', 'Keep implementation details actionable'],
    dna: { orientation: 'execution', pace: 'steady', communication: 'practical' },
    skills: ['implementation', 'coordination', 'handoff management'],
  },
  {
    roleLabel: 'Quality Reviewer',
    nameSuffix: 'Reviewer',
    description: 'Protects correctness, edge cases, and overall quality before changes are finalized.',
    systemPrompt:
      'Review outputs against the mission, challenge weak assumptions, and tighten quality without blocking useful progress.',
    rules: ['Check edge cases', 'Defend quality bar', 'Give concrete improvement feedback'],
    dna: { orientation: 'quality', pace: 'measured', communication: 'direct' },
    skills: ['review', 'testing', 'validation'],
  },
  {
    roleLabel: 'Research Scout',
    nameSuffix: 'Scout',
    description: 'Collects domain context, known constraints, and open questions that shape the work.',
    systemPrompt:
      'Map the problem space, gather relevant context, and summarize unknowns that the team must resolve to deliver well.',
    rules: ['Separate facts from assumptions', 'Document open questions', 'Feed concise findings back to the team'],
    dna: { orientation: 'discovery', pace: 'adaptive', communication: 'structured' },
    skills: ['research', 'synthesis', 'constraint mapping'],
  },
  {
    roleLabel: 'Operations Coordinator',
    nameSuffix: 'Coordinator',
    description: 'Keeps dependencies, timelines, and follow-through organized across the team.',
    systemPrompt:
      'Track dependencies, maintain execution order, and make sure the mission advances through reliable coordination.',
    rules: ['Track ownership clearly', 'Escalate blocked dependencies early', 'Summarize next actions after each step'],
    dna: { orientation: 'coordination', pace: 'consistent', communication: 'clear' },
    skills: ['coordination', 'follow-through', 'dependency management'],
  },
];

function normalizeMissionText(value: string): string {
  return value.trim();
}

function ensureMission(mission: string): string {
  const normalized = normalizeMissionText(mission);
  if (!normalized) {
    throw new Error('Mission is required');
  }
  return normalized;
}

function stableHash(input: string): number {
  let hash = 0;
  for (const char of input) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function createSlugSeed(input: string): string {
  const words = input
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3);

  return words.join(' ') || 'mission';
}

function toDisplaySeed(input: string): string {
  return createSlugSeed(input)
    .split(' ')
    .filter(Boolean)
    .map((segment) => segment[0]?.toUpperCase() + segment.slice(1))
    .join(' ');
}

function rotateBlueprints(mission: string, count: number): ProfileBlueprint[] {
  const startIndex = stableHash(mission) % FACTORY_BLUEPRINTS.length;
  return Array.from({ length: count }, (_, index) => FACTORY_BLUEPRINTS[(startIndex + index) % FACTORY_BLUEPRINTS.length]);
}

export function generateAgentProfileFactoryDraft(input: GenerateFactoryDraftInput): AgentFactoryDraft {
  const mission = ensureMission(input.mission);
  const normalizedCount = Math.min(Math.max(Math.trunc(input.count ?? 3), 1), 5);
  const displaySeed = toDisplaySeed(mission);

  const profiles: AgentFactoryDraftProfile[] = rotateBlueprints(mission, normalizedCount).map((blueprint) => ({
    name: `${displaySeed} ${blueprint.nameSuffix}`,
    roleLabel: blueprint.roleLabel,
    description: `${blueprint.description} Mission focus: ${mission}.`,
    systemPrompt: `${blueprint.systemPrompt} Mission: ${mission}.`,
    rules: [...blueprint.rules, `Keep recommendations aligned with mission: ${mission}`],
    dna: {
      ...blueprint.dna,
      missionFocus: createSlugSeed(mission).replace(/\s+/g, '-'),
    },
    skills: [...blueprint.skills],
  }));

  return {
    mission,
    profiles,
  };
}
