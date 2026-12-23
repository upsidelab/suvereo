import { useCallback, useEffect, useMemo, useState } from "react";
import { useAnswer } from "@/hooks/use-answer.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { hideCard, isCardHidden } from "../hidden-card.ts";
import { readSteps } from "../read-steps.ts";
import { StepKey, StepStates } from "../steps.ts";

export interface GetStarted {
  /** Null when there is nothing to show, or not yet. */
  steps: StepStates | null;
  isLoading: boolean;
  hide: () => void;
}

/** The steps that set a workspace up, for people who may do them. They need an agent that works; undefined is not known yet. */
export function useGetStarted(dataSetId: number, hasWorkingAgent: boolean | undefined): GetStarted {
  const { account, hasPermission, hasDataSetPermission } = useApplicationContext()!;
  const email = account?.email;
  const can = (code: string) => hasDataSetPermission(code, dataSetId);
  const setsUp = can(PERMISSIONS.AGENT.ADD) || can(PERMISSIONS.AGENT.CHANGE);
  const canConnect = can(PERMISSIONS.INTEGRATION.ADD) && can(PERMISSIONS.INTEGRATION.VIEW);
  const canConverse = can(PERMISSIONS.CONVERSATION.CONVERSE);
  const canShare = hasPermission(PERMISSIONS.DATA_SET_ROLE.ASSIGN);

  const keys = useMemo(() => {
    const allowed: [StepKey, boolean][] = [["integrations", canConnect], ["chat", canConverse], ["access", canShare]];
    return setsUp ? allowed.flatMap(([key, isAllowed]) => (isAllowed ? [key] : [])) : [];
  }, [setsUp, canConnect, canConverse, canShare]);

  const [wasHidden, setWasHidden] = useState(false);
  const isHidden = wasHidden || (email !== undefined && isCardHidden(dataSetId, email));

  const mayShow = keys.length > 0 && !isHidden && hasWorkingAgent !== false;
  const isReady = email !== undefined && hasWorkingAgent !== undefined;
  const ask = useMemo(
    () => (mayShow && isReady ? () => readSteps(dataSetId, email, keys) : null),
    [dataSetId, email, mayShow, isReady, keys],
  );
  const { value, isLoading } = useAnswer(ask);
  const isDone = !!value && value.length > 0 && value.every(([, isStepDone]) => isStepDone);

  const hide = useCallback(() => {
    if (email !== undefined) hideCard(dataSetId, email);
    setWasHidden(true);
  }, [dataSetId, email]);

  // It doesn't come back when an integration is deleted later.
  useEffect(() => {
    if (isDone) hide();
  }, [isDone, hide]);

  const isShown = !!value && value.length > 0 && !isDone && !isHidden;
  return { steps: isShown ? value : null, isLoading: isLoading || (mayShow && !isReady), hide };
}
