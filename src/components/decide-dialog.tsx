"use client";

import { type FormEvent, useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { decideOrderAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { strings } from "@/ui/strings";

export function DecideDialog({
  orderId,
  supplierId,
  decision,
}: {
  orderId: string;
  supplierId: string;
  decision: "approved" | "rejected";
}) {
  const s = strings.decide;
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const approving = decision === "approved";
  const nameId = useId();
  const noteId = useId();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await decideOrderAction({
        orderId,
        decision,
        decidedBy: String(form.get("decidedBy") ?? ""),
        note: String(form.get("note") ?? ""),
      });
      if (result.ok) {
        toast.success(approving ? s.approved : s.rejected);
        setOpen(false);
      } else {
        toast.error(result.error);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant={approving ? "default" : "outline"} />}>
        {approving ? strings.orders.approve : strings.orders.reject}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>
              {approving ? s.approveTitle(supplierId) : s.rejectTitle(supplierId)}
            </DialogTitle>
            <DialogDescription>{s.help}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1 text-sm">
            <label htmlFor={nameId}>{s.name}</label>
            <Input
              id={nameId}
              name="decidedBy"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
            />
          </div>
          <div className="grid gap-1 text-sm">
            <label htmlFor={noteId}>{s.note}</label>
            <Input id={noteId} name="note" maxLength={500} />
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="ghost" />}>{s.cancel}</DialogClose>
            <Button
              type="submit"
              disabled={pending}
              variant={approving ? "default" : "destructive"}
            >
              {approving ? s.confirmApprove : s.confirmReject}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
