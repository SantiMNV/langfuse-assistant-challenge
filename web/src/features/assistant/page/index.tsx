import Page from "@/src/components/layouts/page";
import { Button } from "@/src/components/ui/button";
import { Textarea } from "@/src/components/ui/textarea";
import { cn } from "@/src/utils/tailwind";
import { Loader2, MessageSquarePlus, Send } from "lucide-react";
import { useRouter } from "next/router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAssistantApi } from "./api";
import {
  type AssistantConversationSummary,
  type AssistantMessage,
  type AssistantMessageSender,
} from "./types";

const formatTimestamp = (timestamp: string) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const conversationTitle = (conversation: AssistantConversationSummary) => {
  const date = new Date(conversation.startedAt);
  const formattedDate = Number.isNaN(date.getTime())
    ? "Conversation"
    : new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }).format(date);

  return `Conversation ${formattedDate}`;
};

const senderLabel = (sender: AssistantMessageSender) =>
  sender === "user" ? "You" : "Assistant";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Unexpected error";

export default function AssistantPage() {
  const router = useRouter();
  const projectId = useMemo(() => {
    const routeProjectId = router.query.projectId;
    return typeof routeProjectId === "string" ? routeProjectId : "";
  }, [router.query.projectId]);

  const {
    listConversations,
    getConversation,
    createConversation,
    sendConversationMessage,
  } = useAssistantApi();

  const [conversations, setConversations] = useState<
    AssistantConversationSummary[]
  >([]);
  const [activeConversationId, setActiveConversationId] = useState<
    string | null
  >(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [draftMessage, setDraftMessage] = useState("");

  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isCreatingConversation, setIsCreatingConversation] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const [conversationError, setConversationError] = useState<string | null>(
    null,
  );
  const [messageError, setMessageError] = useState<string | null>(null);

  const messageEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoadingMessages]);

  const loadConversations = useCallback(async () => {
    if (!projectId) {
      setIsLoadingConversations(false);
      return;
    }

    setConversationError(null);
    setIsLoadingConversations(true);

    try {
      const loadedConversations = await listConversations(projectId);

      setConversations(loadedConversations);
      setActiveConversationId((currentConversationId) => {
        if (!currentConversationId) {
          return loadedConversations[0]?.id ?? null;
        }

        return loadedConversations.some(
          (conversation) => conversation.id === currentConversationId,
        )
          ? currentConversationId
          : (loadedConversations[0]?.id ?? null);
      });

      if (loadedConversations.length === 0) {
        setMessages([]);
      }
    } catch (error) {
      setConversationError(errorMessage(error));
    } finally {
      setIsLoadingConversations(false);
    }
  }, [listConversations, projectId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }

    let isCurrentRequest = true;
    setMessageError(null);
    setIsLoadingMessages(true);

    if (!projectId) {
      setIsLoadingMessages(false);
      return;
    }

    void getConversation(activeConversationId, projectId)
      .then((conversation) => {
        if (!isCurrentRequest) return;
        setMessages(conversation.messages);
      })
      .catch((error) => {
        if (!isCurrentRequest) return;
        setMessageError(errorMessage(error));
      })
      .finally(() => {
        if (!isCurrentRequest) return;
        setIsLoadingMessages(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [activeConversationId, getConversation, projectId]);

  const handleCreateConversation = useCallback(async () => {
    if (!projectId) return;

    setConversationError(null);
    setIsCreatingConversation(true);

    try {
      const { id } = await createConversation(projectId);
      const newConversation: AssistantConversationSummary = {
        id,
        startedAt: new Date().toISOString(),
        messageCount: 0,
      };

      setConversations((currentConversations) => [
        newConversation,
        ...currentConversations,
      ]);
      setActiveConversationId(id);
      setMessages([]);
      setMessageError(null);
    } catch (error) {
      setConversationError(errorMessage(error));
    } finally {
      setIsCreatingConversation(false);
    }
  }, [createConversation, projectId]);

  const handleSendMessage = useCallback(async () => {
    const trimmedMessage = draftMessage.trim();
    if (!trimmedMessage || isSending || !projectId) return;

    setMessageError(null);
    setIsSending(true);

    let conversationId = activeConversationId;

    if (!conversationId) {
      try {
        const createdConversation = await createConversation(projectId);
        conversationId = createdConversation.id;

        setConversations((currentConversations) => [
          {
            id: conversationId!,
            startedAt: new Date().toISOString(),
            messageCount: 0,
          },
          ...currentConversations,
        ]);
        setActiveConversationId(conversationId);
      } catch (error) {
        setMessageError(errorMessage(error));
        setIsSending(false);
        return;
      }
    }

    const optimisticMessage: AssistantMessage = {
      id: `tmp-${Date.now()}`,
      conversationId,
      sender: "user",
      content: trimmedMessage,
      timestamp: new Date().toISOString(),
    };

    setDraftMessage("");
    setMessages((currentMessages) => [...currentMessages, optimisticMessage]);

    try {
      const assistantReply = await sendConversationMessage({
        conversationId,
        content: trimmedMessage,
        projectId,
      });

      setMessages((currentMessages) => [...currentMessages, assistantReply]);

      setConversations((currentConversations) =>
        currentConversations.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messageCount: conversation.messageCount + 2,
              }
            : conversation,
        ),
      );
    } catch (error) {
      setMessages((currentMessages) =>
        currentMessages.filter(
          (message) => message.id !== optimisticMessage.id,
        ),
      );
      setDraftMessage(trimmedMessage);
      setMessageError(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  }, [
    activeConversationId,
    createConversation,
    draftMessage,
    isSending,
    projectId,
    sendConversationMessage,
  ]);

  const canSend =
    Boolean(draftMessage.trim()) && !isSending && !isLoadingMessages;

  return (
    <Page
      headerProps={{
        title: "Assistant",
        help: {
          description:
            "Chat with your configured project model. Conversations are saved to your account.",
        },
      }}
    >
      <div className="flex h-full min-h-0 flex-col md:flex-row">
        <aside className="flex w-full flex-col border-b bg-muted/10 md:w-72 md:border-b-0 md:border-r">
          <div className="space-y-2 border-b p-3">
            <Button
              className="w-full"
              onClick={() => void handleCreateConversation()}
              disabled={isCreatingConversation || !projectId}
            >
              {isCreatingConversation ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MessageSquarePlus className="h-4 w-4" />
              )}
              New conversation
            </Button>
            {conversationError ? (
              <p className="text-xs text-destructive">{conversationError}</p>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {isLoadingConversations ? (
              <div className="p-2 text-sm text-muted-foreground">
                Loading conversations...
              </div>
            ) : conversations.length === 0 ? (
              <div className="p-2 text-sm text-muted-foreground">
                No conversations yet.
              </div>
            ) : (
              <ul className="space-y-2">
                {conversations.map((conversation) => {
                  const isActive = conversation.id === activeConversationId;
                  return (
                    <li key={conversation.id}>
                      <button
                        type="button"
                        onClick={() => setActiveConversationId(conversation.id)}
                        className={cn(
                          "w-full rounded-md border px-3 py-2 text-left transition-colors",
                          isActive
                            ? "border-primary bg-primary/10"
                            : "border-border hover:bg-background",
                        )}
                      >
                        <p className="truncate text-sm font-medium">
                          {conversationTitle(conversation)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {conversation.messageCount} messages
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {isLoadingMessages ? (
              <p className="text-sm text-muted-foreground">
                Loading messages...
              </p>
            ) : messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Start the conversation by sending a message.
              </p>
            ) : (
              messages.map((message) => {
                const isUserMessage = message.sender === "user";
                return (
                  <article
                    key={message.id}
                    className={cn(
                      "max-w-2xl rounded-lg border px-4 py-3",
                      isUserMessage
                        ? "ml-auto border-primary bg-primary/5"
                        : "border-border bg-card",
                    )}
                  >
                    <p className="mb-1 text-xs text-muted-foreground">
                      {senderLabel(message.sender)}
                    </p>
                    <p className="whitespace-pre-wrap text-sm">
                      {message.content}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatTimestamp(message.timestamp)}
                    </p>
                  </article>
                );
              })
            )}
            <div ref={messageEndRef} />
          </div>

          <div className="border-t p-4">
            {messageError ? (
              <p className="mb-2 text-sm text-destructive">{messageError}</p>
            ) : null}
            <label htmlFor="assistant-message-input" className="sr-only">
              Type your message
            </label>
            <Textarea
              id="assistant-message-input"
              value={draftMessage}
              onChange={(event) => setDraftMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void handleSendMessage();
                }
              }}
              placeholder="Ask the assistant..."
              rows={3}
              disabled={!projectId || isSending}
              aria-describedby="assistant-message-hint"
            />
            <div className="mt-2 flex items-center justify-between gap-3">
              <p
                id="assistant-message-hint"
                className="text-xs text-muted-foreground"
              >
                Press Enter to send, Shift+Enter for a new line.
              </p>
              <Button
                onClick={() => void handleSendMessage()}
                disabled={!canSend}
                aria-label="Send message"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send
              </Button>
            </div>
          </div>
        </section>
      </div>
    </Page>
  );
}
