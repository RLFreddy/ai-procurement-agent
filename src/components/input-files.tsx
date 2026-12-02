import type { InputFile } from "@/agent/run-analysis";
import { Badge } from "@/components/ui/badge";
import type { Supplier } from "@/domain/types";
import { strings } from "@/ui/strings";

/** The files that went into the analysis, each with its content one click away. */
export function InputFiles({ inputs, suppliers }: { inputs: InputFile[]; suppliers: Supplier[] }) {
  const s = strings.inputs;
  return (
    <ul className="divide-y rounded-lg border text-sm">
      {inputs.map((file) => (
        <li key={file.name} className="px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <span className="flex items-center gap-2 font-medium">
              {s.kind(file.kind, suppliers.find((x) => x.id === file.supplierId)?.name)}
              <Badge variant={file.uploaded ? "default" : "outline"}>
                {file.uploaded ? s.uploaded : s.sample}
              </Badge>
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {file.name} · {s.lines(file.text.trim().split(/\r?\n/).length)}
            </span>
          </div>
          <details className="mt-1 text-xs text-muted-foreground">
            <summary className="cursor-pointer py-1">{s.show}</summary>
            <pre className="mt-2 overflow-x-auto rounded-md bg-muted p-3 font-mono whitespace-pre-wrap">
              {file.text.trim()}
            </pre>
          </details>
        </li>
      ))}
    </ul>
  );
}
