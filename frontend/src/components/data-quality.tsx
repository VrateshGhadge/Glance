import { useId, useState } from "react";
import type { DataQualityReport, ExcludedRecord } from "../../../shared/types";
import { currency, shortDay } from "../lib/dashboard";

export interface QualityItem {
  key: string;
  category: string;
  title: string;
  detail: string;
  tone: "critical" | "warning" | "faint";
  notes: { service: string; date?: string; text: string }[];
}

function excludedItem(excluded: ExcludedRecord): QualityItem {
  const key = `excluded-${excluded.row}`;
  if (excluded.reason === "invalid_record") {
    return {
      key, tone: "critical", category: "invalid record", title: `Invalid record · row ${excluded.row}`,
      detail: excluded.issues.map(({ path, message }) => path ? `${path}: ${message}` : message).join(" · "),
      notes: [],
    };
  }

  const { record, reason } = excluded;
  const service = record.service.trim().toLowerCase();
  const label = `${service} · ${shortDay(record.date)}`;
  const note = (text: string) => [{ service, date: record.date, text }];
  if (reason === "exact_duplicate") {
    return {
      key, tone: "warning", category: "duplicate", title: `Duplicate row · ${label}`,
      detail: `Row ${excluded.row} duplicates row ${excluded.duplicateOfRow}. Counted once.`,
      notes: note("1 duplicate removed"),
    };
  }
  if (reason === "equivalent_service_date") {
    return {
      key, tone: "warning", category: "duplicate", title: `Equivalent rows · ${label}`,
      detail: `Row ${excluded.row} matches row ${excluded.retainedRow} after name normalization. Counted once.`,
      notes: note("1 equivalent row removed"),
    };
  }
  return {
    key, tone: "warning", category: "conflict", title: `Conflicting rows · ${label}`,
    detail: excluded.retainedRow
      ? `Excluded row ${excluded.row} labeled “${record.service}” and retained row ${excluded.retainedRow} for this service-day.`
      : `Excluded row ${excluded.row} labeled “${record.service}”. No observation could be selected for this service-day.`,
    notes: note("1 conflicting row excluded"),
  };
}

export function qualityItems(report: DataQualityReport): QualityItem[] {
  const items = report.excludedRecords.map(excludedItem);
  const missingLatency = report.warnings.filter((warning) => warning.code === "missing_p95");
  if (missingLatency.length > 0) {
    items.push({
      key: "missing-p95", tone: "warning", category: "missing p95",
      title: `Missing p95 · ${missingLatency.length} ${missingLatency.length === 1 ? "row" : "rows"}`,
      detail: `${missingLatency.map(({ date, service }) => `${service} · ${shortDay(date)}`).join(", ")}. Latency is unavailable. Other metrics still count.`,
      notes: missingLatency.map(({ date, service }) => ({ date, service, text: `p95 missing ${shortDay(date)}` })),
    });
  }

  for (const warning of report.warnings) {
    if (warning.code === "negative_cost") {
      items.push({
        key: `cost-${warning.row}`, tone: "critical", category: "invalid cost",
        title: `Invalid cost · ${warning.service} · ${shortDay(warning.date)}`,
        detail: `Reported ${currency(warning.reportedCostUsd)}. Excluded from recorded cost while requests, errors, and latency still count.`,
        notes: [{ service: warning.service, date: warning.date, text: `cost excluded ${shortDay(warning.date)}` }],
      });
    } else if (warning.code === "normalized_service") {
      items.push({
        key: `name-${warning.row}`, tone: "faint", category: "name variant",
        title: `Name variant · “${warning.originalService}”`,
        detail: `Compared as “${warning.service}” during cleanup. See any conflict for the retained observation.`,
        notes: [],
      });
    }
  }

  for (const { service, date } of report.missingServiceDates) {
    items.push({
      key: `missing-${service}-${date}`, tone: "warning", category: "missing day",
      title: `Missing day · ${service} · ${shortDay(date)}`,
      detail: "No observation was available. Totals include only recorded days.",
      notes: [{ service, date, text: "1 missing day" }],
    });
  }

  const order = { critical: 0, warning: 1, faint: 2 };
  return items.sort((a, b) => order[a.tone] - order[b.tone]);
}

export function DataQuality({ report, items }: { report: DataQualityReport; items: QualityItem[] }) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const categories = [...new Set(items.filter(({ category }) => category !== "name variant").map(({ category }) => category))];
  const categoryOrder = ["duplicate", "conflict", "invalid record", "invalid cost", "missing p95", "missing day"];
  categories.sort((a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b));
  if (!categories.length && items.length) categories.push("name variant");
  return (
    <section aria-label="Data quality" className="panel px-5 py-3.5">
      <button
        type="button" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center gap-3 text-left"
      >
        <span className="section-label shrink-0">Data quality</span>
        <span className="flex-1 font-mono text-xs text-muted">
          {report.sourceRecordCount} rows read · {report.sourceRecordCount - report.excludedRecords.length} used · {items.length} {items.length === 1 ? "issue" : "issues"} found
          {categories.length > 0 && ` (${categories.join(", ")})`}
        </span>
        <span aria-hidden="true" className="font-mono text-faint">{open ? "−" : "+"}</span>
      </button>
      <ul id={detailsId} hidden={!open} className="mt-3.5 divide-y divide-divider border-y border-divider">
        {items.map(({ key, tone, title, detail }) => (
          <li key={key} className="flex gap-3 py-2.5">
            <span aria-hidden="true" className={`mt-1.5 size-[7px] shrink-0 rounded-full ${tone === "critical" ? "bg-critical" : tone === "warning" ? "bg-warning" : "bg-faint"}`} />
            <div>
              <div className="font-medium">{title}</div>
              <p className="mt-0.5 text-xs leading-[1.55] text-muted">{detail}</p>
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="py-2.5 text-muted">No data quality issues found.</li>}
      </ul>
    </section>
  );
}
