import { TriangleAlertIcon } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import type { AnalysisResult } from "@/agent/run-analysis";
import { InputFiles } from "@/components/input-files";
import { OffersTable } from "@/components/offers-table";
import { OrderCard } from "@/components/order-card";
import { Proposal } from "@/components/proposal";
import { RunPanel } from "@/components/run-panel";
import { RunSummary } from "@/components/run-summary";
import { db } from "@/db/client";
import { getLatestRun } from "@/db/queries";
import { summarizeRun } from "@/domain/summary";
import { formatDateTime, strings } from "@/ui/strings";

type StoredResult = Omit<AnalysisResult, "inputHash" | "orders" | "inputs"> & {
  inputs?: AnalysisResult["inputs"];
};

function Section(props: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{props.title}</h2>
        <p className="text-sm text-muted-foreground">{props.description}</p>
      </div>
      {props.children}
    </section>
  );
}

async function LatestRun() {
  await connection(); // always read the database at request time
  const latest = await getLatestRun(db);
  if (!latest) {
    return <p className="rounded-lg border border-dashed p-8 text-center">{strings.run.empty}</p>;
  }
  const result = latest.run.result as StoredResult;

  return (
    <div className="space-y-10">
      <p className="text-sm text-muted-foreground">
        {strings.run.lastRun}: {formatDateTime(latest.run.createdAt)} · {strings.run.model}:{" "}
        {latest.run.model}
      </p>

      <RunSummary summary={summarizeRun(result.plans, latest.orders)} />

      {result.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm"
        >
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlertIcon className="size-4" />
            {strings.run.warningsTitle}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {result.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Runs stored before input files were recorded have none to show. */}
      {result.inputs && (
        <Section title={strings.inputs.title} description={strings.inputs.description}>
          <InputFiles inputs={result.inputs} suppliers={result.suppliers} />
        </Section>
      )}

      <Section title={strings.offers.title} description={strings.offers.description}>
        <OffersTable
          request={result.request}
          suppliers={result.suppliers}
          lines={result.lines}
          matches={result.matches}
        />
      </Section>

      <Section title={strings.proposal.title} description={strings.proposal.description}>
        <Proposal plans={result.plans} explanations={result.explanations} />
      </Section>

      <Section
        title={strings.orders.title(latest.orders.length)}
        description={strings.orders.description}
      >
        {latest.orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{strings.orders.none}</p>
        ) : (
          <div className="space-y-6">
            {latest.orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 p-4 sm:p-8">
      <header className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight">{strings.appTitle}</h1>
        <p className="text-sm text-muted-foreground">{strings.appSubtitle}</p>
      </header>
      <RunPanel />
      <Suspense fallback={<p className="text-sm text-muted-foreground">{strings.run.loading}</p>}>
        <LatestRun />
      </Suspense>
      <footer className="border-t pt-4 text-xs text-muted-foreground">
        {strings.footer.builtBy}{" "}
        <a className="underline-offset-4 hover:underline" href={strings.footer.authorUrl}>
          {strings.footer.author}
        </a>
        {" · "}
        <a className="underline-offset-4 hover:underline" href={strings.footer.sourceUrl}>
          {strings.footer.source}
        </a>
      </footer>
    </main>
  );
}
