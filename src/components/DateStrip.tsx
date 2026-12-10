import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  formatFriendlyDate,
  getSurroundingDates,
  parseDateKey,
  toDateKey,
} from "../utils/dateUtils";

interface DateStripProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  calorieTotals: Record<string, number>;
}

export function DateStrip({
  selectedDate,
  onSelectDate,
  calorieTotals,
}: DateStripProps) {
  const days = getSurroundingDates(selectedDate);

  const shiftDay = (delta: number) => {
    const d = parseDateKey(selectedDate);
    d.setDate(d.getDate() + delta);
    onSelectDate(toDateKey(d));
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 px-3 py-3">
      <div className="flex items-center justify-between gap-2 mb-2 px-1">
        <button
          type="button"
          onClick={() => shiftDay(-1)}
          aria-label="Previous day"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="text-center">
          <span className="text-sm font-semibold text-slate-900">
            {formatFriendlyDate(selectedDate)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => shiftDay(1)}
          aria-label="Next day"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const isSelected = day.dateKey === selectedDate;
          const hasLogs = (calorieTotals[day.dateKey] ?? 0) > 0;
          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDate(day.dateKey)}
              className={`min-h-[54px] py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isSelected
                  ? "bg-slate-900 text-white"
                  : day.isToday
                    ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span
                className={`text-[10px] font-medium ${
                  isSelected ? "text-slate-300" : "text-slate-400"
                }`}
              >
                {day.weekdayShort}
              </span>
              <span className="text-xs font-bold tabular-nums">
                {day.dayNumber}
              </span>
              <span
                className={`w-1 h-1 rounded-full ${
                  hasLogs
                    ? isSelected
                      ? "bg-emerald-400"
                      : "bg-emerald-600"
                    : "bg-transparent"
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
