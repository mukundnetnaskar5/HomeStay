"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
  redirectTo: z.string().optional(),
});

export type LoginState = { error: string | null };

/** Only allow internal, admin-looking redirect targets. */
function safeRedirect(target: string | undefined): string {
  if (target && target.startsWith("/") && !target.startsWith("//")) {
    return target;
  }
  return "/dashboard";
}

export async function login(
  _prevState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    redirectTo: formData.get("redirectTo") ?? undefined,
  });

  // Generic error — never reveal which field was wrong.
  if (!parsed.success) {
    return { error: "Invalid email or password." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: "Invalid email or password." };
  }

  // Apply the user's saved language preference for this session.
  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("preferred_locale")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profile?.preferred_locale) {
      const store = await cookies();
      store.set("locale", profile.preferred_locale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
  }

  redirect(safeRedirect(parsed.data.redirectTo));
}
