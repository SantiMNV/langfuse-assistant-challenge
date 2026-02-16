import { getServerSession, type User } from "next-auth";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import * as opentelemetry from "@opentelemetry/api";
import {
  BaseError,
  ForbiddenError,
  InvalidRequestError,
  LangfuseNotFoundError,
  UnauthorizedError,
} from "@langfuse/shared";
import { MessageSender, prisma } from "@langfuse/shared/src/db";
import {
  ChatMessageRole,
  ChatMessageType,
  contextWithLangfuseProps,
  fetchLLMCompletion,
  LangfuseInternalTraceEnvironment,
  LLMApiKeySchema,
  logger,
  supportedModels,
  type ChatMessage,
} from "@langfuse/shared/src/server";
import { getAuthOptions } from "@/src/server/auth";
import { isProjectMemberOrAdmin } from "@/src/server/utils/checkProjectMembershipOrAdmin";

export const getAuthenticatedUserOrThrow = async () => {
  const authOptions = await getAuthOptions();
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    throw new UnauthorizedError("Unauthenticated");
  }

  return session.user;
};

export const assertProjectAccessOrThrow = (user: User, projectId: string) => {
  if (!isProjectMemberOrAdmin(user, projectId)) {
    throw new ForbiddenError("User is not a member of this project");
  }
};

export const assertConversationOwnershipOrThrow = async (params: {
  conversationId: string;
  userId: string;
}) => {
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: params.conversationId,
      userId: params.userId,
    },
    select: {
      id: true,
    },
  });

  if (!conversation) {
    throw new LangfuseNotFoundError(
      `Conversation ${params.conversationId} not found`,
    );
  }
};

export const messageSenderToApiSender = (sender: MessageSender) => {
  return sender === MessageSender.USER ? "user" : "assistant";
};

export const toLLMMessages = (
  messages: { sender: MessageSender; content: string }[],
): ChatMessage[] => {
  return messages.map((message) =>
    message.sender === MessageSender.USER
      ? {
          role: ChatMessageRole.User,
          type: ChatMessageType.User,
          content: message.content,
        }
      : {
          role: ChatMessageRole.Assistant,
          type: ChatMessageType.AssistantText,
          content: message.content,
        },
  );
};

export const callAssistantWithProjectModel = async (params: {
  projectId: string;
  userId: string;
  messages: ChatMessage[];
  provider?: string;
  conversationId?: string;
  userMessage?: string;
}) => {
  const llmConnection = await prisma.llmApiKeys.findFirst({
    where: {
      projectId: params.projectId,
      ...(params.provider ? { provider: params.provider } : {}),
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  if (!llmConnection) {
    throw new InvalidRequestError(
      params.provider
        ? `No LLM connection found for provider ${params.provider} in project ${params.projectId}`
        : `No LLM connection found in project ${params.projectId}`,
    );
  }

  const parsedConnection = LLMApiKeySchema.safeParse(llmConnection);
  if (!parsedConnection.success) {
    throw new InvalidRequestError(
      `Failed to parse LLM connection ${llmConnection.id}: ${parsedConnection.error.message}`,
    );
  }

  const model =
    parsedConnection.data.customModels[0] ??
    (parsedConnection.data.withDefaultModels
      ? supportedModels[parsedConnection.data.adapter][0]
      : undefined);

  if (!model) {
    throw new InvalidRequestError(
      `No model configured for provider ${parsedConnection.data.provider}`,
    );
  }

  const baggageContext = contextWithLangfuseProps({
    userId: params.userId,
    projectId: params.projectId,
  });

  const completion = await opentelemetry.context.with(
    baggageContext,
    async () => {
      return fetchLLMCompletion({
        llmConnection: parsedConnection.data,
        streaming: false,
        messages: params.messages,
        modelParams: {
          provider: parsedConnection.data.provider,
          adapter: parsedConnection.data.adapter,
          model,
        },
        traceSinkParams: {
          environment: LangfuseInternalTraceEnvironment.PromptExperiments,
          traceId: randomUUID(),
          traceName: "assistant-chat",
          targetProjectId: params.projectId,
          userId: params.userId,
          metadata: {
            source: "assistant",
            conversationId: params.conversationId ?? null,
            userMessage: params.userMessage ?? null,
          },
        },
      });
    },
  );

  if (typeof completion !== "string") {
    throw new InvalidRequestError("LLM provider returned a non-text response");
  }

  return completion;
};

export const handleRouteError = (logMessage: string, error: unknown) => {
  logger.error(logMessage, error);

  if (error instanceof BaseError) {
    return NextResponse.json(
      { error: error.name, message: error.message },
      { status: error.httpCode },
    );
  }

  if (error instanceof Error) {
    const statusCode =
      (error as { status?: number; response?: { status?: number } }).status ??
      (error as { status?: number; response?: { status?: number } }).response
        ?.status ??
      500;
    return NextResponse.json(
      { error: error.name || "Error", message: error.message },
      { status: statusCode },
    );
  }

  return NextResponse.json(
    { error: "Error", message: "Unknown error" },
    { status: 500 },
  );
};
