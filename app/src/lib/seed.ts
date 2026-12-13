import { HouseFlowState } from "./types";

/** Generates a valid RFC 4122 v4 UUID for Postgres uuid primary keys. */
export function generateUuid(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

/** Generates a short household invite code (e.g., HF-7K2M) to avoid unique-key collisions across users. */
export function generateInviteCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `HF-${suffix}`;
}

/** Builds realistic initial sample data with valid UUIDs for seeding a new user's Supabase household. */
export function createSeedState(
  nowMs = Date.now(),
  inviteCode = generateInviteCode()
): HouseFlowState {
  const householdId = generateUuid();
  const memberLabels = [
    "Alex (You)",
    "Housemate B",
    "Housemate C",
    "Housemate D",
  ];

  const minutesAgo = (mins: number) =>
    new Date(nowMs - mins * 60 * 1000).toISOString();

  return {
    household: {
      id: householdId,
      name: "Maple St. House",
      inviteCode,
      garbageDay: 2, // Tuesday morning pickup -> Monday night reminder
      memberLabels,
    },
    dishes: [
      {
        id: generateUuid(),
        householdId,
        loggedByLabel: "Housemate B",
        description: "Cast-iron skillet & 2 pasta bowls",
        createdAt: minutesAgo(200),
        clearedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        loggedByLabel: "Alex (You)",
        description: "Coffee French press & mug",
        createdAt: minutesAgo(25),
        clearedAt: null,
      },
    ],
    chores: [
      {
        id: generateUuid(),
        householdId,
        title: "Kitchen Counters & Fridge Cleanout",
        area: "kitchen",
        status: "in_progress",
        assignedToLabel: memberLabels[0],
        isWeeklyRotation: true,
        rotationIndex: 0,
        completedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        title: "Bathroom Scrub & Vanity",
        area: "bathroom",
        status: "completed",
        assignedToLabel: memberLabels[2],
        isWeeklyRotation: true,
        rotationIndex: 2,
        completedAt: minutesAgo(180),
      },
      {
        id: generateUuid(),
        householdId,
        title: "Living Room & Hall Vacuum",
        area: "living",
        status: "open",
        assignedToLabel: memberLabels[3],
        isWeeklyRotation: true,
        rotationIndex: 3,
        completedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        title: "Porch, Yard & Sidewalk Leaves",
        area: "exterior",
        status: "open",
        assignedToLabel: memberLabels[1],
        isWeeklyRotation: true,
        rotationIndex: 1,
        completedAt: null,
      },
    ],
    supplies: [
      {
        id: generateUuid(),
        householdId,
        name: "Trash Bags",
        status: "out",
        note: "13-gal kitchen bags",
        updatedByLabel: "Housemate B",
        updatedAt: minutesAgo(240),
      },
      {
        id: generateUuid(),
        householdId,
        name: "Toilet Paper",
        status: "low",
        note: "2 rolls left",
        updatedByLabel: "Housemate D",
        updatedAt: minutesAgo(90),
      },
      {
        id: generateUuid(),
        householdId,
        name: "Dish Soap",
        status: "stocked",
        note: "Full bottle under sink",
        updatedByLabel: "Alex (You)",
        updatedAt: minutesAgo(600),
      },
      {
        id: generateUuid(),
        householdId,
        name: "Paper Towels",
        status: "stocked",
        note: "3 rolls in pantry",
        updatedByLabel: "Housemate C",
        updatedAt: minutesAgo(420),
      },
    ],
    repairs: [
      {
        id: generateUuid(),
        householdId,
        title: "Kitchen sink P-trap leak",
        location: "Kitchen",
        status: "reported",
        loggedByLabel: "Housemate C",
        createdAt: minutesAgo(2880),
        reportedAt: minutesAgo(2880),
        fixedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        title: "Porch floodlight bulb out",
        location: "Front Porch",
        status: "reported",
        loggedByLabel: "Housemate B",
        createdAt: minutesAgo(300),
        reportedAt: minutesAgo(300),
        fixedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        title: "Back door screen latch loose",
        location: "Back Porch",
        status: "fixed",
        loggedByLabel: "Alex (You)",
        createdAt: minutesAgo(7200),
        reportedAt: minutesAgo(7200),
        fixedAt: minutesAgo(4320),
      },
    ],
    rules: [
      {
        id: generateUuid(),
        householdId,
        title: "Hallway lights off by 11:00 PM",
        subtitle: "Nightly check",
        checked: true,
        lastCheckedAt: minutesAgo(600),
      },
      {
        id: generateUuid(),
        householdId,
        title: "Dishes cleared within 2 hours",
        subtitle: "Kitchen agreement",
        checked: false,
        lastCheckedAt: null,
      },
      {
        id: generateUuid(),
        householdId,
        title: "Front & back doors locked",
        subtitle: "Evening check",
        checked: true,
        lastCheckedAt: minutesAgo(580),
      },
      {
        id: generateUuid(),
        householdId,
        title: "Fridge cleanout before trash night",
        subtitle: "Weekly Monday evening",
        checked: false,
        lastCheckedAt: null,
      },
    ],
    preferences: {
      theme: "light",
      activeTab: "today",
      activeMemberLabel: "Alex (You)",
      simulatedHoursOffset: 0,
      forceGarbageEve: false,
    },
    weekNumber: 1,
    trashCompletedBy: null,
  };
}
