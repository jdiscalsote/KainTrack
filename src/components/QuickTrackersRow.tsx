import { useState } from "react";
import { Droplets, Minus, Plus, Scale } from "lucide-react";

interface QuickTrackersRowProps {
  waterMl: number;
  targetWaterMl: number;
  weightKg: number | null;
  latestKnownWeightKg: number | null;
  onAdjustWater: (deltaMl: number) => void;
  onSaveWeight: (weightKg: number) => void;
}

export function QuickTrackersRow({
  waterMl,
  targetWaterMl,
  weightKg,
  latestKnownWeightKg,
  onAdjustWater,
  onSaveWeight,
}: QuickTrackersRowProps) {
  const [editingWeight, setEditingWeight] = useState(false);
  const [weightInput, setWeightInput] = useState(
    String(weightKg ?? latestKnownWeightKg ?? 65)
  );

  const waterPct = Math.min(
    100,
    Math.round((waterMl / Math.max(1, targetWaterMl)) * 100)
  );

  const handleOpenWeight = () => {
    setWeightInput(String(weightKg ?? latestKnownWeightKg ?? 65));
    setEditingWeight(true);
  };

  const handleWeightSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (!Number.isNaN(parsed) && parsed >= 20 && parsed <= 350) {
      onSaveWeight(parsed);
      setEditingWeight(false);
    }
  };

  return (
    <section
      aria-label="Hydration and weight trackers"
      className="grid grid-cols-1 sm:grid-cols-2 gap-3"
    >
      {/* Water Quick Tracker */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Droplets className="w-3.5 h-3.5 text-sky-600" />
              <span>Water Intake</span>
            </div>
            <div className="mt-1 text-lg font-bold font-display text-slate-900 tabular-nums">
              {waterMl}{" "}
              <span className="text-xs font-normal text-slate-400">
                / {targetWaterMl} ml
              </span>
            </div>
          </div>
          <span className="text-xs font-medium text-sky-700 tabular-nums">
            {waterPct}%
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-sky-500 transition-all duration-300"
            style={{ width: `${waterPct}%` }}
          />
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onAdjustWater(-250)}
            disabled={waterMl <= 0}
            aria-label="Remove 250 ml water"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onAdjustWater(250)}
            className="flex-1 min-h-[44px] px-3 flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>+250 ml</span>
          </button>
        </div>
      </div>

      {/* Weight Quick Tracker */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Scale className="w-3.5 h-3.5 text-emerald-600" />
              <span>Body Weight</span>
            </div>
            <div className="mt-1 text-lg font-bold font-display text-slate-900 tabular-nums">
              {weightKg !== null ? (
                <>
                  {weightKg.toFixed(1)}{" "}
                  <span className="text-xs font-normal text-slate-400">kg</span>
                </>
              ) : latestKnownWeightKg !== null ? (
                <>
                  {latestKnownWeightKg.toFixed(1)}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    kg · prev
                  </span>
                </>
              ) : (
                <span className="text-sm font-medium text-slate-400">
                  Not logged
                </span>
              )}
            </div>
          </div>
          {weightKg !== null && (
            <span className="text-xs font-medium text-emerald-700">
              Logged
            </span>
          )}
        </div>

        {editingWeight ? (
          <form onSubmit={handleWeightSubmit} className="flex items-center gap-2">
            <input
              type="number"
              step="0.1"
              min="20"
              max="350"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              aria-label="Weight in kilograms"
              autoFocus
              className="w-24 min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingWeight(false)}
              className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-100"
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={handleOpenWeight}
            className="w-full min-h-[44px] px-3 flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
          >
            {weightKg !== null ? "Update Today's Weight" : "Log Weight (kg)"}
          </button>
        )}
      </div>
    </section>
  );
}
