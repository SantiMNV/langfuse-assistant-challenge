import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { useRouter } from "next/router";
import type { ReactNode } from "react";
import AssistantPage from "./index";
import { useAssistantApi } from "./api";

jest.mock("../../../components/layouts/page", () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

jest.mock("next/router", () => ({
  useRouter: jest.fn(),
}));

jest.mock("./api", () => ({
  useAssistantApi: jest.fn(),
}));

describe("AssistantPage", () => {
  const mockedUseRouter = useRouter as jest.Mock;
  const mockedUseAssistantApi = useAssistantApi as jest.Mock;

  beforeAll(() => {
    Object.defineProperty(window.HTMLElement.prototype, "scrollIntoView", {
      value: jest.fn(),
      writable: true,
    });
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockedUseRouter.mockReturnValue({
      query: {
        projectId: "project-1",
      },
    });
  });

  it("starts a conversation, sends a message, and renders the assistant response", async () => {
    const listConversations = jest.fn().mockResolvedValue([]);
    const getConversation = jest.fn().mockResolvedValue({
      id: "conversation-1",
      startedAt: "2026-02-16T12:00:00.000Z",
      messages: [],
    });
    const createConversation = jest.fn().mockResolvedValue({
      id: "conversation-1",
    });
    const sendConversationMessage = jest.fn().mockResolvedValue({
      id: "message-assistant-1",
      conversationId: "conversation-1",
      sender: "assistant",
      content: "Assistant response",
      timestamp: "2026-02-16T12:00:02.000Z",
    });

    mockedUseAssistantApi.mockReturnValue({
      listConversations,
      getConversation,
      createConversation,
      sendConversationMessage,
    });

    render(<AssistantPage />);

    await waitFor(() =>
      expect(listConversations).toHaveBeenCalledWith("project-1"),
    );

    fireEvent.click(screen.getByRole("button", { name: "New conversation" }));

    await waitFor(() =>
      expect(createConversation).toHaveBeenCalledWith("project-1"),
    );
    await waitFor(() =>
      expect(getConversation).toHaveBeenCalledWith(
        "conversation-1",
        "project-1",
      ),
    );

    fireEvent.change(screen.getByLabelText("Type your message"), {
      target: {
        value: "Hello assistant",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    await waitFor(() =>
      expect(sendConversationMessage).toHaveBeenCalledWith({
        conversationId: "conversation-1",
        projectId: "project-1",
        content: "Hello assistant",
      }),
    );

    expect(await screen.findByText("Hello assistant")).toBeInTheDocument();
    expect(await screen.findByText("Assistant response")).toBeInTheDocument();
    expect(screen.getByText("2 messages")).toBeInTheDocument();
  });
});
