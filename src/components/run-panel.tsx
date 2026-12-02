"use client";

import { Loader2Icon, PlayIcon, UploadIcon, XIcon } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { runAnalysisAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { readUploads } from "@/domain/input-files";
import { strings } from "@/ui/strings";

/** Load quote files (optional) and run the analysis. Without files, the sample files are used. */
export function RunPanel() {
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [pending, startTransition] = useTransition();
  const s = strings.upload;

  // The analysis takes several seconds: count them so the wait is not a bare spinner.
  useEffect(() => {
    if (!pending) return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  // A new file replaces a loaded one with the same name. The server checks again.
  const add = async (added: File[]) => {
    if (pending) return;
    const next = [...files.filter((f) => !added.some((a) => a.name === f.name)), ...added];
    const checked = readUploads(
      await Promise.all(
        next.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })),
      ),
    );
    if (checked.ok) setFiles(next);
    setError(checked.ok ? null : checked.error);
  };

  const run = () => {
    setError(null);
    setSeconds(0);
    startTransition(async () => {
      const formData = new FormData();
      for (const file of files) formData.append("files", file);
      const result = await runAnalysisAction(formData);
      if (result.ok) toast.success(strings.run.done);
      else setError(result.error);
    });
  };

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-4">
        <label
          className={`flex min-w-64 flex-1 items-center gap-3 rounded-md border border-dashed px-4 py-3 text-sm has-focus-visible:border-ring has-focus-visible:ring-3 has-focus-visible:ring-ring/50 ${pending ? "opacity-50" : "cursor-pointer"} ${dragging ? "border-primary bg-muted" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(!pending);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            void add([...event.dataTransfer.files]);
          }}
        >
          <UploadIcon className="size-4 shrink-0 text-muted-foreground" />
          <span>
            {s.drop} <span className="font-medium underline underline-offset-4">{s.choose}</span>
          </span>
          <input
            type="file"
            multiple
            accept=".csv,.txt"
            className="sr-only"
            disabled={pending}
            onChange={(event) => {
              void add([...(event.target.files ?? [])]);
              event.target.value = "";
            }}
          />
        </label>
        <Button onClick={run} disabled={pending} size="lg">
          {pending ? <Loader2Icon className="animate-spin" /> : <PlayIcon />}
          {pending ? strings.run.running : strings.run.button}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {pending && (
        <p className="text-sm text-muted-foreground">
          <span role="status">{strings.run.progress}</span>{" "}
          <span aria-hidden="true" className="tabular-nums">
            · {strings.run.elapsed(seconds)}
          </span>
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-xs text-muted-foreground">{s.hint}</p>
      ) : (
        <div className="text-sm">
          <p className="text-xs font-medium text-muted-foreground">{s.ready}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {files.map((file) => (
              <li
                key={file.name}
                className="flex items-center gap-2 rounded-md bg-muted py-1 pr-1 pl-3 font-mono text-xs"
              >
                {file.name} · {s.size(file.size)}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={s.remove(file.name)}
                  disabled={pending}
                  onClick={() => setFiles(files.filter((f) => f !== file))}
                >
                  <XIcon />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
