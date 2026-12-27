type ActivityDateStyle = NonNullable<Intl.DateTimeFormatOptions["dateStyle"]>;

export function formatActivityDate(
  startsAt: string,
  timezone: string,
  locale = "en",
  dateStyle: ActivityDateStyle = "medium",
): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle,
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(startsAt));
}
