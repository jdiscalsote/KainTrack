import { useEffect, useMemo, useState } from "react";
import { Droplets, Scale, TrendingUp } from "lucide-react";
import { storageService } from "../../services/storageService";
import type { DailyLog, DailyTargets, WeightEntry } from "../../types/nutrition";
import { formatFriendlyDate, parseDateKey, toDateKey } from "../../utils/dateUtils";

interface ProgressPageProps {
  targets: DailyTargets;
  weightHistory: WeightEntry[];
  onSaveWeight: (weightKg: number) => Promise<void>;
}

function getLast7DateKeys(): string[] {
  const keys: string[] = [];
  const today = new Date();
  for (let offset = -6; offset <= 0; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    keys.push(toDateKey(d));
  }
  return keys;
}

export function ProgressPage({
  targets,
  weightHistory,
  onSaveWeight,
}: ProgressPageProps) {
  const dateKeys = useMemo(() => getLast7DateKeys(), []);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [selectedDayKey, setSelectedDayKey] = useState<string>(
    dateKeys[dateKeys.length - 1]
  );
  const [weightInput, setWeightInput] = useState<string>(() =>
    weightHistory[0] ? String(weightHistory[0].weightKg) : "65"
  );
  const [savingWeight, setSavingWeight] = useState(false);

  useEffect(() => {
    void storageService.getDateRangeLogs(dateKeys).then(setLogs);
    void storageService.refreshCloudData(dateKeys);
    return storageService.subscribeData(() => {
      void storageService.getDateRangeLogs(dateKeys).then(setLogs);
    });
  }, [dateKeys]);

  const dayStats = useMemo(() => {
    return dateKeys.map((key) => {
      const log = logs.find((l) => l.dateKey === key);
      const calories =
        log?.entries.reduce((sum, e) => sum + e.calories, 0) ?? 0;
      const protein =
        log?.entries.reduce((sum, e) => sum + e.protein_g, 0) ?? 0;
      const carbs = log?.entries.reduce((sum, e) => sum + e.carbs_g, 0) ?? 0;
      const fat = log?.entries.reduce((sum, e) => sum + e.fat_g, 0) ?? 0;
      const waterMl = log?.waterMl ?? 0;
      const d = parseDateKey(key);
      return {
        dateKey: key,
        shortLabel: d.toLocaleDateString("en-US", { weekday: "short" }),
        dayNum: d.getDate(),
        calories,
        protein,
        carbs,
        fat,
        waterMl,
      };
    });
  }, [dateKeys, logs]);

  const loggedDays = dayStats.filter((d) => d.calories > 0);
  const avgCalories =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((sum, d) => sum + d.calories, 0) / loggedDays.length
        )
      : 0;
  const avgProtein =
    loggedDays.length > 0
      ? Math.round(
          (loggedDays.reduce((sum, d) => sum + d.protein, 0) /
            loggedDays.length) *
            10
        ) / 10
      : 0;
  const onTargetDays = loggedDays.filter(
    (d) => d.calories <= targets.calories + 100
  ).length;

  const maxChartCalories = Math.max(
    targets.calories * 1.15,
    ...dayStats.map((d) => d.calories),
    1000
  );

  const selectedStats =
    dayStats.find((d) => d.dateKey === selectedDayKey) ??
    dayStats[dayStats.length - 1];

  const handleWeightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (Number.isNaN(parsed) || parsed < 20 || parsed > 350) return;
    setSavingWeight(true);
    try {
      await onSaveWeight(parsed);
    } finally {
      setSavingWeight(false);
    }
  };

  // Weight sparkline points (oldest -> newest)
  const chronologicalWeights = useMemo(
    () => [...weightHistory].slice(0, 10).reverse(),
    [weightHistory]
  );

  const weightSparkline = useMemo(() => {
    if (chronologicalWeights.length < 2) return null;
    const minW = Math.min(...chronologicalWeights.map((w) => w.weightKg)) - 1;
    const maxW = Math.max(...chronologicalWeights.map((w) => w.weightKg)) + 1;
    const range = Math.max(1, maxW - minW);
    const width = 280;
    const height = 72;
    const points = chronologicalWeights.map((w, idx) => {
      const x = (idx / (chronologicalWeights.length - 1)) * (width - 16) + 8;
      const y = height - 8 - ((w.weightKg - minW) / range) * (height - 16);
      return { x, y, entry: w };
    });
    const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
    return { width, height, points, polyline };
  }, [chronologicalWeights]);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="px-1">
        <p className="text-xs font-medium text-slate-500">
          7-Day Overview <span aria-hidden="true">·</span> Trends
        </p>
        <h1 className="text-xl font-bold font-display text-slate-900 mt-0.5">
          Your Progress
        </h1>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Avg Daily Calories</p>
          <p className="text-2xl font-bold font-display text-slate-900 tabular-nums mt-1">
            {avgCalories}
            <span className="text-xs font-normal text-slate-400 ml-1">
              kcal
            </span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Avg Protein</p>
          <p className="text-2xl font-bold font-display text-blue-700 tabular-nums mt-1">
            {avgProtein}
            <span className="text-xs font-normal text-slate-400 ml-1">g</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Days On Target</p>
          <p className="text-2xl font-bold font-display text-emerald-700 tabular-nums mt-1">
            {onTargetDays}
            <span className="text-xs font-normal text-slate-400 ml-1">
              / {loggedDays.length || 7}
            </span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <p className="text-xs text-slate-500">Latest Weight</p>
          <p className="text-2xl font-bold font-display text-slate-900 tabular-nums mt-1">
            {weightHistory[0] ? weightHistory[0].weightKg.toFixed(1) : "—"}
            {weightHistory[0] && (
              <span className="text-xs font-normal text-slate-400 ml-1">
                kg
              </span>
            )}
          </p>
        </div>
      </div>

      {/* 7-Day Calorie Bar Chart */}
      <section
        aria-label="7-day calorie intake chart"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold font-display text-slate-900">
              7-Day Calorie Intake
            </h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            Goal: {targets.calories} kcal
          </span>
        </div>

        {/* Bars */}
        <div className="relative pt-6 pb-1">
          {/* Goal dashed reference line */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-emerald-400/80 pointer-events-none"
            style={{
              bottom: `${Math.min(
                92,
                Math.round((targets.calories / maxChartCalories) * 100)
              )}%`,
            }}
          />

          <div className="grid grid-cols-7 gap-2 items-end h-44">
            {dayStats.map((day) => {
              const heightPct =
                day.calories > 0
                  ? Math.max(
                      8,
                      Math.round((day.calories / maxChartCalories) * 100)
                    )
                  : 4;
              const isSelected = day.dateKey === selectedDayKey;
              const isOver = day.calories > targets.calories + 100;
              return (
                <button
                  key={day.dateKey}
                  type="button"
                  onClick={() => setSelectedDayKey(day.dateKey)}
                  className="h-full flex flex-col items-center justify-end gap-1.5 group focus:outline-none"
                >
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-xl transition-all ${
                        day.calories === 0
                          ? "bg-slate-100"
                          : isOver
                            ? "bg-rose-500"
                            : "bg-emerald-600"
                      } ${isSelected ? "ring-2 ring-slate-900 ring-offset-2" : "opacity-85 group-hover:opacity-100"}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <div className="text-center">
                    <span
                      className={`block text-[11px] font-semibold ${
                        isSelected ? "text-slate-900" : "text-slate-500"
                      }`}
                    >
                      {day.shortLabel}
                    </span>
                    <span className="block text-[10px] text-slate-400 tabular-nums">
                      {day.dayNum}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Details */}
        {selectedStats && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 tabular-nums">
            <span className="font-semibold text-slate-900">
              {formatFriendlyDate(selectedStats.dateKey)}
            </span>
            <span>
              <strong className="text-slate-900">
                {selectedStats.calories} kcal
              </strong>
              {" · "}
              {Math.round(selectedStats.protein * 10) / 10}g P{" · "}
              {Math.round(selectedStats.carbs * 10) / 10}g C{" · "}
              {Math.round(selectedStats.fat * 10) / 10}g F{" · "}
              {selectedStats.waterMl} ml water
            </span>
          </div>
        )}
      </section>

      {/* Weight Trend & Hydration */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Weight Trend */}
        <section
          aria-label="Weight progress"
          className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-600" />
            <h2 className="text-base font-bold font-display text-slate-900">
              Weight Trend
            </h2>
          </div>

          {weightSparkline ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-3">
              <svg
                viewBox={`0 0 ${weightSparkline.width} ${weightSparkline.height}`}
                className="w-full h-20"
                role="img"
                aria-label="Weight trend chart"
              >
                <polyline
                  fill="none"
                  stroke="#059669"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={weightSparkline.polyline}
                />
                {weightSparkline.points.map((pt) => (
                  <circle
                    key={pt.entry.dateKey}
                    cx={pt.x}
                    cy={pt.y}
                    r="3.5"
                    fill="#FFFFFF"
                    stroke="#059669"
                    strokeWidth="2"
                  />
                ))}
              </svg>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Log at least 2 days of weight to display your trend line.
            </p>
          )}

          <form onSubmit={handleWeightSubmit} className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min={20}
              max={350}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              aria-label="Today's weight in kg"
              className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
            />
            <button
              type="submit"
              disabled={savingWeight}
              className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              {savingWeight ? "Saving..." : "Log Weight"}
            </button>
          </form>
        </section>

        {/* Hydration Consistency */}
        <section
          aria-label="7-day hydration consistency"
          className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-600" />
              <h2 className="text-base font-bold font-display text-slate-900">
                Hydration Consistency
              </h2>
            </div>
            <span className="text-xs text-slate-500 tabular-nums">
              Goal: {targets.water_ml} ml
            </span>
          </div>

          <ul className="space-y-2.5">
            {dayStats.map((day) => {
              const pct = Math.min(
                100,
                Math.round((day.waterMl / Math.max(1, targets.water_ml)) * 100)
              );
              return (
                <li
                  key={day.dateKey}
                  className="grid grid-cols-12 items-center gap-2 text-xs"
                >
                  <span className="col-span-3 text-slate-600 font-medium">
                    {day.shortLabel} {day.dayNum}
                  </span>
                  <div className="col-span-6 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-sky-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-3 text-right font-mono text-slate-600 tabular-nums">
                    {day.waterMl} ml
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
