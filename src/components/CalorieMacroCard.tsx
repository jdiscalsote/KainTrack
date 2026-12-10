import type { DailyTargets } from "../types/nutrition";

interface CalorieMacroCardProps {
  consumedCalories: number;
  consumedProtein: number;
  consumedCarbs: number;
  consumedFat: number;
  targets: DailyTargets;
  onEditTargets: () => void;
}

export function CalorieMacroCard({
  consumedCalories,
  consumedProtein,
  consumedCarbs,
  consumedFat,
  targets,
  onEditTargets,
}: CalorieMacroCardProps) {
  const targetCalories = Math.max(1, targets.calories);
  const ratio = Math.min(1, consumedCalories / targetCalories);
  const remaining = targetCalories - consumedCalories;
  const isOver = remaining < 0;

  const size = 152;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  const ringStroke = isOver ? "#E11D48" : "#059669";

  const macros = [
    {
      label: "Protein",
      value: consumedProtein,
      target: targets.protein_g,
      barColor: "bg-blue-600",
      textColor: "text-blue-700",
    },
    {
      label: "Carbs",
      value: consumedCarbs,
      target: targets.carbs_g,
      barColor: "bg-amber-500",
      textColor: "text-amber-700",
    },
    {
      label: "Fat",
      value: consumedFat,
      target: targets.fat_g,
      barColor: "bg-rose-500",
      textColor: "text-rose-700",
    },
  ];

  return (
    <section
      aria-label="Daily nutrition summary"
      className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Daily Energy & Macros
          </h2>
          <p className="text-xs text-slate-500 tabular-nums mt-0.5">
            {Math.round(consumedCalories)} consumed · {targets.calories} kcal target
          </p>
        </div>
        <button
          type="button"
          onClick={onEditTargets}
          className="min-h-[44px] px-3 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          Edit Goals
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Circular Calorie Ring */}
        <div className="relative flex items-center justify-center shrink-0">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            role="img"
            aria-label={`${Math.round(consumedCalories)} of ${targets.calories} calories consumed`}
          >
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={ringStroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
            <span
              className={`text-2xl font-bold font-display tabular-nums tracking-tight ${
                isOver ? "text-rose-600" : "text-slate-900"
              }`}
            >
              {Math.abs(Math.round(remaining))}
            </span>
            <span className="text-xs font-medium text-slate-500 mt-0.5">
              {isOver ? "kcal over" : "kcal left"}
            </span>
          </div>
        </div>

        {/* Horizontal Macro Bars */}
        <div className="w-full flex-1 space-y-4">
          {macros.map((macro) => {
            const pct = Math.min(
              100,
              Math.round((macro.value / Math.max(1, macro.target)) * 100)
            );
            const isMacroOver = macro.value > macro.target;
            return (
              <div key={macro.label} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">
                    {macro.label}
                  </span>
                  <span className="tabular-nums text-slate-600">
                    <strong className={`font-semibold ${isMacroOver ? "text-rose-600" : macro.textColor}`}>
                      {Math.round(macro.value * 10) / 10}g
                    </strong>{" "}
                    <span className="text-slate-400">/ {macro.target}g</span>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ease-out ${
                      isMacroOver ? "bg-rose-500" : macro.barColor
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
