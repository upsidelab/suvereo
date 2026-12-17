import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { AlwaysOnEvent, AlwaysOnInstanceStatus, AlwaysOnTurn } from "@/lib/types.ts";
import { ChatItem, compileChatHistory, USER_MESSAGE_TYPE } from "@/components/always-on-agents/chat-history.ts";

const api = new ApiClient(authenticationProviderInstance);
const POLL_MS = 3000;
const HISTORY_SIZE = 50;
const TAIL_SIZE = 25;

const SETTLED = "finished,failed";
const isSettled = (event: AlwaysOnEvent) => event.status === "finished" || event.status === "failed";
const isUserMessage = (event: AlwaysOnEvent) => event.type === USER_MESSAGE_TYPE;

type Window = { events: AlwaysOnEvent[]; hasMore: boolean };

const emptyWindow: Window = { events: [], hasMore: false };

export function useInstanceChat(instanceId: number, instanceStatus: AlwaysOnInstanceStatus) {
  const [history, setHistory] = useState<Map<number, AlwaysOnEvent>>(new Map());
  const [hasEarlier, setHasEarlier] = useState(false);
  const [loadingEarlier, setLoadingEarlier] = useState(false);
  const [recent, setRecent] = useState<Window>(emptyWindow);
  const [active, setActive] = useState<Window>(emptyWindow);
  const [turns, setTurns] = useState<Map<number, AlwaysOnTurn[]>>(new Map());
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const settledTurns = useRef<Map<number, AlwaysOnTurn[]>>(new Map());
  const knownHistory = useRef<Map<number, AlwaysOnEvent>>(new Map());
  const loadedPages = useRef(0);
  const awaited = useRef<Set<number>>(new Set());
  const [awaitedCount, setAwaitedCount] = useState(0);

  const fetchMessagePage = useCallback(
    (page: number) =>
      api.alwaysOnAgents().listEvents(
        instanceId,
        { type: USER_MESSAGE_TYPE, status: SETTLED, ordering: "-finished_at", eventCountBetweenPreviousOfType: true },
        page,
        HISTORY_SIZE
      ),
    [instanceId]
  );

  const refreshTurns = useCallback(
    async (events: AlwaysOnEvent[]) => {
      const missing = events
        .filter(event => isUserMessage(event) && event.status !== "pending")
        .filter(event => !settledTurns.current.has(event.id))
        .map(event => event.id);
      const fetched = missing.length ? await api.alwaysOnAgents().listTurns(instanceId, missing) : [];

      const byEvent = new Map<number, AlwaysOnTurn[]>();
      for (const turn of fetched) byEvent.set(turn.eventId, [...(byEvent.get(turn.eventId) ?? []), turn]);
      for (const event of events) {
        if (isSettled(event) && byEvent.has(event.id)) settledTurns.current.set(event.id, byEvent.get(event.id)!);
      }
      setTurns(() => {
        const merged = new Map(settledTurns.current);
        for (const [eventId, eventTurns] of byEvent) if (!merged.has(eventId)) merged.set(eventId, eventTurns);
        return merged;
      });
    },
    [instanceId]
  );

  const mergeHistory = useCallback((events: AlwaysOnEvent[]) => {
    for (const event of events) knownHistory.current.set(event.id, event);
    setHistory(new Map(knownHistory.current));
  }, []);

  const refresh = useCallback(async () => {
    const events = api.alwaysOnAgents();
    const [pending, inProgress, awaitedNow] = await Promise.all([
      events.listEvents(instanceId, { status: "pending" }, 1, TAIL_SIZE),
      events.listEvents(instanceId, { status: "in_progress" }, 1, TAIL_SIZE),
      Promise.all([...awaited.current].map(id => events.getEvent(instanceId, id))),
    ]);
    const tail = await events.listEvents(instanceId, { status: SETTLED, ordering: "-finished_at" }, 1, TAIL_SIZE);

    const settledAwaited = awaitedNow.filter(isSettled);
    const newMessages: AlwaysOnEvent[] = [];
    const needsMessages = !loadedPages.current
      || tail.results.some(event => isUserMessage(event) && !knownHistory.current.has(event.id))
      || settledAwaited.some(event => !knownHistory.current.has(event.id));
    if (needsMessages) {
      const page = await fetchMessagePage(1);
      newMessages.push(...page.results);
      if (!loadedPages.current) {
        loadedPages.current = 1;
        setHasEarlier(Boolean(page.next));
      }
    }

    const settledIds = new Set(tail.results.map(event => event.id));
    const unsettled = new Map<number, AlwaysOnEvent>();
    for (const event of [...awaitedNow.filter(item => !isSettled(item)), ...inProgress.results, ...pending.results]) {
      if (!settledIds.has(event.id) && !unsettled.has(event.id)) unsettled.set(event.id, event);
    }
    const activeEvents = [...unsettled.values()];
    await refreshTurns([...newMessages, ...activeEvents]);

    for (const event of settledAwaited) awaited.current.delete(event.id);
    setAwaitedCount(awaited.current.size);
    if (newMessages.length) mergeHistory(newMessages);
    setRecent({ events: tail.results, hasMore: Boolean(tail.next) });
    setActive({ events: activeEvents, hasMore: Boolean(pending.next || inProgress.next) });
    setLoaded(true);
    setError(null);
  }, [instanceId, fetchMessagePage, refreshTurns, mergeHistory]);

  const loadEarlier = useCallback(async () => {
    setLoadingEarlier(true);
    try {
      let page = loadedPages.current;
      let fresh: AlwaysOnEvent[] = [];
      let more = true;
      while (more && !fresh.length) {
        page += 1;
        const result = await fetchMessagePage(page);
        fresh = result.results.filter(event => !knownHistory.current.has(event.id));
        more = Boolean(result.next);
      }
      loadedPages.current = page;
      await refreshTurns(fresh);
      mergeHistory(fresh);
      setHasEarlier(more);
    } catch {
      setError("Could not load earlier messages.");
    } finally {
      setLoadingEarlier(false);
    }
  }, [fetchMessagePage, refreshTurns, mergeHistory]);

  const hasActiveEvents = active.events.length > 0;
  const shouldPoll = !loaded || (instanceStatus === "running" && (awaitedCount > 0 || hasActiveEvents))
    || active.events.some(event => event.status === "in_progress");

  useEffect(() => {
    settledTurns.current = new Map();
    knownHistory.current = new Map();
    loadedPages.current = 0;
    awaited.current = new Set();
    setAwaitedCount(0);
    setLoaded(false);
    setHistory(new Map());
    setHasEarlier(false);
    setRecent(emptyWindow);
    setActive(emptyWindow);
    setTurns(new Map());
  }, [instanceId]);

  useEffect(() => {
    if (!shouldPoll) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      try {
        await refresh();
      } catch {
        if (alive) setError("Could not load the conversation.");
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [shouldPoll, refresh]);

  const send = useCallback(async (text: string) => {
    const event = await api.alwaysOnAgents().postEvent(instanceId, USER_MESSAGE_TYPE, { text });
    awaited.current.add(event.id);
    setAwaitedCount(awaited.current.size);
    await refresh();
  }, [instanceId, refresh]);

  const items: ChatItem[] = compileChatHistory(
    {
      messages: [...history.values()],
      recent: recent.events,
      recentHasMore: recent.hasMore,
      active: active.events,
      activeHasMore: active.hasMore,
      windowSize: TAIL_SIZE,
    },
    turns
  );
  return { items, loaded, error, send, hasEarlier, loadingEarlier, loadEarlier, polling: shouldPoll };
}
