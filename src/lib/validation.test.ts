import {
  activitySchema,
  authExperienceSchema,
  groupSchema,
  messageSchema,
  onboardingSchema,
  parseInterestsList,
  profileSchema,
  proposalSchema,
  ratingSchema,
  reportSchema,
} from "@/lib/validation";

describe("activitySchema", () => {
  const validActivity = () => ({
    title: "Weekend trail walk",
    description: "An easy walk with coffee afterward.",
    category: "Outdoor Activities",
    startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
    endsAt: "",
    timezone: "Asia/Kolkata",
    locationName: "Cubbon Park",
    city: "Bengaluru",
    minParticipants: "",
    maxParticipants: "12",
    visibility: "public" as const,
    groupId: "",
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
    expect(
      activitySchema.safeParse({ ...validActivity(), minParticipants: "15", maxParticipants: "10" })
        .success,
    ).toBe(false);
    expect(
      activitySchema.safeParse({ ...validActivity(), visibility: "group_only", groupId: "" }).success,
    ).toBe(false);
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
        gender: "",
        dateOfBirth: "",
        profession: "",
        interests: "",
      }).success,
    ).toBe(false);
  });

  it("deduplicates and trims interests", () => {
    expect(parseInterestsList("Hiking, Coffee, Hiking,  Board games ,")).toEqual([
      "Hiking",
      "Coffee",
      "Board games",
    ]);
  });
});

describe("onboardingSchema", () => {
  it("accepts a valid profile and rejects future dates of birth", () => {
    expect(
      onboardingSchema.safeParse({
        displayName: "Sumit",
        gender: "male",
        dateOfBirth: "1995-05-10",
        city: "Bengaluru",
        profession: "Engineer",
        interests: "Cricket, Coffee",
      }).success,
    ).toBe(true);
    expect(
      onboardingSchema.safeParse({
        displayName: "Sumit",
        gender: "male",
        dateOfBirth: "2099-05-10",
        city: "Bengaluru",
        profession: "Engineer",
        interests: "",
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

describe("Phase 1 schemas", () => {
  it("validates proposals, messages, and reports", () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16);
    expect(
      proposalSchema.safeParse({
        title: "Sunday brunch",
        description: "",
        category: "Food & Cafe",
        startsAt: future,
        timezone: "Asia/Kolkata",
        locationName: "",
        city: "Pune",
        minParticipants: "3",
        maxParticipants: "6",
      }).success,
    ).toBe(true);
    expect(messageSchema.safeParse({ content: "   " }).success).toBe(false);
    expect(messageSchema.safeParse({ content: "See you at 7!" }).success).toBe(true);
    expect(reportSchema.safeParse({ reason: "SPAM", details: "Repeated links" }).success).toBe(true);
    expect(ratingSchema.safeParse({ score: 5, comment: "Great host!" }).success).toBe(true);
    expect(ratingSchema.safeParse({ score: 6, comment: "" }).success).toBe(false);
  });
});
