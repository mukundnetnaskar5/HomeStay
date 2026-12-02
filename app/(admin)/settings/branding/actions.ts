"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireOwner } from "@/lib/server/auth";
import { friendlyDbError, type ActionState } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1, "Homestay name is required").max(120),
  contactPhone: z.string().trim().max(30).optional(),
  coverImageUrl: z.string().trim().max(2000).optional(),
});

export async function updateBranding(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  let membership;
  try {
    membership = await requireOwner();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const parsed = schema.safeParse({
    name: formData.get("name"),
    contactPhone: (formData.get("contactPhone") as string) || undefined,
    coverImageUrl: (formData.get("coverImageUrl") as string) || undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const cover = parsed.data.coverImageUrl?.trim();
  if (cover && !/^https?:\/\//i.test(cover)) {
    return { ok: false, error: "Cover image must be a valid http(s) URL." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("tenants")
    .update({
      name: parsed.data.name,
      contact_phone: parsed.data.contactPhone ?? null,
      cover_image_url: cover ? cover : null,
    })
    .eq("id", membership.tenantId);

  if (error) return { ok: false, error: friendlyDbError(error, "profile") };

  revalidatePath("/", "layout");
  revalidatePath("/dashboard");
  revalidatePath("/settings/branding");
  return { ok: true, error: null };
}
