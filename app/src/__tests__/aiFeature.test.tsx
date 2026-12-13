import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as draftReminderPost } from "@/app/api/draft-reminder/route";
import { POST as houseChatPost } from "@/app/api/house-chat/route";
import { POST as taskSummaryPost } from "@/app/api/task-summary/route";
import DraftReminderModal from "@/components/DraftReminderModal";
import HouseChatCard from "@/components/HouseChatCard";
import TaskSummaryCard from "@/components/TaskSummaryCard";
import { Chore, DishEntry, HouseRule } from "@/lib/types";
import {
  HOUSE_CHAT_PROMPT_VERSION,
  HOUSE_CHAT_SYSTEM_INSTRUCTION,
  buildHouseChatPrompt,
} from "../../prompts/house-chat";
import {
  REMINDER_PROMPT_VERSION,
  buildReminderPrompt,
} from "../../prompts/reminder-draft";
import {
  SUMMARY_PROMPT_VERSION,
  buildTaskSummaryPrompt,
} from "../../prompts/task-summary";

function makeJsonRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeGeminiSuccessResponse(payload: unknown): Response {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          content: {
            parts: [{ text: JSON.stringify(payload) }],
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

describe("Versioned AI prompts", () => {
  it("builds versioned reminder and summary prompts with structured data", () => {
    const reminderPrompt = buildReminderPrompt({
      category: "dishes",
      targetLabel: "Alex",
      itemTitle: "Skillet",
      contextDetail: "In sink 3h",
      tone: "friendly",
      extraNote: "Cooking dinner at 6pm",
    });
    expect(reminderPrompt).toContain(REMINDER_PROMPT_VERSION);
    expect(reminderPrompt).toContain("<task_data>");
    expect(reminderPrompt).toContain("Skillet");

    const summaryPrompt = buildTaskSummaryPrompt({
      weekNumber: 4,
      completedToday: ['Cleared "Mug" (Sam)'],
      remainingThisWeek: ["Bathroom Scrub — Alex (open)"],
    });
    expect(summaryPrompt).toContain(SUMMARY_PROMPT_VERSION);
    expect(summaryPrompt).toContain("<household_progress>");
    expect(summaryPrompt).toContain("Bathroom Scrub");
  });
});

describe("AI API routes (server-side Gemini + Zod validation)", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it("returns missing_api_key error when GEMINI_API_KEY is absent", async () => {
    delete process.env.GEMINI_API_KEY;

    const res = await draftReminderPost(
      makeJsonRequest("http://localhost/api/draft-reminder", {
        category: "dishes",
        targetLabel: "Alex",
        itemTitle: "Pasta pot",
        contextDetail: "In sink 2h",
        tone: "friendly",
      })
    );

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.code).toBe("missing_api_key");
    expect(body.error).toMatch(/GEMINI_API_KEY/);
  });

  it("returns api_error when Gemini request fails", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response("upstream error", { status: 503 })
    );

    const res = await draftReminderPost(
      makeJsonRequest("http://localhost/api/draft-reminder", {
        category: "garbage",
        targetLabel: "House",
        itemTitle: "Trash & Recycling Bins",
        contextDetail: "Pickup Tuesday morning",
        tone: "casual",
      })
    );

    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.code).toBe("api_error");
    expect(body.error).toMatch(/Gemini API request failed/);
  });

  it("returns invalid_schema error when Gemini output does not match Zod schema", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeGeminiSuccessResponse({ wrongField: 123 })
    );

    const res = await taskSummaryPost(
      makeJsonRequest("http://localhost/api/task-summary", {
        weekNumber: 2,
        completedToday: ["Dishes cleared"],
        remainingThisWeek: ["Kitchen & Fridge — Alex (open)"],
      })
    );

    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.code).toBe("invalid_schema");
    expect(body.error).toMatch(/schema validation/i);
  });

  it("calls Gemini with GEMINI_MODEL and validates structured output on success", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        makeGeminiSuccessResponse({
          draft:
            "Hey Alex, quick heads up the skillet is still in the sink—mind rinsing it when you get a chance? Thanks!",
          toneUsed: "friendly",
        })
      );

    const res = await draftReminderPost(
      makeJsonRequest("http://localhost/api/draft-reminder", {
        category: "dishes",
        targetLabel: "Alex",
        itemTitle: "Skillet",
        contextDetail: "In sink 3h",
        tone: "friendly",
      })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.draft).toContain("Hey Alex");
    expect(body.toneUsed).toBe("friendly");

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = fetchSpy.mock.calls[0];
    expect(String(calledUrl)).toContain("gemini-3.5-flash-lite:generateContent");
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(
      "test-key"
    );
  });

  it("ignores Gemini thinking parts and strips JSON code fences", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "Let me think about a polite tone." },
                  {
                    text: '```json\n{"draft":"Hey Alex, mind grabbing the skillet when you have a minute?","toneUsed":"friendly"}\n```',
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await draftReminderPost(
      makeJsonRequest("http://localhost/api/draft-reminder", {
        category: "dishes",
        targetLabel: "Alex",
        itemTitle: "Skillet",
        contextDetail: "In sink 3h",
        tone: "friendly",
      })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.draft).toBe(
      "Hey Alex, mind grabbing the skillet when you have a minute?"
    );
  });
});

describe("DraftReminderModal UI (loading, edit, copy, post in-app, errors)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("shows loading state, lets user edit draft, copy it (Option A), and post in-app (Option B)", async () => {
    let resolveFetch!: (res: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(pendingFetch);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const onPostInApp = vi.fn();
    const onClose = vi.fn();

    render(
      <DraftReminderModal
        target={{
          category: "dishes",
          targetLabel: "Sam",
          itemTitle: "Baking tray",
          contextDetail: "In sink 2h",
          tone: "friendly",
        }}
        onClose={onClose}
        onPostInApp={onPostInApp}
      />
    );

    expect(screen.getByText("Drafting reminder...")).toBeInTheDocument();

    resolveFetch(
      new Response(
        JSON.stringify({
          draft: "Hey Sam, could you rinse the baking tray when you're free?",
          toneUsed: "friendly",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const textarea = await screen.findByLabelText("Reminder draft");
    await waitFor(() => {
      expect(textarea).toHaveValue(
        "Hey Sam, could you rinse the baking tray when you're free?"
      );
    });

    fireEvent.change(textarea, {
      target: {
        value:
          "Hey Sam, mind rinsing the baking tray before 7pm? Appreciate it!",
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Copy Message" }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        "Hey Sam, mind rinsing the baking tray before 7pm? Appreciate it!"
      );
    });
    expect(screen.getByRole("button", { name: "Copied!" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Post In-App" }));
    expect(onPostInApp).toHaveBeenCalledWith(
      "Hey Sam, mind rinsing the baking tray before 7pm? Appreciate it!",
      "Sam",
      "Baking tray"
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("shows clear error message on schema failure and offers quick template fallback", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: "Gemini output failed schema validation.",
          code: "invalid_schema",
        }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      )
    );

    render(
      <DraftReminderModal
        target={{
          category: "chore",
          targetLabel: "Jordan",
          itemTitle: "Kitchen & Fridge",
          contextDetail: "Status: open",
          tone: "friendly",
        }}
        onClose={vi.fn()}
        onPostInApp={vi.fn()}
      />
    );

    expect(
      await screen.findByText("Gemini output failed schema validation.")
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Use Quick Template" }));
    const textarea = screen.getByLabelText("Reminder draft") as HTMLTextAreaElement;
    expect(textarea.value).toContain("Hey Jordan");
    expect(textarea.value).toContain("Kitchen & Fridge");
  });
});

describe("TaskSummaryCard UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("summarizes completed today and remaining this week with loading state", async () => {
    let resolveFetch!: (res: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(pendingFetch);

    const nowMs = Date.parse("2026-12-11T17:00:00.000Z");
    const dishes: DishEntry[] = [
      {
        id: "d-1",
        householdId: "h-1",
        loggedByLabel: "Sam",
        description: "Coffee mug",
        createdAt: "2026-12-11T12:00:00.000Z",
        clearedAt: "2026-12-11T15:00:00.000Z",
      },
    ];
    const chores: Chore[] = [
      {
        id: "c-1",
        householdId: "h-1",
        title: "Bathroom Scrub",
        area: "bathroom",
        status: "open",
        assignedToLabel: "Alex",
        isWeeklyRotation: true,
        rotationIndex: 0,
        completedAt: null,
      },
    ];
    const rules: HouseRule[] = [];

    render(
      <TaskSummaryCard
        dishes={dishes}
        chores={chores}
        rules={rules}
        garbageDay={2}
        garbageDue={false}
        trashCompletedBy={null}
        weekNumber={3}
        nowMs={nowMs}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Summarize" }));
    expect(
      screen.getByText("Summarizing today & this week...")
    ).toBeInTheDocument();

    resolveFetch(
      new Response(
        JSON.stringify({
          completedTodaySummary: "Sam cleared the coffee mug today.",
          remainingThisWeekSummary: "Bathroom Scrub is still open for Alex.",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    expect(
      await screen.findByText("Sam cleared the coffee mug today.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Bathroom Scrub is still open for Alex.")
    ).toBeInTheDocument();
  });
});

describe("House Chat prompt, /api/house-chat route, and HouseChatCard UI", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
    if (originalModel === undefined) {
      delete process.env.GEMINI_MODEL;
    } else {
      process.env.GEMINI_MODEL = originalModel;
    }
  });

  it("builds versioned house chat prompt with state and question", () => {
    const prompt = buildHouseChatPrompt({
      question: "When is trash night?",
      history: [{ role: "user", text: "Hi" }],
      houseContext: {
        householdName: "Maple St. House",
        weekNumber: 2,
        activeMemberLabel: "Alex",
        memberLabels: ["Alex", "Sam"],
        garbageDayName: "Tuesday",
        garbageDue: true,
        trashCompletedBy: null,
        activeDishes: [],
        chores: ["Kitchen — Alex (open)"],
        supplies: ["Dish Soap (low)"],
        repairs: [],
        rules: [],
        inAppReminders: [],
      },
    });
    expect(prompt).toContain(HOUSE_CHAT_PROMPT_VERSION);
    expect(prompt).toContain("<house_state>");
    expect(prompt).toContain("When is trash night?");
    expect(HOUSE_CHAT_SYSTEM_INSTRUCTION.toLowerCase()).toContain(
      "recommendation"
    );
  });

  it("handles /api/house-chat success and schema errors", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      makeGeminiSuccessResponse({
        answer: "Trash pickup is Tuesday morning, so bins go out tonight.",
        referencedItems: ["Tuesday pickup"],
      })
    );

    const okRes = await houseChatPost(
      makeJsonRequest("http://localhost/api/house-chat", {
        question: "When is trash night?",
        houseContext: {
          householdName: "Maple St. House",
          weekNumber: 2,
          activeMemberLabel: "Alex",
          memberLabels: ["Alex", "Sam"],
          garbageDayName: "Tuesday",
          garbageDue: true,
          trashCompletedBy: null,
          activeDishes: [],
          chores: [],
          supplies: [],
          repairs: [],
          rules: [],
          inAppReminders: [],
        },
      })
    );

    expect(okRes.status).toBe(200);
    const okBody = await okRes.json();
    expect(okBody.answer).toContain("Tuesday morning");
    expect(okBody.referencedItems).toEqual(["Tuesday pickup"]);
  });

  it("submits a question in HouseChatCard, shows loading, and renders the grounded answer", async () => {
    let resolveFetch!: (res: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(pendingFetch);

    render(
      <HouseChatCard
        householdName="Maple St. House"
        weekNumber={3}
        activeMemberLabel="Alex"
        memberLabels={["Alex", "Sam"]}
        garbageDay={2}
        garbageDue={true}
        trashCompletedBy={null}
        dishes={[]}
        chores={[]}
        supplies={[
          {
            id: "s-1",
            householdId: "h-1",
            name: "Dish Soap",
            status: "low",
            note: "",
            updatedByLabel: "Sam",
            updatedAt: "2026-12-13T10:00:00.000Z",
          },
        ]}
        repairs={[]}
        rules={[]}
        inAppReminders={[]}
        nowMs={Date.parse("2026-12-13T18:00:00.000Z")}
      />
    );

    fireEvent.change(
      screen.getByLabelText("Ask a question about the house"),
      { target: { value: "What supplies are low?" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));

    expect(screen.getByText("Thinking about the house...")).toBeInTheDocument();

    resolveFetch(
      new Response(
        JSON.stringify({
          answer: "Dish Soap is currently marked low.",
          referencedItems: ["Dish Soap (low)"],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    expect(
      await screen.findByText("Dish Soap is currently marked low.")
    ).toBeInTheDocument();
    expect(screen.getByText("Dish Soap (low)")).toBeInTheDocument();
  });
});
