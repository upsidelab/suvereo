import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { PlusIcon } from "lucide-react";
import { ApiClient, TaskHandle } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";
import { PERMISSIONS } from "@/lib/permissions/codes.ts";
import { DATA_SET_PAGES } from "@/lib/permissions/pages.ts";

import { PageMain } from "@/components/util/page-main.tsx";
import { PageHeading } from "@/components/util/page-heading.tsx";
import { Button } from "@/components/ui/button.tsx";
import { MessageBubble } from "@/components/conversation-view/message-bubble.tsx";
import { AttachmentBubble } from "@/components/conversation-view/attachment-bubble.tsx";
import { MessageError } from "@/components/conversation-view/message-error.tsx";
import { MessageBubbleTyping } from "@/components/conversation-view/message-bubble-typing.tsx";
import { ChatWindow } from "@/components/conversation-view/chat-window.tsx";
import { appendToken, endStreamedMessage, markAsAnswer } from "@/components/conversation-view/streamed-answer.ts";
import { fileVersions, isAgentFile, toFileMessage } from "@/components/conversation-view/file-messages.ts";
import { NotFound } from "@/pages/not-found.tsx";
import { ApiError } from "@/lib/api-error.ts";

import type { AgentDetails } from "@/lib/types";
import type { Conversation as ConversationSchema } from '@/lib/types.ts';
import type { Message, MessageFile } from "@/components/conversation-view/message-composer.tsx";
import { useBreadcrumbs } from "@/lib/breadcrumbs.ts";

const DEFAULT_STATUS_TEXT = "Thinking...";

export type FileMessageProps = {
  id: number | null;
  type: "file";
  file_name: string;
  file_type: string;
  file_id?: number | null;
  file_source?: "user" | "agent" | null;
};

export type TextMessageProps = {
  type: "human" | "ai" | "notice" | "intermediate_step";
  text: string;
  id: number | null;
};

export type MessageProps = TextMessageProps | FileMessageProps;

interface ChatSessionProps {
  pendingMessage?: Message;
}

const api = new ApiClient(authenticationProviderInstance);
const streamingEnabled = Boolean(import.meta.env.VITE_WS_BASE);

export function ChatSession({ pendingMessage }: ChatSessionProps) {
  const { id: dataSetInUrl, chatId } = useParams();
  const { dataSetId, account, hasDataSetPermission } = useApplicationContext()!;
  const navigate = useNavigate();

  const [loadedConversation, setConversation] = useState<ConversationSchema | null>(null);
  const [isConversationUnavailable, setIsConversationUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isAgentLoading, setIsAgentLoading] = useState(false);
  const [statusText, setStatusText] = useState("Thinking...");
  const [messages, setMessages] = useState<MessageProps[]>([]);
  const [agentId, setAgentId] = useState<number | undefined>();
  const [agentDetails, setAgentDetails] = useState<AgentDetails>();

  const initialized = useRef(false);
  const usePolling = useRef(!streamingEnabled);
  const lastMessageRef = useRef<HTMLDivElement | null>(null);
  const ws = useRef<WebSocket | null>(null);

  const conversationId = Number(chatId);
  const isElsewhere = loadedConversation?.data_set_id !== undefined
    && loadedConversation.data_set_id !== Number(dataSetInUrl);
  const conversation = isElsewhere ? null : loadedConversation;
  const isAgentDeleted = !!conversation?.agent.deleted_at;
  const isAgentCorrupted = !!conversation?.agent.corrupted;
  const isExecutionConversation = !!conversation?.is_execution_conversation;
  const isOwnConversation = !conversation || conversation.user_email === account?.email;
  const canConverse = hasDataSetPermission(PERMISSIONS.CONVERSATION.CONVERSE);
  const isLocked = isElsewhere || isAgentDeleted || isAgentCorrupted || isExecutionConversation || !isOwnConversation || !canConverse;
  const title = pendingMessage?.text || conversation?.summary || (isExecutionConversation ? "Conversation of a run" : "");
  const canOpen = (page: keyof typeof DATA_SET_PAGES) => DATA_SET_PAGES[page].some((code) => hasDataSetPermission(code));
  const isUnderRuns = canOpen("agentic-executions") && (isExecutionConversation || !canOpen("history"));

  const section = () => {
    if (isUnderRuns) return { label: "Agentic executions", to: `/data-sets/${dataSetId}/agentic-executions` };
    return canConverse
      ? { label: "Chat", to: `/data-sets/${dataSetId}/chat/new` }
      : { label: "Conversations", to: `/data-sets/${dataSetId}/history` };
  };

  useBreadcrumbs(
    "workspace",
    section(),
    ...(title ? [{ label: title, hiddenFromTab: true }] : []),
  );

  const scrollToLastMessage = (timeout = 0) => {
    setTimeout(() => {
      lastMessageRef.current?.scrollIntoView({ behavior: "smooth" });
    }, timeout);
  };

  // Cleanup WebSocket on unmount
  useEffect(() => {
    return () => {
      ws.current?.close();
    };
  }, []);

  useEffect(() => {
    const loadMessages = async () => {
      const initChat = pendingMessage && !initialized.current;

      if (initChat) {
        // React StrictMode renders this component twice, but we can't execute this callback twice.
        initialized.current = true;
        await onMessageComposerSubmit(pendingMessage);
      }

      let conversation: ConversationSchema;
      try {
        conversation = await api.conversations().getConversation(conversationId);
      } catch (loadError) {
        if (loadError instanceof ApiError && [403, 404].includes(loadError.response.status)) {
          setIsConversationUnavailable(true);
          return;
        }
        throw loadError;
      }
      setConversation(conversation);
      setAgentId(conversation.agent?.id);

      if (pendingMessage) {
        return;
      }

      const initialMessages = conversation.history as MessageProps[];
      setMessages(initialMessages);

      scrollToLastMessage(100);
    };

    loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const loadAgentDetails = async () => {
      if (!agentId || agentDetails || isLocked) {
        return;
      }

      try {
        const agentDetails = await api.agents().getAgentById(agentId);
        setAgentDetails(agentDetails);
      } catch (error) {
        console.error('Failed to load agent details:', error);
      }
    };

    loadAgentDetails();
  }, [agentId, agentDetails, isLocked]);

  const handleWebSocketMessage = (event: MessageEvent) => {
    const data = JSON.parse(event.data);
    const eventType = data.event;

    const handlers: Record<string, () => void> = {
      on_parser_stream: () => {
        setIsLoading(false);
        setIsAgentLoading(false);

        setMessages((prevMessages) => appendToken(prevMessages, data.data.chunk));
        scrollToLastMessage();
      },
      message_end: () => {
        setIsAgentLoading(true);
        setMessages(endStreamedMessage);
      },
      message_id: () => {
        setIsLoading(false);
        setIsAgentLoading(false);
        setMessages((prevMessages) => markAsAnswer(prevMessages, data.data.output, data.data.text ?? ""));
        setStatusText(DEFAULT_STATUS_TEXT);
      },
      tool_call: () => {
        setStatusText(`Invoking ${data.data.tool_name}...`);
      },
      tool_done: () => {
        setStatusText(DEFAULT_STATUS_TEXT);
      },
      file_attached: () => {
        setMessages((prevMessages) => [...prevMessages, toFileMessage(data.data)]);
        scrollToLastMessage();
      },
      error: () => {
        setIsLoading(false);
        setIsAgentLoading(false);
        setStatusText(DEFAULT_STATUS_TEXT);
        setMessages((prevMessages) => [
          ...prevMessages,
          { type: "notice", text: data.data.output, id: null },
        ]);
      },
    };

    const handler = handlers[eventType];
    if (handler) {
      handler();
    } else if (data.error) {
      setIsLoading(false);
    }
  };

  const handleWebSocketError = () => {
    usePolling.current = true;
  };

  const handleWebSocketClose = (event: CloseEvent) => {
    if (!event.wasClean) {
      usePolling.current = true;
    }
  };

  const createWsConnection = async (conversationId: number): Promise<boolean> => {
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      return true;
    }

    if (ws.current) {
      ws.current.close();
    }

    let ticket: string;
    try {
      ticket = await api.conversations().getWebSocketTicket();
    } catch {
      usePolling.current = true;
      return false;
    }

    return new Promise((resolve) => {
      ws.current = new WebSocket(`${import.meta.env.VITE_WS_BASE}/ws/chat/${conversationId}/?ticket=${encodeURIComponent(ticket)}`);

      ws.current.onopen = () => {
        resolve(true);
      };
      ws.current.onmessage = handleWebSocketMessage;
      ws.current.onerror = () => {
        handleWebSocketError();
        resolve(false);
      };
      ws.current.onclose = (event) => {
        handleWebSocketClose(event);
        resolve(false);
      };

      setTimeout(() => {
        if (ws.current && ws.current.readyState !== WebSocket.OPEN) {
          usePolling.current = true;
          ws.current.close();
          resolve(false);
        }
      }, 5000);
    });
  };

  const updateTaskStatus = async (conversationId: number, taskHandle: TaskHandle, streaming: boolean) => {
    if (streaming) {
      return;
    }

    try {
      const history = await api.conversations().fetchHistoryWhenAnswered(conversationId!, taskHandle);

      if (history) {
        setIsAgentLoading(false);
        setMessages(history as MessageProps[]);
        setIsLoading(false);
        scrollToLastMessage();
      } else {
        setTimeout(() => updateTaskStatus(conversationId, taskHandle, streaming), 2000);
      }
    } catch {
      setIsLoading(false);
      setIsAgentLoading(false);
    }
  };

  // Uploads stay hidden until the message is sent, so their bubbles get a file id only from the history.
  const addFileMessages = (files: MessageFile[]) => {
    const fileMessages = files.map<FileMessageProps>(file => ({
      ...toFileMessage({ id: file.id, filename: file.name, source: "user" }),
      file_id: null,
    }));

    setMessages((prev) => [ ...prev, ...fileMessages ]);
  }

  const addUserMessage = (message: string) => {
    setMessages((prev) => [
      ...prev,
      { type: "human", text: message, id: null }
    ]);
    scrollToLastMessage();
  };

  const onMessageComposerSubmit = async (message: Message) => {
    setIsLoading(true);
    setIsAgentLoading(true);
    setStatusText("Thinking...");
    addFileMessages(message.files);
    addUserMessage(message.text);

    let taskHandle: TaskHandle;
    try {
      taskHandle = await api.conversations().sendMessage(conversationId, dataSetId!, message.text, streamingEnabled, message.files.map(f => f.id));
    } catch {
      setIsLoading(false);
      setIsAgentLoading(false);
      setMessages((prev) => [
        ...prev,
        { type: "notice", text: "You don't have permission to converse in this data set", id: null },
      ]);
      return;
    }
    usePolling.current = !taskHandle.streaming;

    if (taskHandle.streaming) {
      const connected = await createWsConnection(conversationId);
      if (!connected) {
        usePolling.current = true;
      }
    }

    try {
      updateTaskStatus(conversationId, taskHandle, !usePolling.current);
    } catch {
      setIsLoading(false);
      setIsAgentLoading(false);
    }
  };

  const isUserMessage = (message: MessageProps) => {
    return message.type === "human" || (message.type === "file" && !isAgentFile(message));
  };

  const versions = useMemo(() => fileVersions(messages), [messages]);

  if (isConversationUnavailable || isElsewhere) {
    return <NotFound />;
  }


  return (
    <PageMain className="flex grow flex-col py-0">
      {conversation &&
        <>
          <PageHeading
              title={title}
              description={`Chat with ${conversation.agent.name}`}
              className="sticky top-0 pt-4 bg-background z-10"
          >
            {canConverse && (
              <Button variant="outline" onClick={() => navigate(`/data-sets/${dataSetId}/chat/new/${encodeURIComponent(conversation.agent.id)}`)}>
                <PlusIcon />
                New Chat
              </Button>
            )}
          </PageHeading>
          <ChatWindow
            className="pt-16"
            onSubmit={onMessageComposerSubmit}
            isLoading={isLoading}
            conversationLocked={isLocked}
            conversationId={conversationId}
            agentId={agentId}
            fileUploadEnabled={agentDetails?.file_upload}
          >
            <div className="grow flex-1 space-y-4">
              {messages.map((message, index) => {
                const inMessageGroup = isUserMessage(message) && index > 0 && isUserMessage(messages[index - 1]);

                if (message.type === "notice") {
                  return (
                    <MessageError key={index} text={message.text} />
                  );
                }

                if (message.type === "file") {
                  return (
                    <AttachmentBubble
                      key={index}
                      variant={isAgentFile(message) ? "secondary" : "primary"}
                      message={message}
                      conversationId={conversationId}
                      version={versions[index]}
                      inMessageGroup={inMessageGroup}
                    />
                  );
                }

                if (message.type === 'intermediate_step' && message.text.trim() === '') {
                  return null;
                }

                if (message.type === 'ai' && message.text === '') {
                  return (<MessageBubbleTyping key={index} statusText={statusText} />);
                }

                return (
                  <MessageBubble
                    key={index}
                    text={message.text}
                    variant={message.type === "human" ? "primary" : "secondary"}
                    questionId={message.type === "intermediate_step" ? null : message.id}
                    inMessageGroup={inMessageGroup}
                    canGiveFeedback={isOwnConversation}
                  />
                );
              })}
              {isAgentLoading && <MessageBubbleTyping statusText={statusText} />}
              <div className="mb-4" />
              <div ref={lastMessageRef} />
            </div>
          </ChatWindow>
        </>
      }
    </PageMain>
  );
}
