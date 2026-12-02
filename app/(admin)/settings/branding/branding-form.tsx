"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { idleState } from "@/lib/forms";
import { updateBranding } from "./actions";

export function BrandingForm({
  initial,
}: {
  initial: { name: string; contactPhone: string; coverImageUrl: string };
}) {
  const [state, action, pending] = useActionState(updateBranding, idleState);
  const [cover, setCover] = useState(initial.coverImageUrl);

  return (
    <form action={action} className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="name" className="text-sm font-medium">
          Homestay name
        </label>
        <Input
          id="name"
          name="name"
          required
          maxLength={120}
          defaultValue={initial.name}
          placeholder="e.g. Gratitude Stays"
        />
        <p className="text-xs text-muted-foreground">
          Shown in the app header and on the dashboard.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="contactPhone" className="text-sm font-medium">
          Contact / WhatsApp number
        </label>
        <Input
          id="contactPhone"
          name="contactPhone"
          type="tel"
          maxLength={30}
          defaultValue={initial.contactPhone}
          placeholder="e.g. 9876543210"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="coverImageUrl" className="text-sm font-medium">
          Header photo URL
        </label>
        <Input
          id="coverImageUrl"
          name="coverImageUrl"
          type="url"
          inputMode="url"
          maxLength={2000}
          value={cover}
          onChange={(e) => setCover(e.target.value)}
          placeholder="https://…/your-homestay.jpg"
        />
        <p className="text-xs text-muted-foreground">
          Paste a link to a photo of your property. Uploading from your phone
          is coming soon.
        </p>
      </div>

      {cover && /^https?:\/\//i.test(cover) ? (
        <div
          className="h-28 w-full rounded-xl border bg-cover bg-center"
          style={{ backgroundImage: `url(${cover})` }}
          aria-label="Cover preview"
        />
      ) : null}

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {state.ok ? (
        <p className="text-sm text-green-600 dark:text-green-400">Saved.</p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
