"use client";

import { Printer, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BillActions({
  phone,
  message,
}: {
  phone: string | null;
  message: string;
}) {
  const waHref = `https://wa.me/${(phone ?? "").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;

  return (
    <div className="flex gap-2 print:hidden">
      <Button
        type="button"
        variant="outline"
        className="flex-1"
        onClick={() => window.print()}
      >
        <Printer className="size-4" aria-hidden />
        Print
      </Button>
      <Button
        type="button"
        className="flex-1"
        onClick={() => window.open(waHref, "_blank", "noopener,noreferrer")}
      >
        <MessageCircle className="size-4" aria-hidden />
        WhatsApp
      </Button>
    </div>
  );
}
