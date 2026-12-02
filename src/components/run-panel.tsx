"use client";

import { Loader2Icon, PlayIcon, UploadIcon, XIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { runAnalysisAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { readUploads } from "@/domain/input-files";
import { strings } from "@/ui/strings";

/** Load quote files (optional) and run the analysis. Without files, the sample files are used. */
export function RunPanel() {
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pending, startTransition] = useTransition();
  const s = strings.upload;

  // A new file replaces a loaded one with the same name. The server checks again.
  const add = async (added: File[]) => {
    const next = [...files.filter((f) => !added.some((a) => a.name === f.name)), ...added];
    const checked = readUploads(
      await Promise.all(
        next.map(async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) })),
      ),
    );
    if (checked.ok) setFiles(next);
    else toast.error(checked.error);
  };

  const run = () =>
    startTransition(async () => {
      const formData = new FormData();
      for (const file of files) formData.append("files", file);
      const result = await runAnalysisAction(formData);
      if (result.ok) toast.success(strings.run.done);
      else toast.error(result.error);
    });

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-center gap-4">
        <label
          className={`flex min-w-64 flex-1 cursor-pointer items-center gap-3 rounded-md border border-dashed px-4 py-3 text-sm ${dragging ? "border-primary bg-muted" : ""}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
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
