import {
  activitySchema,
  authExperienceSchema,
  groupSchema,
  profileSchema,
} from "@/lib/validation";

describe("activitySchema", () => {
  const validActivity = () => ({
    title: "Weekend trail walk",
    description: "An easy walk with coffee afterward.",
    category: "Outdoors",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    endsAt: "",
    timezone: "Asia/Kolkata",
    locationName: "Cubbon Park",
    city: "Bengaluru",
    maxParticipants: "12",
    visibility: "public" as const,
  });

  it("accepts a future activity with a valid capacity", () => {
    expect(activitySchema.safeParse(validActivity()).success).toBe(true);
  });

  it("rejects past start times, reversed times, invalid time zones, and out-of-range capacity", () => {
    const now = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
    expect(activitySchema.safeParse({ ...validActivity(), startsAt: now }).success).toBe(false);
    expect(
      activitySchema.safeParse({
        ...validActivity(),
        endsAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString().slice(0, 16),
      }).success,
    ).toBe(false);
    expect(activitySchema.safeParse({ ...validActivity(), timezone: "not/a-time-zone" }).success).toBe(
      false,
    );
    expect(activitySchema.safeParse({ ...validActivity(), maxParticipants: "10001" }).success).toBe(
      false,
    );
  });
});

describe("authExperienceSchema", () => {
  it("requires a matching confirmation for signup", () => {
    expect(
      authExperienceSchema.safeParse({
        mode: "signup",
        email: "member@example.com",
        password: "a-secure-password",
        confirmPassword: "different-password",
      }).success,
    ).toBe(false);
  });
});

describe("profileSchema", () => {
  it("rejects usernames outside the database constraint", () => {
    expect(
      profileSchema.safeParse({
        displayName: "A GetMates member",
        username: "ab",
        bio: "",
        city: "",
        countryCode: "IN",
      }).success,
    ).toBe(false);
  });
});

describe("groupSchema", () => {
  it("trims valid input and accepts a description of up to 50 words", () => {
    const description = Array.from({ length: 50 }, (_, index) => `word${index}`).join(" ");
    const result = groupSchema.safeParse({
      name: "  Weekend hikers  ",
      description: ` ${description} `,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Weekend hikers");
      expect(result.data.description).toBe(description);
    }
  });

  it("rejects blank or overlong names and descriptions over 50 words", () => {
    const validDescription = Array.from({ length: 51 }, (_, index) => `word${index}`).join(" ");
    expect(groupSchema.safeParse({ name: "   ", description: "" }).success).toBe(false);
    expect(groupSchema.safeParse({ name: "x".repeat(101), description: "" }).success).toBe(false);
    expect(
      groupSchema.safeParse({ name: "Weekend hikers", description: validDescription }).success,
    ).toBe(false);
  });
});
