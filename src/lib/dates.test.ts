import {
  combineDateAndTime,
  daysInMonth,
  formatActivityDate,
  formatIsoDateToDisplay,
  parseDisplayDateToIso,
  to24HourTime,
} from "@/lib/dates";

describe("formatActivityDate", () => {
  it("formats an activity start in the activity's saved time zone", () => {
    const formatted = formatActivityDate("2026-12-20T12:30:00.000Z", "Asia/Calcutta");

    expect(formatted).toContain("6:00 PM");
    expect(formatted).not.toContain("12:30 PM");
  });
});

describe("date picker helpers", () => {
  it("handles leap years and month lengths", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
  });

  it("parses and formats DD-MM-YYYY dates", () => {
    expect(parseDisplayDateToIso("29-02-2024")).toBe("2024-02-29");
    expect(parseDisplayDateToIso("29-02-2026")).toBeNull();
    expect(formatIsoDateToDisplay("2026-12-27")).toBe("27-12-2026");
  });

  it("converts 12-hour times to 24-hour strings", () => {
    expect(to24HourTime(12, 0, "AM")).toBe("00:00");
    expect(to24HourTime(12, 30, "PM")).toBe("12:30");
    expect(to24HourTime(6, 15, "PM")).toBe("18:15");
    expect(combineDateAndTime("2026-12-27", "18:15")).toBe("2026-12-27T18:15");
  });
});
