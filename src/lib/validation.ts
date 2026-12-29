import { z } from "zod";

export const activityCategories = [
  "Trekking & Hiking",
  "Sports & Fitness",
  "Food & Cafe",
  "Travel & Road Trips",
  "Movies & Entertainment",
  "Games",
  "Music & Events",
  "Learning & Workshops",
  "Outdoor Activities",
  "Other",
] as const;

export const genderOptions = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "non_binary", label: "Non-binary" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export const reportReasons = [
  { value: "SPAM", label: "Spam or unwanted messages" },
  { value: "HARASSMENT", label: "Harassment or abuse" },
  { value: "FAKE_PROFILE", label: "Fake or impersonation profile" },
  { value: "COMMERCIAL_PROMOTION", label: "Unauthorized commercial promotion" },
  { value: "INAPPROPRIATE_CONTENT", label: "Inappropriate content" },
  { value: "SUSPICIOUS_SCAM", label: "Suspicious activity or scam" },
  { value: "OTHER", label: "Other" },
] as const;

const optionalText = (max: number) =>
  z.union([z.literal(""), z.string().trim().max(max)]);

const timeZoneSchema = z.string().min(1).refine(
  (value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch (error) {
      if (error instanceof RangeError) return false;
      throw error;
    }
  },
  { message: "Choose a valid time zone." },
);

export const signInSchema = z.object({
  email: z.email(),
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z
  .object({
    email: z.email(),
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const authExperienceSchema = z
  .object({
    mode: z.enum(["signup", "login", "forgot_password"]),
    email: z.email("Enter a valid email address."),
    password: z.string(),
    confirmPassword: z.string(),
  })
  .superRefine((value, context) => {
    if (value.mode === "login" && !value.password) {
      context.addIssue({
        code: "custom",
        message: "Enter your password.",
        path: ["password"],
      });
    }
    if (value.mode === "signup" && value.password.length < 8) {
      context.addIssue({
        code: "custom",
        message: "Use at least 8 characters.",
        path: ["password"],
      });
    }
    if (value.mode === "signup" && value.password !== value.confirmPassword) {
      context.addIssue({
        code: "custom",
        message: "Passwords do not match.",
        path: ["confirmPassword"],
      });
    }
  });

export const passwordResetSchema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters."),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const activitySchema = z
  .object({
    title: z.string().trim().min(3).max(120),
    description: optionalText(5000),
    category: z.string().trim().min(1).max(80),
    startsAt: z.string().min(1, "Choose a start date and time."),
    endsAt: z.union([z.literal(""), z.string()]),
    timezone: timeZoneSchema,
    locationName: optionalText(200),
    city: optionalText(120),
    minParticipants: z.union([
      z.literal(""),
      z.string().regex(/^\d+$/, "Enter a whole number."),
    ]),
    maxParticipants: z.union([
      z.literal(""),
      z.string().regex(/^\d+$/, "Enter a whole number."),
    ]),
    visibility: z.enum(["public", "invite_only", "group_only"]),
    groupId: optionalText(80),
  })
  .refine((value) => Number.isFinite(new Date(value.startsAt).getTime()), {
    message: "Choose a valid start date and time.",
    path: ["startsAt"],
  })
  .refine((value) => new Date(value.startsAt).getTime() > Date.now(), {
    message: "Start time must be in the future.",
    path: ["startsAt"],
  })
  .refine(
    (value) =>
      !value.endsAt ||
      (Number.isFinite(new Date(value.endsAt).getTime()) &&
        new Date(value.endsAt) > new Date(value.startsAt)),
    { message: "End time must be after the start time.", path: ["endsAt"] },
  )
  .refine(
    (value) =>
      !value.minParticipants ||
      (Number(value.minParticipants) >= 1 && Number(value.minParticipants) <= 10000),
    { message: "Minimum participants must be between 1 and 10,000.", path: ["minParticipants"] },
  )
  .refine(
    (value) =>
      !value.maxParticipants ||
      (Number(value.maxParticipants) >= 1 && Number(value.maxParticipants) <= 10000),
    { message: "Capacity must be between 1 and 10,000.", path: ["maxParticipants"] },
  )
  .refine(
    (value) =>
      !value.minParticipants ||
      !value.maxParticipants ||
      Number(value.minParticipants) <= Number(value.maxParticipants),
    { message: "Minimum cannot exceed maximum capacity.", path: ["minParticipants"] },
  )
  .refine(
    (value) => value.visibility !== "group_only" || Boolean(value.groupId),
    { message: "Choose a group for group-only activities.", path: ["groupId"] },
  );

export const profileSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  username: z.union([
    z.literal(""),
    z.string().regex(/^[a-zA-Z0-9_]{3,30}$/, "Use 3–30 letters, numbers, or underscores."),
  ]),
  bio: optionalText(500),
  city: optionalText(120),
  countryCode: z.union([
    z.literal(""),
    z.string().regex(/^[A-Za-z]{2}$/, "Enter a two-letter country code."),
  ]),
  gender: z.union([
    z.literal(""),
    z.enum(["male", "female", "non_binary", "prefer_not_to_say"]),
  ]),
  dateOfBirth: z
    .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use DD-MM-YYYY format.")])
    .refine(
      (value) => !value || new Date(`${value}T00:00:00Z`).getTime() < Date.now(),
      { message: "Date of birth must be in the past." },
    ),
  profession: optionalText(80),
  interests: optionalText(400),
});

export const onboardingSchema = z.object({
  displayName: z.string().trim().min(1, "Enter your full name.").max(80),
  gender: z.enum(["male", "female", "non_binary", "prefer_not_to_say"], {
    message: "Choose your gender.",
  }),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date of birth (DD-MM-YYYY).")
    .refine(
      (value) => new Date(`${value}T00:00:00Z`).getTime() < Date.now(),
      { message: "Date of birth must be in the past." },
    ),
  city: z.string().trim().min(1, "Enter your city.").max(120),
  profession: z.string().trim().min(1, "Enter your profession.").max(80),
  interests: optionalText(400),
});

export function parseInterestsList(raw: string): string[] {
  return [...new Set(raw.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 20);
}

export const invitationSearchSchema = z.object({
  query: z.string().trim().min(1).max(80),
});

export const memberSearchSchema = z.object({
  query: z.string().max(80),
});

export const groupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a group name.")
    .max(100, "Group name must be 100 characters or fewer."),
  description: z
    .string()
    .trim()
    .refine(
      (value) => value.split(/\s+/).filter(Boolean).length <= 50,
      "Description cannot exceed 50 words.",
    ),
});

export const proposalSchema = z
  .object({
    title: z.string().trim().min(3, "Enter a title (at least 3 characters).").max(120),
    description: optionalText(2000),
    category: z.string().trim().min(1).max(80),
    startsAt: z.string().min(1, "Choose a start date and time."),
    timezone: timeZoneSchema,
    locationName: optionalText(200),
    city: optionalText(120),
    minParticipants: z.string().regex(/^\d+$/, "Enter a whole number."),
    maxParticipants: z.union([
      z.literal(""),
      z.string().regex(/^\d+$/, "Enter a whole number."),
    ]),
  })
  .refine((value) => Number.isFinite(new Date(value.startsAt).getTime()), {
    message: "Choose a valid start date and time.",
    path: ["startsAt"],
  })
  .refine((value) => new Date(value.startsAt).getTime() > Date.now(), {
    message: "Start time must be in the future.",
    path: ["startsAt"],
  })
  .refine(
    (value) => Number(value.minParticipants) >= 1 && Number(value.minParticipants) <= 10000,
    { message: "Minimum must be between 1 and 10,000.", path: ["minParticipants"] },
  )
  .refine(
    (value) =>
      !value.maxParticipants || Number(value.minParticipants) <= Number(value.maxParticipants),
    { message: "Minimum cannot exceed maximum.", path: ["minParticipants"] },
  );

export const messageSchema = z.object({
  content: z.string().trim().min(1, "Write a message first.").max(1000, "Max 1,000 characters."),
});

export const reportSchema = z.object({
  reason: z.enum([
    "SPAM",
    "HARASSMENT",
    "FAKE_PROFILE",
    "COMMERCIAL_PROMOTION",
    "INAPPROPRIATE_CONTENT",
    "SUSPICIOUS_SCAM",
    "OTHER",
  ]),
  details: optionalText(1000),
});

export const ratingSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: optionalText(500),
});
