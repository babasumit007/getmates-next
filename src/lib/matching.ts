export type SimilarActivityCandidate = {
  id: string;
  title: string;
  category: string;
  starts_at: string;
  timezone: string;
  city: string | null;
  location_name: string | null;
};

export type SimilarActivityMatch = SimilarActivityCandidate & {
  score: number;
  label: "Very High Match" | "High Match" | "Medium Match" | "Low Match";
};

function normalize(value: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

export function scoreSimilarActivities(
  target: SimilarActivityCandidate,
  candidates: SimilarActivityCandidate[],
  limit = 4,
): SimilarActivityMatch[] {
  const targetTime = new Date(target.starts_at).getTime();
  const targetDay = target.starts_at.slice(0, 10);
  const targetCity = normalize(target.city);
  const targetLocation = normalize(target.location_name);

  return candidates
    .filter((candidate) => candidate.id !== target.id)
    .filter((candidate) => candidate.category === target.category)
    .filter((candidate) => candidate.starts_at.slice(0, 10) === targetDay)
    .map((candidate) => {
      let score = 20;
      const candidateCity = normalize(candidate.city);
      const candidateLocation = normalize(candidate.location_name);

      if (targetCity && candidateCity && targetCity === candidateCity) score += 35;
      if (targetLocation && candidateLocation && targetLocation === candidateLocation) score += 25;

      const diffHours = Math.abs(new Date(candidate.starts_at).getTime() - targetTime) / (1000 * 60 * 60);
      if (diffHours <= 1) score += 20;
      else if (diffHours <= 3) score += 12;
      else if (diffHours <= 6) score += 6;

      const label: SimilarActivityMatch["label"] =
        score >= 85
          ? "Very High Match"
          : score >= 65
            ? "High Match"
            : score >= 40
              ? "Medium Match"
              : "Low Match";

      return { ...candidate, score, label };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
