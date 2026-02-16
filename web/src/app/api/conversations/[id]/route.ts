import { LangfuseNotFoundError } from "@langfuse/shared";
import { prisma } from "@langfuse/shared/src/db";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod/v4";
import {
  assertProjectAccessOrThrow,
  getAuthenticatedUserOrThrow,
  handleRouteError,
  messageSenderToApiSender,
} from "@/src/features/assistant/server/apiUtils";

const ParamsSchema = z.object({
  id: z.string().min(1),
});

const QuerySchema = z.object({
  projectId: z.string().min(1),
});

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getAuthenticatedUserOrThrow();
    const params = await context.params;
    const { id } = ParamsSchema.parse(params);
    const { projectId } = QuerySchema.parse({
      projectId: request.nextUrl.searchParams.get("projectId"),
    });
    assertProjectAccessOrThrow(user, projectId);

    const conversation = await prisma.conversation.findFirst({
      where: {
        id,
        userId: user.id,
      },
      select: {
        id: true,
        startedAt: true,
        messages: {
          orderBy: {
            timestamp: "asc",
          },
          select: {
            id: true,
            sender: true,
            content: true,
            timestamp: true,
          },
        },
      },
    });

    if (!conversation) {
      throw new LangfuseNotFoundError(`Conversation ${id} not found`);
    }

    return NextResponse.json({
      id: conversation.id,
      startedAt: conversation.startedAt,
      messages: conversation.messages.map((message) => ({
        id: message.id,
        sender: messageSenderToApiSender(message.sender),
        content: message.content,
        timestamp: message.timestamp,
      })),
    });
  } catch (error) {
    return handleRouteError("Failed to fetch conversation", error);
  }
}
