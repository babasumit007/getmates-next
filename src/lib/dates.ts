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

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 0;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Parses DD-MM-YYYY or DD/MM/YYYY into YYYY-MM-DD, or returns null if invalid. */
export function parseDisplayDateToIso(value: string): string | null {
  const match = value.trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Converts YYYY-MM-DD into DD-MM-YYYY for display. */
export function formatIsoDateToDisplay(isoDate: string): string {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** Converts 12-hour parts to 24-hour HH:mm string. */
export function to24HourTime(hour12: number, minute: number, meridiem: "AM" | "PM"): string | null {
  if (!Number.isInteger(hour12) || hour12 < 1 || hour12 > 12) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  let hour24 = hour12 % 12;
  if (meridiem === "PM") hour24 += 12;
  return `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** Converts a local YYYY-MM-DD + HH:mm into a datetime-local string (YYYY-MM-DDTHH:mm). */
export function combineDateAndTime(isoDate: string, time24: string): string {
  if (!isoDate || !time24) return "";
  return `${isoDate}T${time24}`;
}
