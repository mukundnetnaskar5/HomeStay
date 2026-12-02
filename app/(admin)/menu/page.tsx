import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { MENU_CATEGORIES } from "@/lib/locales";

const CATEGORY_LABEL = Object.fromEntries(
  MENU_CATEGORIES.map((c) => [c.value, c.label])
);

export default function MenuPage() {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Menu</h1>
        <p className="text-sm text-muted-foreground">
          Food and drink items with seasonal prices.
        </p>
      </div>

      <Button render={<Link href="/menu/new" />} className="w-full">
        <Plus className="size-4" aria-hidden />
        Add menu item
      </Button>

      <Suspense fallback={<Skeleton />}>
        <MenuList />
      </Suspense>
    </div>
  );
}

async function MenuList() {
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("menu_items")
    .select("id, name, category, is_active")
    .order("category")
    .order("name");

  if (!items || items.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
        No menu items yet. Add your first one above.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id}>
          <Link
            href={`/menu/${item.id}`}
            className="flex items-center gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {item.name}
                {!item.is_active ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (inactive)
                  </span>
                ) : null}
              </span>
              <span className="block text-sm text-muted-foreground">
                {CATEGORY_LABEL[item.category] ?? item.category}
              </span>
            </span>
            <ChevronRight
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Skeleton() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
