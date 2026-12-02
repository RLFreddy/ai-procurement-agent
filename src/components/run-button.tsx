"use client";

import { Loader2Icon, PlayIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { runAnalysisAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { strings } from "@/ui/strings";

export function RunButton() {
  const [pending, startTransition] = useTransition();

  const run = () =>
    startTransition(async () => {
      const result = await runAnalysisAction();
      if (result.ok) toast.success(strings.run.done);
      else toast.error(result.error);
    });

  return (
    <Button onClick={run} disabled={pending} size="lg">
      {pending ? <Loader2Icon className="animate-spin" /> : <PlayIcon />}
      {pending ? strings.run.running : strings.run.button}
    </Button>
  );
}
