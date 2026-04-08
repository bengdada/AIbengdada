import { Button, Card, Empty, Input, Message, Space, Typography } from '@arco-design/web-react';
import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ipcBridge } from '@/common';
import type { AgentFactoryDraft } from '@/common/types/agentProfile';

const SUPPORTED_FACTORY_AGENT_KEY = 'cli::claude';

type Props = {
  onAddAgent: (data: { agentName: string; agentKey: string }) => Promise<void> | void;
};

const AgentFactoryPanel: React.FC<Props> = ({ onAddAgent }) => {
  const { t } = useTranslation();
  const [mission, setMission] = useState('');
  const [draft, setDraft] = useState<AgentFactoryDraft | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [message, messageContext] = Message.useMessage({ maxCount: 1 });

  const trimmedMission = mission.trim();
  const hasDraft = (draft?.profiles.length ?? 0) > 0;

  const draftCards = useMemo(() => draft?.profiles ?? [], [draft]);

  const handleGenerate = useCallback(async () => {
    if (!trimmedMission || isGenerating) return;

    try {
      setIsGenerating(true);
      const nextDraft = await ipcBridge.agentProfile.generateFactoryDraft.invoke({ mission: trimmedMission });
      setDraft(nextDraft);
    } catch (error) {
      console.error('Failed to generate agent factory draft:', error);
      message.error(t('team.factory.generateError'));
    } finally {
      setIsGenerating(false);
    }
  }, [isGenerating, t, trimmedMission]);

  const handleConfirm = useCallback(async () => {
    if (!draftCards.length || isConfirming) return;

    try {
      setIsConfirming(true);
      for (const profile of draftCards) {
        await ipcBridge.agentProfile.create.invoke({
          name: profile.name,
          description: profile.description,
          roleLabel: profile.roleLabel,
          systemPrompt: profile.systemPrompt,
          rules: profile.rules,
          dna: profile.dna,
          skills: profile.skills,
          source: 'factory',
          status: 'active',
        });

        await onAddAgent({
          agentName: profile.name,
          agentKey: SUPPORTED_FACTORY_AGENT_KEY,
        });
      }

      message.success(t('team.factory.confirmSuccess', { count: draftCards.length }));
      setMission('');
      setDraft(null);
    } catch (error) {
      console.error('Failed to confirm agent factory draft:', error);
      message.error(t('team.factory.confirmError'));
    } finally {
      setIsConfirming(false);
    }
  }, [draftCards, isConfirming, onAddAgent, t]);

  return (
    <>
      {messageContext}
      <Card size='small' className='mx-12px mt-12px mb-8px shrink-0' bodyStyle={{ padding: 16 }}>
        <div className='flex flex-col gap-16px'>
          <div className='flex flex-col gap-4px'>
            <Typography.Text className='text-14px font-medium text-t-primary'>
              {t('team.factory.title')}
            </Typography.Text>
            <Typography.Text className='text-12px text-t-secondary'>
              {t('team.factory.description')}
            </Typography.Text>
          </div>

          <div className='flex flex-col gap-8px'>
            <label htmlFor='team-agent-factory-mission' className='text-13px font-medium text-[var(--color-text-2)]'>
              {t('team.factory.missionLabel')}
            </label>
            <Input.TextArea
              id='team-agent-factory-mission'
              aria-label={t('team.factory.missionLabel')}
              placeholder={t('team.factory.missionPlaceholder')}
              value={mission}
              onChange={setMission}
              autoSize={{ minRows: 3, maxRows: 5 }}
            />
          </div>

          <div className='flex flex-wrap items-center justify-between gap-12px'>
            <Typography.Text className='text-12px text-t-secondary'>
              {t('team.factory.backendHint')}
            </Typography.Text>
            <Space size='small'>
              <Button type='primary' onClick={handleGenerate} loading={isGenerating} disabled={!trimmedMission || isConfirming}>
                {t('team.factory.generate')}
              </Button>
              <Button onClick={handleConfirm} loading={isConfirming} disabled={!hasDraft || isGenerating}>
                {t('team.factory.confirm')}
              </Button>
            </Space>
          </div>

          {hasDraft ? (
            <div className='grid gap-12px lg:grid-cols-3'>
              {draftCards.map((profile) => (
                <Card key={`${profile.name}-${profile.roleLabel}`} size='small' title={profile.name}>
                  <div className='flex flex-col gap-8px'>
                    <Typography.Text className='text-13px font-medium text-t-primary'>
                      {profile.roleLabel}
                    </Typography.Text>
                    <Typography.Paragraph className='mb-0 text-12px text-t-secondary'>
                      {profile.description}
                    </Typography.Paragraph>
                    {profile.skills.length > 0 && (
                      <Typography.Text className='text-12px text-t-secondary'>
                        {t('team.factory.skillsLabel', { skills: profile.skills.join(' / ') })}
                      </Typography.Text>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Empty description={t('team.factory.empty')} />
          )}
        </div>
      </Card>
    </>
  );
};

export default AgentFactoryPanel;
