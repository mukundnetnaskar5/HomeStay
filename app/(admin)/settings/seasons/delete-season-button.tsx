"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteSeason } from "./actions";

export function DeleteSeasonButton({
  id,
  name,
}: {
  id: string;
  name: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!confirm(`Delete season "${name}"? This also removes its rates.`)) {
          return;
        }
        const fd = new FormData();
        fd.set("id", id);
        startTransition(() => deleteSeason(fd));
      }}
      className="text-destructive"
    >
      {pending ? "Deleting…" : "Delete"}
    </Button>
  );
}
