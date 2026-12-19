import * as Popover from "@radix-ui/react-popover";
import { format, parseISO } from "date-fns";
import { CalendarDays } from "lucide-react";
import { useState } from "react";
import { DayPicker } from "react-day-picker";
import type { DateRange } from "../../../shared/types";
import { Button } from "./ui/button";

interface DateRangePickerProps {
  bounds?: DateRange | null;
  from: string;
  to: string;
  onChange: (range: DateRange) => void;
}

export function DateRangePicker({ bounds, from, to, onChange }: DateRangePickerProps) {
  return (
    <div className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto">
      <DateTrigger endpoint="start" bounds={bounds} from={from} to={to} onChange={onChange} />
      <span aria-hidden="true" className="text-faint">→</span>
      <DateTrigger endpoint="end" bounds={bounds} from={from} to={to} onChange={onChange} />
    </div>
  );
}

// Adapted from ReUI's c-calendar-2 range example.
function DateTrigger({ endpoint, bounds, from, to, onChange }: DateRangePickerProps & {
  endpoint: "start" | "end";
}) {
  const [open, setOpen] = useState(false);
  const [draftStart, setDraftStart] = useState<string | null>(null);
  const isStart = endpoint === "start";
  const label = isStart ? "From date" : "To date";
  const value = isStart ? from : to;
  const displayValue = value ? format(parseISO(value), "dd/MM/yyyy") : "—";

  function changeOpen(nextOpen: boolean) {
    setOpen(nextOpen);
    if (!nextOpen) setDraftStart(null);
  }

  function selectDay(day: Date) {
    const date = format(day, "yyyy-MM-dd");
    if (isStart) {
      if (!draftStart) {
        setDraftStart(date);
        return;
      }
      const [startDate, endDate] = [draftStart, date].sort();
      onChange({ startDate, endDate });
    } else {
      onChange({ startDate: from, endDate: date });
    }
    changeOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <Button disabled={!bounds} aria-label={`${label}: ${displayValue}`} className="w-[119px] justify-between font-mono text-xs">
          {displayValue} <CalendarDays aria-hidden="true" className="size-3.5" />
        </Button>
      </Popover.Trigger>
      {bounds && (
        <Popover.Content align="start" sideOffset={6} collisionPadding={12} aria-label={`Choose ${label.toLowerCase()}`}
          className={`panel z-50 p-2.5 shadow-lg ${isStart ? "motion-safe:animate-[calendar-in_120ms_ease-out]" : ""}`}>
          <p aria-live="polite" className="mb-1.5 text-center text-xs text-muted">
            {isStart && !draftStart ? "Select a start date" : "Select an end date"}
          </p>
          <DayPicker
            mode="range"
            required
            autoFocus
            defaultMonth={parseISO(value)}
            startMonth={parseISO(bounds.startDate)}
            endMonth={parseISO(bounds.endDate)}
            disabled={{ before: parseISO(isStart ? bounds.startDate : from), after: parseISO(bounds.endDate) }}
            selected={{ from: parseISO(draftStart ?? from), to: parseISO(draftStart ?? to) }}
            onSelect={(_, day) => selectDay(day)}
            classNames={{
              months: "relative",
              nav: "absolute inset-x-0 top-0 flex items-center justify-between",
              button_previous: "grid size-8 cursor-pointer place-items-center rounded-md hover:bg-hover aria-disabled:invisible [&_svg]:size-4 [&_svg]:fill-current",
              button_next: "grid size-8 cursor-pointer place-items-center rounded-md hover:bg-hover aria-disabled:invisible [&_svg]:size-4 [&_svg]:fill-current",
              month_caption: "flex h-8 items-center justify-center px-8 font-medium",
              month_grid: "mt-1.5 border-collapse text-center font-mono text-xs",
              weekday: "h-8 w-8 font-normal text-faint",
              day_button: "relative size-8 cursor-pointer rounded-md hover:bg-hover disabled:cursor-default disabled:text-faint disabled:opacity-50 disabled:hover:bg-transparent",
              range_start: "rounded-l-md bg-hover [&>button]:bg-ink [&>button]:text-canvas",
              range_middle: "bg-hover",
              range_end: "rounded-r-md bg-hover [&>button]:bg-ink [&>button]:text-canvas",
              hidden: "invisible",
            }}
          />
        </Popover.Content>
      )}
    </Popover.Root>
  );
}
