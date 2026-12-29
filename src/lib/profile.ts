export function getMemberDisplayName(
  profile?: { display_name?: string | null; username?: string | null } | null,
  fallback = "Member",
): string {
  const displayName = profile?.display_name?.trim();
  if (displayName) return displayName;
  const username = profile?.username?.trim();
  if (username) return username;
  return fallback;
}
