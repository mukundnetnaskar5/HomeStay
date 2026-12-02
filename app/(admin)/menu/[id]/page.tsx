import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { MenuItemForm } from "../menu-item-form";
import { updateMenuItem, setMenuItemActive } from "../actions";

export default async function EditMenuItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: item }, { data: seasons }] = await Promise.all([
    supabase
      .from("menu_items")
      .select(
        "id, name, category, is_active, menu_item_names(locale, display_name), menu_item_prices(season_id, price)"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("seasons")
      .select("id, name, is_default")
      .order("is_default", { ascending: false })
      .order("start_date", { ascending: true, nullsFirst: true }),
  ]);

  if (!item) notFound();

  const names: Record<string, string> = {};
  for (const n of item.menu_item_names) names[n.locale] = n.display_name;
  const prices: Record<string, number> = {};
  for (const p of item.menu_item_prices) prices[p.season_id] = p.price;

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
        <h1 className="text-2xl font-semibold tracking-tight">Edit menu item</h1>
      </div>

      <MenuItemForm
        action={updateMenuItem}
        mode="edit"
        seasons={(seasons ?? []).map((s) => ({
          id: s.id,
          name: s.name,
          isDefault: s.is_default,
        }))}
        initial={{
          id: item.id,
          name: item.name,
          category: item.category,
          names,
          prices,
        }}
      />

      <div className="flex items-center justify-between rounded-lg border p-3">
        <span className="text-sm text-muted-foreground">
          {item.is_active ? "This item is active." : "This item is inactive."}
        </span>
        <form action={setMenuItemActive}>
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="active" value={(!item.is_active).toString()} />
          <Button
            type="submit"
            variant={item.is_active ? "ghost" : "secondary"}
            size="sm"
          >
            {item.is_active ? "Deactivate" : "Activate"}
          </Button>
        </form>
      </div>
    </div>
  );
}
