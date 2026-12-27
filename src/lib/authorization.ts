import "server-only";

import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly status: 401 | 403,
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function requireUser(): Promise<{
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: User;
}> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error && error.name !== "AuthSessionMissingError") {
    throw error;
  }

  if (!user) {
    throw new AuthorizationError("Authentication required.", 401);
  }

  return { supabase, user };
}

export async function requireAdmin(): Promise<{
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  user: User;
}> {
  const session = await requireUser();
  const { data: isAdmin, error } = await session.supabase.rpc("is_admin");

  if (error) {
    throw error;
  }

  if (!isAdmin) {
    throw new AuthorizationError("Administrator access required.", 403);
  }

  return session;
}
