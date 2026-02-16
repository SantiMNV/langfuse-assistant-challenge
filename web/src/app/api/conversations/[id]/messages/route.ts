import { prisma, MessageSender } from "@langfuse/shared/src/db";
import { instrumentAsync } from "@langfuse/shared/src/server";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod/v4";
import {
  assertConversationOwnershipOrThrow,
  assertProjectAccessOrThrow,
  callAssistantWithProjectModel,
  getAuthenticatedUserOrThrow,
  handleRouteError,
  messageSenderToApiSender,
  toLLMMessages,
} from "@/src/features/assistant/server/apiUtils";

const ParamsSchema = z.object({
  id: z.string().min(1),
});

const BodySchema = z.object({
  projectId: z.string().min(1),
  content: z.string().trim().min(1),
  provider: z.string().optional(),
});

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const truncateForTrace = (value: string, maxLength = 10_000) => {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}...(truncated)`;
};

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getAuthenticatedUserOrThrow();
    const params = await context.params;
    const { id: conversationId } = ParamsSchema.parse(params);
    const body = BodySchema.parse(await request.json());

    assertProjectAccessOrThrow(user, body.projectId);
    await assertConversationOwnershipOrThrow({
      conversationId,
      userId: user.id,
    });

    await prisma.message.create({
      data: {
        conversationId,
        sender: MessageSender.USER,
        content: body.content,
      },
    });

    const history = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { timestamp: "asc" },
      select: {
        sender: true,
        content: true,
      },
    });

    const llmMessages = toLLMMessages(history);

    const assistantContent = await instrumentAsync(
      { name: "assistant-llm-call" },
      async (span) => {
        span.setAttribute("assistant.project_id", body.projectId);
        span.setAttribute("assistant.conversation_id", conversationId);
        span.setAttribute("assistant.input.user_message", body.content);
        span.setAttribute(
          "assistant.input.prompt",
          truncateForTrace(JSON.stringify(llmMessages)),
        );

        try {
          const completion = await callAssistantWithProjectModel({
            projectId: body.projectId,
            provider: body.provider,
            userId: user.id,
            messages: llmMessages,
            conversationId,
            userMessage: body.content,
          });

          span.setAttribute(
            "assistant.output.reply",
            truncateForTrace(completion),
          );

          return completion;
        } catch (error) {
          span.setAttribute(
            "assistant.output.error",
            error instanceof Error ? error.message : String(error),
          );
          throw error;
        }
      },
    );

    const assistantMessage = await prisma.message.create({
      data: {
        conversationId,
        sender: MessageSender.ASSISTANT,
        content: assistantContent,
      },
      select: {
        id: true,
        conversationId: true,
        sender: true,
        content: true,
        timestamp: true,
      },
    });

    return NextResponse.json({
      message: {
        id: assistantMessage.id,
        conversationId: assistantMessage.conversationId,
        sender: messageSenderToApiSender(assistantMessage.sender),
        content: assistantMessage.content,
        timestamp: assistantMessage.timestamp,
      },
    });
  } catch (error) {
    return handleRouteError("Failed to process conversation message", error);
  }
}
