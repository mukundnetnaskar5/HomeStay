"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/tenant";

const SUPPORTED = ["en", "hi", "mr"];

/** Set the active UI locale (cookie) and persist it to the user's profile. */
export async function setLocale(locale: string) {
  const loc = SUPPORTED.includes(locale) ? locale : "en";

  const store = await cookies();
  store.set("locale", loc, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  const user = await getCurrentUser();
  if (user) {
    const supabase = await createClient();
    await supabase
      .from("profiles")
      .update({ preferred_locale: loc })
      .eq("id", user.id);
  }

  revalidatePath("/", "layout");
}
