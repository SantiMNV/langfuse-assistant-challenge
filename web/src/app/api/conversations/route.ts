import { z } from "zod/v4";
import { NextResponse } from "next/server";
import { prisma } from "@langfuse/shared/src/db";
import {
  assertProjectAccessOrThrow,
  getAuthenticatedUserOrThrow,
  handleRouteError,
} from "@/src/features/assistant/server/apiUtils";

export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  projectId: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUserOrThrow();
    const { projectId } = QuerySchema.parse({
      projectId: new URL(request.url).searchParams.get("projectId"),
    });
    assertProjectAccessOrThrow(user, projectId);

    const conversations = await prisma.conversation.findMany({
      where: { userId: user.id },
      orderBy: { startedAt: "desc" },
      select: {
        id: true,
        startedAt: true,
        _count: { select: { messages: true } },
      },
    });

    return NextResponse.json({
      conversations: conversations.map((conversation) => ({
        id: conversation.id,
        startedAt: conversation.startedAt,
        messageCount: conversation._count.messages,
      })),
    });
  } catch (error) {
    return handleRouteError("Failed to list conversations", error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUserOrThrow();
    const { projectId } = QuerySchema.parse({
      projectId: new URL(request.url).searchParams.get("projectId"),
    });
    assertProjectAccessOrThrow(user, projectId);

    const conversation = await prisma.conversation.create({
      data: { userId: user.id },
      select: { id: true },
    });

    return NextResponse.json({ id: conversation.id }, { status: 201 });
  } catch (error) {
    return handleRouteError("Failed to create conversation", error);
  }
}
