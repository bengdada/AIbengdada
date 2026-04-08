import { ipcBridge } from '@/common';
import type { AgentProfileService } from '@process/services/agentProfile/AgentProfileService';

export function initAgentProfileBridge(agentProfileService: AgentProfileService): void {
  ipcBridge.agentProfile.list.provider(async () => {
    return agentProfileService.listProfiles();
  });

  ipcBridge.agentProfile.get.provider(async ({ id }) => {
    return agentProfileService.getProfile(id);
  });

  ipcBridge.agentProfile.create.provider(async (params) => {
    return agentProfileService.createProfile(params);
  });

  ipcBridge.agentProfile.update.provider(async ({ id, updates }) => {
    return agentProfileService.updateProfile(id, updates);
  });

  ipcBridge.agentProfile.generateFactoryDraft.provider(async (params) => {
    return agentProfileService.generateFactoryDraft(params);
  });
}
