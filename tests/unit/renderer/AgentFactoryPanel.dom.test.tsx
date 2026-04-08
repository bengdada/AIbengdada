import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AgentFactoryPanel from '@/renderer/pages/team/components/AgentFactoryPanel';
import type { AgentFactoryDraft } from '@/common/types/agentProfile';

const mockGenerateFactoryDraft = vi.hoisted(() => vi.fn());
const mockCreateProfile = vi.hoisted(() => vi.fn());
const mockSuccess = vi.hoisted(() => vi.fn());
const mockError = vi.hoisted(() => vi.fn());

const translationMap: Record<string, string> = {
  'team.factory.title': 'Agent 工厂',
  'team.factory.description': '输入任务目标，快速生成一组适合当前团队协作的中文角色草案。',
  'team.factory.missionLabel': '任务目标',
  'team.factory.missionPlaceholder': '请输入任务目标',
  'team.factory.backendHint': '确认后会使用 Claude 后端按顺序创建这些 Agent。',
  'team.factory.generate': '生成草案',
  'team.factory.confirm': '确认创建',
  'team.factory.empty': '先输入任务目标，再生成角色草案。',
  'team.factory.skillsLabel': '技能：{{skills}}',
  'team.factory.generateError': '生成草案失败',
  'team.factory.confirmError': '创建 Agent 失败',
  'team.factory.confirmSuccess': '已创建 {{count}} 个 Agent',
};

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, string | number>) => {
      const template = translationMap[key] || key;
      if (!options) return template;
      return Object.entries(options).reduce(
        (result, [name, value]) => result.replace(`{{${name}}}`, String(value)),
        template
      );
    },
  }),
}));

vi.mock('@/common', () => ({
  ipcBridge: {
    agentProfile: {
      generateFactoryDraft: {
        invoke: mockGenerateFactoryDraft,
      },
      create: {
        invoke: mockCreateProfile,
      },
    },
  },
}));

vi.mock('@arco-design/web-react', () => {
  const Button = ({ children, disabled, loading, onClick, type }: any) => (
    <button type='button' data-type={type} disabled={disabled || loading} onClick={onClick}>
      {children}
    </button>
  );

  const Card = ({ title, children }: any) => (
    <section>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );

  const Empty = ({ description }: any) => <div>{description}</div>;

  const Space = ({ children }: any) => <div>{children}</div>;

  const TextArea = ({ value, onChange, ...props }: any) => (
    <textarea {...props} value={value} onChange={(event) => onChange(event.target.value)} />
  );

  const TypographyText = ({ children, ...props }: any) => <span {...props}>{children}</span>;
  const TypographyParagraph = ({ children, ...props }: any) => <p {...props}>{children}</p>;

  return {
    Button,
    Card,
    Empty,
    Input: { TextArea },
    Message: {
      useMessage: () => [{ success: mockSuccess, error: mockError }, <React.Fragment key='ctx' />],
      success: mockSuccess,
      error: mockError,
    },
    Space,
    Typography: {
      Text: TypographyText,
      Paragraph: TypographyParagraph,
    },
  };
});

const createDraft = (): AgentFactoryDraft => ({
  mission: '为中文产品团队生成协作 Agent',
  profiles: [
    {
      name: '产品策划',
      roleLabel: '规划负责人',
      description: '负责拆解需求和安排优先级',
      systemPrompt: '请负责规划工作',
      rules: ['先澄清目标'],
      dna: { tone: '清晰' },
      skills: ['需求分析', '排期'],
    },
    {
      name: '质量验证',
      roleLabel: '验收负责人',
      description: '负责验证交付结果',
      systemPrompt: '请负责验证工作',
      rules: ['先列出验收标准'],
      dna: { tone: '严格' },
      skills: ['测试设计'],
    },
  ],
});

describe('AgentFactoryPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenerateFactoryDraft.mockResolvedValue(createDraft());
    mockCreateProfile.mockResolvedValue({ id: 'profile-1' });
  });

  it('keeps generate disabled until mission input is present and then generates draft role cards', async () => {
    render(<AgentFactoryPanel onAddAgent={vi.fn()} />);

    expect(screen.getByText('先输入任务目标，再生成角色草案。')).toBeInTheDocument();

    const generateButton = screen.getByRole('button', { name: '生成草案' });
    expect(generateButton).toBeDisabled();

    await userEvent.type(screen.getByLabelText('任务目标'), ' 为中文产品团队生成协作 Agent ');
    expect(generateButton).toBeEnabled();
    await userEvent.click(generateButton);

    await waitFor(() => {
      expect(mockGenerateFactoryDraft).toHaveBeenCalledWith({ mission: '为中文产品团队生成协作 Agent' });
    });

    expect(await screen.findByRole('heading', { name: '产品策划' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '质量验证' })).toBeInTheDocument();
    expect(screen.getByText('规划负责人')).toBeInTheDocument();
    expect(screen.getByText('负责验证交付结果')).toBeInTheDocument();
    expect(screen.getByText('技能：需求分析 / 排期')).toBeInTheDocument();
  });

  it('creates profiles then reuses the add-agent flow with the supported backend key', async () => {
    const onAddAgent = vi.fn().mockResolvedValue(undefined);
    render(<AgentFactoryPanel onAddAgent={onAddAgent} />);

    await userEvent.type(screen.getByLabelText('任务目标'), '为中文产品团队生成协作 Agent');
    await userEvent.click(screen.getByRole('button', { name: '生成草案' }));
    expect(await screen.findByRole('heading', { name: '产品策划' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '确认创建' }));

    await waitFor(() => {
      expect(mockCreateProfile).toHaveBeenCalledTimes(2);
      expect(onAddAgent).toHaveBeenCalledTimes(2);
    });

    expect(mockCreateProfile).toHaveBeenNthCalledWith(1, {
      name: '产品策划',
      description: '负责拆解需求和安排优先级',
      roleLabel: '规划负责人',
      systemPrompt: '请负责规划工作',
      rules: ['先澄清目标'],
      dna: { tone: '清晰' },
      skills: ['需求分析', '排期'],
      source: 'factory',
      status: 'active',
    });
    expect(mockCreateProfile).toHaveBeenNthCalledWith(2, {
      name: '质量验证',
      description: '负责验证交付结果',
      roleLabel: '验收负责人',
      systemPrompt: '请负责验证工作',
      rules: ['先列出验收标准'],
      dna: { tone: '严格' },
      skills: ['测试设计'],
      source: 'factory',
      status: 'active',
    });
    expect(onAddAgent).toHaveBeenNthCalledWith(1, { agentName: '产品策划', agentKey: 'cli::claude' });
    expect(onAddAgent).toHaveBeenNthCalledWith(2, { agentName: '质量验证', agentKey: 'cli::claude' });
    expect(mockSuccess).toHaveBeenCalledWith('已创建 2 个 Agent');
    expect(screen.getByDisplayValue('')).toBeInTheDocument();
    expect(screen.getByText('先输入任务目标，再生成角色草案。')).toBeInTheDocument();
  });

  it('shows an error and skips add-agent work when draft confirmation fails', async () => {
    const onAddAgent = vi.fn().mockResolvedValue(undefined);
    mockCreateProfile.mockRejectedValueOnce(new Error('create failed'));
    render(<AgentFactoryPanel onAddAgent={onAddAgent} />);

    await userEvent.type(screen.getByLabelText('任务目标'), '为中文产品团队生成协作 Agent');
    await userEvent.click(screen.getByRole('button', { name: '生成草案' }));
    expect(await screen.findByRole('heading', { name: '产品策划' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '确认创建' }));

    await waitFor(() => {
      expect(mockError).toHaveBeenCalledWith('创建 Agent 失败');
    });
    expect(onAddAgent).not.toHaveBeenCalled();
  });
});
