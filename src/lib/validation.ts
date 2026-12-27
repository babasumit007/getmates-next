import { z } from "zod";

export const activityCategories = [
  "Outdoors",
  "Food & Drink",
  "Sports",
  "Games",
  "Arts & Culture",
  "Music",
  "Travel",
  "Other",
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
    maxParticipants: z.union([
      z.literal(""),
      z.string().regex(/^\d+$/, "Enter a whole number."),
    ]),
    visibility: z.enum(["public", "invite_only"]),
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
      !value.maxParticipants ||
      (Number(value.maxParticipants) >= 1 && Number(value.maxParticipants) <= 10000),
    { message: "Capacity must be between 1 and 10,000.", path: ["maxParticipants"] },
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
});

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
