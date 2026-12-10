import { Pencil, Plus, Trash2, Utensils } from "lucide-react";
import type { FoodEntry, MealType } from "../types/nutrition";

interface MealLogSectionProps {
  entries: FoodEntry[];
  onAddManual: (mealType: MealType) => void;
  onEditEntry: (entry: FoodEntry) => void;
  onDeleteEntry: (entryId: string) => void;
  onLoadSampleDay: () => void;
}

const MEAL_GROUPS: Array<{ key: MealType; label: string }> = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snacks", label: "Snacks" },
];

export function MealLogSection({
  entries,
  onAddManual,
  onEditEntry,
  onDeleteEntry,
  onLoadSampleDay,
}: MealLogSectionProps) {
  const hasAnyEntries = entries.length > 0;

  return (
    <section aria-label="Chronological meal log" className="space-y-4">
      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="text-base font-semibold text-slate-900">
          Today&apos;s Meals
        </h2>
        {!hasAnyEntries && (
          <button
            type="button"
            onClick={onLoadSampleDay}
            className="min-h-[44px] px-3 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 rounded-xl transition-colors"
          >
            Fill sample Pinoy day
          </button>
        )}
      </div>

      <div className="space-y-3">
        {MEAL_GROUPS.map((group) => {
          const groupEntries = entries
            .filter((item) => item.mealType === group.key)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

          const groupCalories = groupEntries.reduce(
            (sum, item) => sum + item.calories,
            0
          );

          return (
            <div
              key={group.key}
              className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden"
            >
              {/* Group Header */}
              <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-100">
                <div className="flex items-baseline gap-2.5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {group.label}
                  </h3>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {Math.round(groupCalories)} kcal
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onAddManual(group.key)}
                  aria-label={`Add item to ${group.label}`}
                  className="min-h-[44px] px-3 flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>

              {/* Group Items */}
              {groupEntries.length === 0 ? (
                <div className="px-4 sm:px-5 py-4 flex items-center gap-3 text-xs text-slate-400">
                  <Utensils className="w-4 h-4 text-slate-300 shrink-0" />
                  <span>No items logged for {group.label.toLowerCase()} yet.</span>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {groupEntries.map((entry) => (
                    <li
                      key={entry.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {entry.name}
                          </p>
                          <span className="text-xs text-slate-400 truncate shrink-0">
                            {entry.portion}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500 tabular-nums">
                          <span className="font-semibold text-slate-700">
                            {entry.calories} kcal
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{entry.protein_g}g P</span>
                          <span aria-hidden="true"> · </span>
                          <span>{entry.carbs_g}g C</span>
                          <span aria-hidden="true"> · </span>
                          <span>{entry.fat_g}g F</span>
                        </p>
                      </div>

                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label={`Edit ${entry.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry.id)}
                          aria-label={`Delete ${entry.name}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
