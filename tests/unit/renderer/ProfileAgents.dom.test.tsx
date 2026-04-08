import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SWRConfig } from 'swr';
import type { AgentProfile } from '@/common/types/agentProfile';
import ProfileAgents from '@/renderer/pages/settings/AgentSettings/ProfileAgents';

const mockListProfiles = vi.hoisted(() => vi.fn());

const translationMap: Record<string, string> = {
  'settings.agentManagement.profileList': '智能体列表',
  'settings.agentManagement.emptyTitle': '选择一个智能体',
  'settings.agentManagement.role': '角色',
  'settings.agentManagement.memory': '记忆',
  'settings.agentManagement.growth': '成长',
  'settings.agentManagement.status.active': '启用中',
  'settings.agentManagement.status.disabled': '已停用',
  'settings.agentManagement.source.manual': '手动创建',
  'settings.agentManagement.source.factory': '智能工厂',
  'common.loadFailed': '加载失败',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => translationMap[key] || options?.defaultValue || key,
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    agentProfile: {
      list: {
        invoke: mockListProfiles,
      },
    },
  },
}));

vi.mock('@arco-design/web-react', () => {
  const Card = ({ title, children }: { title?: React.ReactNode; children: React.ReactNode }) => (
    <section>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );

  const Descriptions = ({ data }: { data: Array<{ label: React.ReactNode; value: React.ReactNode }> }) => (
    <dl>
      {data.map((item) => (
        <React.Fragment key={String(item.label)}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </React.Fragment>
      ))}
    </dl>
  );

  const ListRoot = ({
    dataSource,
    render,
  }: {
    dataSource: AgentProfile[];
    render: (item: AgentProfile) => React.ReactNode;
  }) => <div>{dataSource.map((item) => render(item))}</div>;

  const ListItem = ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  );

  return {
    Card,
    Descriptions,
    Empty: ({ description }: { description?: React.ReactNode }) => <div>{description ?? 'empty'}</div>,
    List: Object.assign(ListRoot, { Item: ListItem }),
    Spin: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Tag: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    Typography: {
      Text: ({ children, ...props }: { children: React.ReactNode; [key: string]: unknown }) => (
        <span {...props}>{children}</span>
      ),
    },
  };
});

const createProfile = (overrides: Partial<AgentProfile>): AgentProfile => ({
  id: 'profile-1',
  name: '架构师',
  description: '负责拆解复杂任务',
  roleLabel: '架构师',
  systemPrompt: 'prompt',
  rules: [],
  dna: {},
  skills: [],
  memorySummary: '记录了项目上下文',
  growthSummary: '学会了把任务拆得更清晰',
  status: 'active',
  source: 'manual',
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

const renderProfileAgents = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ProfileAgents />
    </SWRConfig>
  );

describe('ProfileAgents', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockListProfiles.mockResolvedValue([]);
  });

  it('loads profiles with explicit selectable buttons and friendly status/source labels', async () => {
    mockListProfiles.mockResolvedValue([
      createProfile({
        status: 'active',
        source: 'factory',
        memorySummary: '暂无私有记忆',
        growthSummary: '暂无成长记录',
      }),
    ]);

    renderProfileAgents();

    expect(await screen.findByText('智能体列表')).toBeInTheDocument();
    const profileButton = screen.getByRole('button', { name: /架构师/ });
    expect(profileButton).toHaveAttribute('aria-pressed', 'true');
    expect(profileButton).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('角色')).toBeInTheDocument();
    expect(screen.getByText('记忆')).toBeInTheDocument();
    expect(screen.getByText('成长')).toBeInTheDocument();
    expect(screen.getByText('启用中')).toBeInTheDocument();
    expect(screen.getByText('智能工厂')).toBeInTheDocument();
    expect(screen.queryByText('active')).not.toBeInTheDocument();
    expect(screen.queryByText('factory')).not.toBeInTheDocument();
  });

  it('updates the detail panel when selecting another loaded profile', async () => {
    mockListProfiles.mockResolvedValue([
      createProfile({
        id: 'profile-1',
        name: '架构师',
        roleLabel: '架构师',
        memorySummary: '记录了项目上下文',
        growthSummary: '学会了把任务拆得更清晰',
        status: 'active',
        source: 'manual',
      }),
      createProfile({
        id: 'profile-2',
        name: '测试官',
        roleLabel: '测试负责人',
        memorySummary: '沉淀了回归用例',
        growthSummary: '完善了验收标准',
        status: 'disabled',
        source: 'factory',
      }),
    ]);

    renderProfileAgents();

    const architectButton = await screen.findByRole('button', { name: /架构师/ });
    const testerButton = screen.getByRole('button', { name: /测试官/ });

    expect(architectButton).toHaveAttribute('aria-pressed', 'true');
    expect(testerButton).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(testerButton);

    await waitFor(() => {
      expect(testerButton).toHaveAttribute('aria-pressed', 'true');
      expect(testerButton).toHaveAttribute('aria-current', 'true');
      expect(architectButton).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getAllByText('测试负责人').length).toBeGreaterThan(0);
      expect(screen.getByText('沉淀了回归用例')).toBeInTheDocument();
      expect(screen.getByText('完善了验收标准')).toBeInTheDocument();
      expect(screen.getByText('已停用')).toBeInTheDocument();
      expect(screen.getByText('智能工厂')).toBeInTheDocument();
    });
  });
});
