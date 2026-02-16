/** @jest-environment node */

const mockGetAuthenticatedUserOrThrow = jest.fn();
const mockAssertProjectAccessOrThrow = jest.fn();
const mockCallAssistantWithProjectModel = jest.fn();

jest.mock("@langfuse/shared/src/server", () => {
  const actual = jest.requireActual("@langfuse/shared/src/server");
  return {
    __esModule: true,
    ...actual,
    instrumentAsync: jest.fn(async (_params: unknown, callback: any) =>
      callback({ setAttribute: jest.fn() }),
    ),
  };
});

jest.mock("../features/assistant/server/apiUtils", () => {
  const actual = jest.requireActual("../features/assistant/server/apiUtils");
  return {
    __esModule: true,
    ...actual,
    getAuthenticatedUserOrThrow: (...args: unknown[]) =>
      mockGetAuthenticatedUserOrThrow(...args),
    assertProjectAccessOrThrow: (...args: unknown[]) =>
      mockAssertProjectAccessOrThrow(...args),
    callAssistantWithProjectModel: (...args: unknown[]) =>
      mockCallAssistantWithProjectModel(...args),
  };
});

import {
  GET as getConversations,
  POST as createConversation,
} from "@/src/app/api/conversations/route";
import { GET as getConversationHistory } from "@/src/app/api/conversations/[id]/route";
import { POST as postConversationMessage } from "@/src/app/api/conversations/[id]/messages/route";
import { MessageSender, prisma } from "@langfuse/shared/src/db";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

const TEST_ID_PREFIX = "assistant-route-test";

const createTestUser = async () => {
  const id = `${TEST_ID_PREFIX}-user-${randomUUID()}`;
  return prisma.user.create({
    data: {
      id,
      email: `${id}@example.com`,
    },
  });
};

const createTestConversation = async (userId: string, startedAt?: Date) => {
  return prisma.conversation.create({
    data: {
      id: `${TEST_ID_PREFIX}-conversation-${randomUUID()}`,
      userId,
      ...(startedAt ? { startedAt } : {}),
    },
  });
};

describe("Assistant conversations API routes", () => {
  afterEach(async () => {
    jest.clearAllMocks();

    await prisma.message.deleteMany({
      where: {
        conversation: {
          userId: {
            startsWith: TEST_ID_PREFIX,
          },
        },
      },
    });
    await prisma.conversation.deleteMany({
      where: {
        userId: {
          startsWith: TEST_ID_PREFIX,
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: {
          startsWith: TEST_ID_PREFIX,
        },
      },
    });
  });

  it("lists conversations for the authenticated user ordered by startedAt desc", async () => {
    const authenticatedUser = await createTestUser();
    const otherUser = await createTestUser();

    const olderConversation = await createTestConversation(
      authenticatedUser.id,
      new Date("2026-02-15T10:00:00.000Z"),
    );
    const newerConversation = await createTestConversation(
      authenticatedUser.id,
      new Date("2026-02-16T10:00:00.000Z"),
    );
    const otherUsersConversation = await createTestConversation(
      otherUser.id,
      new Date("2026-02-16T12:00:00.000Z"),
    );

    await prisma.message.createMany({
      data: [
        {
          conversationId: olderConversation.id,
          sender: MessageSender.USER,
          content: "First message in older conversation",
        },
        {
          conversationId: newerConversation.id,
          sender: MessageSender.USER,
          content: "First message in newer conversation",
        },
        {
          conversationId: newerConversation.id,
          sender: MessageSender.ASSISTANT,
          content: "Second message in newer conversation",
        },
        {
          conversationId: otherUsersConversation.id,
          sender: MessageSender.USER,
          content: "Message from another user",
        },
      ],
    });

    mockGetAuthenticatedUserOrThrow.mockResolvedValue(authenticatedUser);
    mockAssertProjectAccessOrThrow.mockImplementation(() => {});

    const response = await getConversations(
      new Request("http://localhost/api/conversations?projectId=project-1"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetAuthenticatedUserOrThrow).toHaveBeenCalledTimes(1);
    expect(mockAssertProjectAccessOrThrow).toHaveBeenCalledWith(
      authenticatedUser,
      "project-1",
    );
    expect(body.conversations).toHaveLength(2);
    expect(
      body.conversations.map((conversation: { id: string }) => conversation.id),
    ).toEqual([newerConversation.id, olderConversation.id]);
    expect(body.conversations).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: olderConversation.id,
          messageCount: 1,
        }),
        expect.objectContaining({
          id: newerConversation.id,
          messageCount: 2,
        }),
      ]),
    );
  });

  it("returns conversation history ordered by message timestamp asc", async () => {
    const authenticatedUser = await createTestUser();
    const conversation = await createTestConversation(authenticatedUser.id);

    const firstMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        sender: MessageSender.USER,
        content: "Hello assistant",
        timestamp: new Date("2026-02-16T10:00:00.000Z"),
      },
    });
    const secondMessage = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        sender: MessageSender.ASSISTANT,
        content: "Hello user",
        timestamp: new Date("2026-02-16T10:00:01.000Z"),
      },
    });

    mockGetAuthenticatedUserOrThrow.mockResolvedValue(authenticatedUser);
    mockAssertProjectAccessOrThrow.mockImplementation(() => {});

    const response = await getConversationHistory(
      new NextRequest(
        `http://localhost/api/conversations/${conversation.id}?projectId=project-1`,
      ),
      { params: Promise.resolve({ id: conversation.id }) },
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockGetAuthenticatedUserOrThrow).toHaveBeenCalledTimes(1);
    expect(mockAssertProjectAccessOrThrow).toHaveBeenCalledWith(
      authenticatedUser,
      "project-1",
    );
    expect(body.id).toBe(conversation.id);
    expect(body.messages).toHaveLength(2);
    expect(
      body.messages.map((message: { content: string }) => message.content),
    ).toEqual(["Hello assistant", "Hello user"]);
    expect(
      body.messages.map((message: { sender: string }) => message.sender),
    ).toEqual(["user", "assistant"]);
    expect(body.messages.map((message: { id: string }) => message.id)).toEqual([
      firstMessage.id,
      secondMessage.id,
    ]);
  });

  it("stores user and assistant messages when posting a new message", async () => {
    const authenticatedUser = await createTestUser();
    const conversation = await createTestConversation(authenticatedUser.id);

    mockGetAuthenticatedUserOrThrow.mockResolvedValue(authenticatedUser);
    mockAssertProjectAccessOrThrow.mockImplementation(() => {});
    mockCallAssistantWithProjectModel.mockResolvedValue("Assistant response");

    const response = await postConversationMessage(
      new NextRequest(
        `http://localhost/api/conversations/${conversation.id}/messages`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            projectId: "project-1",
            content: "What can you do?",
          }),
        },
      ),
      { params: Promise.resolve({ id: conversation.id }) },
    );
    const body = await response.json();

    const persistedMessages = await prisma.message.findMany({
      where: {
        conversationId: conversation.id,
      },
      orderBy: {
        timestamp: "asc",
      },
    });

    expect(response.status).toBe(200);
    expect(mockGetAuthenticatedUserOrThrow).toHaveBeenCalledTimes(1);
    expect(mockAssertProjectAccessOrThrow).toHaveBeenCalledWith(
      authenticatedUser,
      "project-1",
    );
    expect(mockCallAssistantWithProjectModel).toHaveBeenCalledWith(
      expect.objectContaining({
        projectId: "project-1",
        userId: authenticatedUser.id,
        conversationId: conversation.id,
        userMessage: "What can you do?",
      }),
    );
    expect(
      mockCallAssistantWithProjectModel.mock.calls[0]?.[0].messages,
    ).toEqual([
      expect.objectContaining({
        content: "What can you do?",
      }),
    ]);

    expect(body.message).toMatchObject({
      conversationId: conversation.id,
      sender: "assistant",
      content: "Assistant response",
    });

    expect(persistedMessages).toHaveLength(2);
    expect(
      persistedMessages.map((message) => ({
        sender: message.sender,
        content: message.content,
      })),
    ).toEqual([
      {
        sender: MessageSender.USER,
        content: "What can you do?",
      },
      {
        sender: MessageSender.ASSISTANT,
        content: "Assistant response",
      },
    ]);
  });

  it("creates a conversation for the authenticated user", async () => {
    const authenticatedUser = await createTestUser();

    mockGetAuthenticatedUserOrThrow.mockResolvedValue(authenticatedUser);
    mockAssertProjectAccessOrThrow.mockImplementation(() => {});

    const response = await createConversation(
      new Request("http://localhost/api/conversations?projectId=project-1", {
        method: "POST",
      }),
    );
    const body = await response.json();

    const storedConversation = await prisma.conversation.findFirst({
      where: {
        id: body.id,
      },
    });

    expect(response.status).toBe(201);
    expect(mockGetAuthenticatedUserOrThrow).toHaveBeenCalledTimes(1);
    expect(mockAssertProjectAccessOrThrow).toHaveBeenCalledWith(
      authenticatedUser,
      "project-1",
    );
    expect(storedConversation?.userId).toBe(authenticatedUser.id);
  });
});
