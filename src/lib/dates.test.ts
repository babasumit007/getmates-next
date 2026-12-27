import { formatActivityDate } from "@/lib/dates";

describe("formatActivityDate", () => {
  it("formats an activity start in the activity's saved time zone", () => {
    const formatted = formatActivityDate("2026-12-20T12:30:00.000Z", "Asia/Calcutta");

    expect(formatted).toContain("6:00 PM");
    expect(formatted).not.toContain("12:30 PM");
  });
});
