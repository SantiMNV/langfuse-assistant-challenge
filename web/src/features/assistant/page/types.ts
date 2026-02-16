export type AssistantMessageSender = "user" | "assistant";

export type AssistantConversationSummary = {
  id: string;
  startedAt: string;
  messageCount: number;
};

export type AssistantMessage = {
  id: string;
  sender: AssistantMessageSender;
  content: string;
  timestamp: string;
  conversationId?: string;
};

export type AssistantConversation = {
  id: string;
  startedAt: string;
  messages: AssistantMessage[];
};
