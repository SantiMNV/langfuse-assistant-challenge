import { useCallback } from "react";
import {
  type AssistantConversation,
  type AssistantConversationSummary,
  type AssistantMessage,
} from "./types";

type JsonError = {
  message?: string;
  error?: string;
};

const getBasePath = () => process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const fetchJson = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`${getBasePath()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = (await response.json()) as T & JsonError;

  if (!response.ok) {
    throw new Error(data.message ?? "Request failed");
  }

  return data;
};

export const listConversations = async (projectId: string) => {
  const data = await fetchJson<{
    conversations: AssistantConversationSummary[];
  }>(`/api/conversations?projectId=${encodeURIComponent(projectId)}`, {
    method: "GET",
  });
  return data.conversations;
};

export const getConversation = async (
  conversationId: string,
  projectId: string,
) => {
  return fetchJson<AssistantConversation>(
    `/api/conversations/${encodeURIComponent(
      conversationId,
    )}?projectId=${encodeURIComponent(projectId)}`,
    {
      method: "GET",
    },
  );
};

export const createConversation = async (projectId: string) => {
  return fetchJson<{ id: string }>(
    `/api/conversations?projectId=${encodeURIComponent(projectId)}`,
    {
      method: "POST",
    },
  );
};

export const sendConversationMessage = async (params: {
  conversationId: string;
  content: string;
  projectId: string;
}) => {
  const data = await fetchJson<{ message: AssistantMessage }>(
    `/api/conversations/${encodeURIComponent(params.conversationId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({
        projectId: params.projectId,
        content: params.content,
      }),
    },
  );

  return data.message;
};

export const useAssistantApi = () => {
  const listConversationsCallback = useCallback(
    (projectId: string) => listConversations(projectId),
    [],
  );
  const getConversationCallback = useCallback(
    (conversationId: string, projectId: string) =>
      getConversation(conversationId, projectId),
    [],
  );
  const createConversationCallback = useCallback(
    (projectId: string) => createConversation(projectId),
    [],
  );
  const sendConversationMessageCallback = useCallback(
    (params: { conversationId: string; content: string; projectId: string }) =>
      sendConversationMessage(params),
    [],
  );

  return {
    listConversations: listConversationsCallback,
    getConversation: getConversationCallback,
    createConversation: createConversationCallback,
    sendConversationMessage: sendConversationMessageCallback,
  };
};
