import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { DataSetAccess } from "@/lib/types.ts";
import { StepKey, StepStates } from "./steps.ts";

const api = new ApiClient(authenticationProviderInstance);

/** Null when no installed plugin offers an integration, so there is nothing to connect. */
async function hasIntegrations(dataSetId: number): Promise<boolean | null> {
  const [types, integrations] = await Promise.all([api.integrations().listTypes(), api.integrations().list(dataSetId)]);
  return integrations.length > 0 || (types.length > 0 ? false : null);
}

const hasConversations = async (dataSetId: number) => (await api.conversations().getConversations(dataSetId)).count > 0;

/** Someone else has a role here, on their own or through a group. Service accounts and admins without a role don't count. */
function isShared({ members, groups }: DataSetAccess, email: string): boolean {
  return members.some(({ user }) => !user.isServiceAccount && user.email !== email)
    || groups.some(({ group }) => group.memberCount > 0);
}

/** Fails when any of them can't be read, rather than tell someone to do what is done. */
export async function readSteps(dataSetId: number, email: string, keys: StepKey[]): Promise<StepStates> {
  const read: Record<StepKey, () => Promise<boolean | null>> = {
    integrations: () => hasIntegrations(dataSetId),
    chat: () => hasConversations(dataSetId),
    access: async () => isShared(await api.dataSets().getDataSetAccess(dataSetId), email),
  };
  const answers = await Promise.all(keys.map((key) => read[key]()));
  return keys.flatMap((key, index): StepStates => {
    const isDone = answers[index];
    return isDone === null ? [] : [[key, isDone]];
  });
}
