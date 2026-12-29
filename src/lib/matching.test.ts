import { scoreSimilarActivities } from "@/lib/matching";

describe("scoreSimilarActivities", () => {
  const base = {
    id: "target",
    title: "Sunday Hike",
    category: "Trekking & Hiking",
    starts_at: "2026-12-28T06:00:00.000Z",
    timezone: "Asia/Kolkata",
    city: "Bengaluru",
    location_name: "Nandi Hills",
  };

  it("scores same-day, same-category, same-city, close-time matches highest", () => {
    const matches = scoreSimilarActivities(base, [
      base,
      {
        ...base,
        id: "exact-venue",
        title: "Morning Ridge Walk",
        starts_at: "2026-12-28T06:30:00.000Z",
      },
      {
        ...base,
        id: "different-day",
        starts_at: "2026-12-29T06:30:00.000Z",
      },
      {
        ...base,
        id: "different-category",
        category: "Games",
      },
      {
        ...base,
        id: "different-city",
        city: "Mumbai",
        location_name: null,
        starts_at: "2026-12-28T11:00:00.000Z",
      },
    ]);

    expect(matches.map((m) => m.id)).toEqual(["exact-venue", "different-city"]);
    expect(matches[0].label).toBe("Very High Match");
    expect(matches[1].label).toBe("Low Match");
  });
});
