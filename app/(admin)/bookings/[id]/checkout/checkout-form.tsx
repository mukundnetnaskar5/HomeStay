"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { finalizeCheckout } from "./actions";
import { checkoutIdle } from "./types";

export function CheckoutForm({
  bookingId,
  subtotal,
  advance,
}: {
  bookingId: string;
  subtotal: number;
  advance: number;
}) {
  const t = useTranslations("checkout");
  const [state, action, pending] = useActionState(
    finalizeCheckout,
    checkoutIdle
  );
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);

  const total = subtotal - discount + tax;
  const balance = total - advance;

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="bookingId" value={bookingId} />

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="discount" className="text-sm font-medium">
            {t("discount")} (₹)
          </label>
          <Input
            id="discount"
            name="discount"
            type="number"
            min={0}
            step="1"
            inputMode="numeric"
            value={discount || ""}
            onChange={(e) => setDiscount(Number(e.target.value) || 0)}
            placeholder="0"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="tax" className="text-sm font-medium">
            {t("tax")} (₹)
          </label>
          <Input
            id="tax"
            name="tax"
            type="number"
            min={0}
            step="1"
            inputMode="numeric"
            value={tax || ""}
            onChange={(e) => setTax(Number(e.target.value) || 0)}
            placeholder="0"
          />
        </div>
      </div>

      <dl className="divide-y rounded-xl border">
        <Row label={t("subtotal")}>₹{subtotal.toFixed(0)}</Row>
        {discount > 0 ? (
          <Row label={t("discount")}>−₹{discount.toFixed(0)}</Row>
        ) : null}
        {tax > 0 ? <Row label={t("tax")}>₹{tax.toFixed(0)}</Row> : null}
        <Row label={t("total")} strong>
          ₹{total.toFixed(0)}
        </Row>
        <Row label={t("advancePaid")}>−₹{advance.toFixed(0)}</Row>
        <Row label={t("balanceDue")} strong>
          ₹{balance.toFixed(0)}
        </Row>
      </dl>

      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}

      {state.warning ? (
        <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3">
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {state.warning}
          </p>
          <Button
            type="submit"
            name="confirm"
            value="true"
            variant="secondary"
            size="sm"
            disabled={pending}
          >
            Finalize anyway
          </Button>
        </div>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "…" : t("finalize")}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {t("finalizeNote")}
      </p>
    </form>
  );
}

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-2.5 text-sm">
      <dt className={strong ? "font-semibold" : "text-muted-foreground"}>
        {label}
      </dt>
      <dd className={strong ? "font-semibold" : "font-medium"}>{children}</dd>
    </div>
  );
}
