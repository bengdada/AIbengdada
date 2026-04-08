/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { ipcBridge } from '@/common';
import type { AgentProfile } from '@/common/types/agentProfile';
import { Card, Descriptions, Empty, List, Spin, Tag, Typography } from '@arco-design/web-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

const PROFILE_STATUS_COLOR: Record<AgentProfile['status'], 'arcoblue' | 'gray'> = {
  active: 'arcoblue',
  disabled: 'gray',
};

const ProfileAgents: React.FC = () => {
  const { t } = useTranslation();
  const {
    data: profiles,
    error,
    isLoading,
  } = useSWR<AgentProfile[]>('agent-profiles.settings', () => ipcBridge.agentProfile.list.invoke());
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!profiles?.length) {
      setActiveId(null);
      return;
    }

    setActiveId((current) => (current && profiles.some((profile) => profile.id === current) ? current : profiles[0].id));
  }, [profiles]);

  const activeProfile = useMemo(
    () => profiles?.find((profile) => profile.id === activeId) ?? profiles?.[0] ?? null,
    [activeId, profiles]
  );

  const getStatusLabel = (status: AgentProfile['status']) => t(`settings.agentManagement.status.${status}`);
  const getSourceLabel = (source: AgentProfile['source']) => t(`settings.agentManagement.source.${source}`);

  return (
    <div className='grid gap-16px p-16px lg:grid-cols-[280px_minmax(0,1fr)]'>
      <Card size='small' title={t('settings.agentManagement.profileList')}>
        <Spin loading={isLoading} className='w-full'>
          {profiles?.length ? (
            <List
              dataSource={profiles}
              render={(item) => {
                const isActive = item.id === activeProfile?.id;
                return (
                  <List.Item key={item.id} className='rounded-8px'>
                    <button
                      type='button'
                      className={`w-full rounded-8px px-12px py-10px text-left transition-colors ${
                        isActive ? 'bg-[rgba(var(--primary-6),0.08)]' : 'hover:bg-fill-2'
                      }`}
                      aria-pressed={isActive}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => setActiveId(item.id)}
                    >
                      <div className='flex min-w-0 flex-col gap-4px'>
                        <Typography.Text className='truncate font-medium text-t-primary'>{item.name}</Typography.Text>
                        <Typography.Text className='truncate text-12px text-t-secondary'>{item.roleLabel}</Typography.Text>
                        <div className='flex items-center gap-8px'>
                          <Tag size='small' color={PROFILE_STATUS_COLOR[item.status]}>
                            {getStatusLabel(item.status)}
                          </Tag>
                          <Typography.Text className='text-12px text-t-secondary'>{getSourceLabel(item.source)}</Typography.Text>
                        </div>
                      </div>
                    </button>
                  </List.Item>
                );
              }}
            />
          ) : (
            <Empty description={error ? t('common.loadFailed', { defaultValue: 'Load failed' }) : undefined} />
          )}
        </Spin>
      </Card>

      <Card size='small' title={activeProfile?.name ?? t('settings.agentManagement.emptyTitle')}>
        {activeProfile ? (
          <Descriptions
            column={1}
            data={[
              {
                label: t('settings.agentManagement.role'),
                value: activeProfile.roleLabel,
              },
              {
                label: t('settings.agentManagement.memory'),
                value: activeProfile.memorySummary || '-',
              },
              {
                label: t('settings.agentManagement.growth'),
                value: activeProfile.growthSummary || '-',
              },
            ]}
            layout='vertical'
          />
        ) : (
          <Empty description={t('settings.agentManagement.emptyTitle')} />
        )}
      </Card>
    </div>
  );
};

export default ProfileAgents;
