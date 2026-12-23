export const agentPath = (dataSetId: number, agentId: number) => `/data-sets/${dataSetId}/agents/${agentId}`;
export const agentSettingsPath = (dataSetId: number, agentId: number) => `${agentPath(dataSetId, agentId)}/settings`;
