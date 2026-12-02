"use client";

import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { strings } from "@/ui/strings";

export function PrintButton() {
  return (
    <Button size="sm" variant="outline" className="ml-auto" onClick={() => window.print()}>
      <PrinterIcon />
      {strings.print.button}
    </Button>
  );
}
