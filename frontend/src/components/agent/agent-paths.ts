export const agentPath = (dataSetId: number, agentId: number) => `/data-sets/${dataSetId}/agents/${agentId}`;
export const agentSettingsPath = (dataSetId: number, agentId: number) => `${agentPath(dataSetId, agentId)}/settings`;
export const newChatPath = (dataSetId: number, agentId: number) => `/data-sets/${dataSetId}/chat/new/${agentId}`;
