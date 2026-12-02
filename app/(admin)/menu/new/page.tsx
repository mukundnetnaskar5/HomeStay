import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { MenuItemForm } from "../menu-item-form";
import { createMenuItem } from "../actions";

export default async function NewMenuItemPage() {
  const supabase = await createClient();
  const { data: seasons } = await supabase
    .from("seasons")
    .select("id, name, is_default")
    .order("is_default", { ascending: false })
    .order("start_date", { ascending: true, nullsFirst: true });

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Link
          href="/menu"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Menu
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">New menu item</h1>
      </div>

      <MenuItemForm
        action={createMenuItem}
        mode="create"
        seasons={(seasons ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          isDefault: s.is_default,
        }))}
      />
    </div>
  );
}
