import { useState } from "react";
import { X } from "lucide-react";
import type { DailyTargets, WeightEntry } from "../types/nutrition";
import { formatFriendlyDate } from "../utils/dateUtils";

interface GoalsModalProps {
  targets: DailyTargets;
  weightHistory: WeightEntry[];
  onSaveTargets: (targets: DailyTargets) => void;
  onClose: () => void;
}

const GOAL_PRESETS: Array<{ label: string; targets: DailyTargets }> = [
  {
    label: "Calorie Deficit",
    targets: {
      calories: 1700,
      protein_g: 140,
      carbs_g: 165,
      fat_g: 52,
      water_ml: 2500,
    },
  },
  {
    label: "Maintenance",
    targets: {
      calories: 2100,
      protein_g: 140,
      carbs_g: 235,
      fat_g: 68,
      water_ml: 2500,
    },
  },
  {
    label: "High Protein",
    targets: {
      calories: 2300,
      protein_g: 180,
      carbs_g: 240,
      fat_g: 68,
      water_ml: 3000,
    },
  },
];

export function GoalsModal({
  targets,
  weightHistory,
  onSaveTargets,
  onClose,
}: GoalsModalProps) {
  const [form, setForm] = useState<DailyTargets>(targets);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveTargets(form);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Daily nutrition goals"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        <div className="pt-2.5 sm:pt-4 px-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold font-display text-slate-900">
              Daily Goals & Progress
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close goals modal"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-500">Quick Presets</p>
            <div className="grid grid-cols-3 gap-2">
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setForm(preset.targets)}
                  className="min-h-[44px] px-2.5 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 text-xs font-semibold text-slate-700 transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Numeric Targets */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Calories (kcal)
              </label>
              <input
                type="number"
                min="800"
                max="6000"
                value={form.calories}
                onChange={(e) =>
                  setForm((f) => ({ ...f, calories: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Water Goal (ml)
              </label>
              <input
                type="number"
                min="500"
                max="8000"
                step="250"
                value={form.water_ml}
                onChange={(e) =>
                  setForm((f) => ({ ...f, water_ml: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-blue-700 mb-1">
                Protein (g)
              </label>
              <input
                type="number"
                min="20"
                max="400"
                value={form.protein_g}
                onChange={(e) =>
                  setForm((f) => ({ ...f, protein_g: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-700 mb-1">
                Carbs (g)
              </label>
              <input
                type="number"
                min="20"
                max="700"
                value={form.carbs_g}
                onChange={(e) =>
                  setForm((f) => ({ ...f, carbs_g: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-rose-700 mb-1">
                Fat (g)
              </label>
              <input
                type="number"
                min="15"
                max="300"
                value={form.fat_g}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fat_g: Number(e.target.value) }))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Weight History */}
          {weightHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-800">
                Recent Weight Logs
              </p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
                {weightHistory.slice(0, 5).map((entry) => (
                  <li
                    key={entry.dateKey}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-slate-600">
                      {formatFriendlyDate(entry.dateKey)}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {entry.weightKg.toFixed(1)} kg
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 border-t border-slate-100 bg-white pb-safe shrink-0">
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
          >
            Save Targets
          </button>
        </div>
      </form>
    </div>
  );
}
