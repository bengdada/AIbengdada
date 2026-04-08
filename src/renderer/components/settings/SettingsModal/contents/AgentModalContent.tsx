/**
 * @license
 * Copyright 2025 AionUi (aionui.com)
 * SPDX-License-Identifier: Apache-2.0
 */

import { Tabs } from '@arco-design/web-react';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LocalAgents from '@/renderer/pages/settings/AgentSettings/LocalAgents';
import ProfileAgents from '@/renderer/pages/settings/AgentSettings/ProfileAgents';
import RemoteAgents from '@/renderer/pages/settings/AgentSettings/RemoteAgents';
import AionScrollArea from '@/renderer/components/base/AionScrollArea';
import { useSettingsViewMode } from '../settingsViewContext';

const AgentModalContent: React.FC = () => {
  const { t } = useTranslation();
  const viewMode = useSettingsViewMode();
  const isPageMode = viewMode === 'page';
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<string>('local');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam === 'remote' || tabParam === 'local' || tabParam === 'profiles') {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (key: string) => {
    setActiveTab(key);
    setSearchParams({ tab: key });
  };

  return (
    <div className='flex flex-col h-full w-full'>
      <Tabs
        activeTab={activeTab}
        onChange={handleTabChange}
        type='line'
        className='flex flex-col flex-1 min-h-0 [&>.arco-tabs-content]:pt-0'
      >
        <Tabs.TabPane key='local' title={t('settings.agentManagement.localAgents')}>
          <AionScrollArea className='flex-1 min-h-0 pb-16px scrollbar-hide' disableOverflow={isPageMode}>
            <LocalAgents />
          </AionScrollArea>
        </Tabs.TabPane>
        <Tabs.TabPane key='profiles' title={t('settings.agentManagement.profiles')}>
          <AionScrollArea className='flex-1 min-h-0 pb-16px scrollbar-hide' disableOverflow={isPageMode}>
            <ProfileAgents />
          </AionScrollArea>
        </Tabs.TabPane>
        <Tabs.TabPane key='remote' title={t('settings.agentManagement.remoteAgents')}>
          <AionScrollArea className='flex-1 min-h-0 pb-16px scrollbar-hide' disableOverflow={isPageMode}>
            <RemoteAgents />
          </AionScrollArea>
        </Tabs.TabPane>
      </Tabs>
    </div>
  );
};

export default AgentModalContent;
