import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { FoodEntry, MealType, NewFoodEntry, ParsedFoodItem } from "../types/nutrition";

export interface DraftFoodItem extends ParsedFoodItem {
  tempId: string;
  baseCalories: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  multiplier: number;
}

interface ConfirmationSheetProps {
  title: string;
  source: "manual" | "ai_scan" | "ai_text";
  initialMealType: MealType;
  initialItems: ParsedFoodItem[];
  editingEntry?: FoodEntry | null;
  previewImageUrl?: string | null;
  onSaveEntries: (mealType: MealType, items: NewFoodEntry[]) => void;
  onUpdateEntry?: (entry: FoodEntry) => void;
  onClose: () => void;
}

const MEAL_OPTIONS: Array<{ key: MealType; label: string }> = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snacks", label: "Snacks" },
];

const MULTIPLIERS = [0.5, 1, 1.5, 2];

function toDraftItems(items: ParsedFoodItem[]): DraftFoodItem[] {
  return items.map((item, idx) => ({
    ...item,
    tempId: `draft_${Date.now()}_${idx}`,
    baseCalories: item.calories,
    baseProtein: item.protein_g,
    baseCarbs: item.carbs_g,
    baseFat: item.fat_g,
    multiplier: 1,
  }));
}

export function ConfirmationSheet({
  title,
  source,
  initialMealType,
  initialItems,
  editingEntry,
  previewImageUrl,
  onSaveEntries,
  onUpdateEntry,
  onClose,
}: ConfirmationSheetProps) {
  const [mealType, setMealType] = useState<MealType>(
    editingEntry ? editingEntry.mealType : initialMealType
  );
  const [items, setItems] = useState<DraftFoodItem[]>(() =>
    toDraftItems(
      editingEntry
        ? [
            {
              name: editingEntry.name,
              portion: editingEntry.portion,
              calories: editingEntry.calories,
              protein_g: editingEntry.protein_g,
              carbs_g: editingEntry.carbs_g,
              fat_g: editingEntry.fat_g,
            },
          ]
        : initialItems.length > 0
          ? initialItems
          : [
              {
                name: "",
                portion: "1 serving",
                calories: 0,
                protein_g: 0,
                carbs_g: 0,
                fat_g: 0,
              },
            ]
    )
  );

  const handleMultiplier = (tempId: string, mult: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        return {
          ...item,
          multiplier: mult,
          calories: Math.round(item.baseCalories * mult),
          protein_g: Math.round(item.baseProtein * mult * 10) / 10,
          carbs_g: Math.round(item.baseCarbs * mult * 10) / 10,
          fat_g: Math.round(item.baseFat * mult * 10) / 10,
        };
      })
    );
  };

  const updateField = <K extends keyof DraftFoodItem>(
    tempId: string,
    field: K,
    value: DraftFoodItem[K]
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const next = { ...item, [field]: value };
        // Keep base synced when user edits numbers manually
        if (field === "calories") next.baseCalories = Number(value) || 0;
        if (field === "protein_g") next.baseProtein = Number(value) || 0;
        if (field === "carbs_g") next.baseCarbs = Number(value) || 0;
        if (field === "fat_g") next.baseFat = Number(value) || 0;
        return next;
      })
    );
  };

  const addBlankItem = () => {
    setItems((prev) => [
      ...prev,
      ...toDraftItems([
        {
          name: "",
          portion: "1 serving",
          calories: 0,
          protein_g: 0,
          carbs_g: 0,
          fat_g: 0,
        },
      ]),
    ]);
  };

  const removeItem = (tempId: string) => {
    setItems((prev) => prev.filter((item) => item.tempId !== tempId));
  };

  const totals = items.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item.calories) || 0),
      protein: acc.protein + (Number(item.protein_g) || 0),
      carbs: acc.carbs + (Number(item.carbs_g) || 0),
      fat: acc.fat + (Number(item.fat_g) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const validItems = items.filter((item) => item.name.trim().length > 0);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (validItems.length === 0) return;

    if (editingEntry && onUpdateEntry) {
      const first = validItems[0];
      onUpdateEntry({
        ...editingEntry,
        mealType,
        name: first.name.trim(),
        portion: first.portion.trim() || "1 serving",
        calories: Math.max(0, Math.round(Number(first.calories) || 0)),
        protein_g: Math.max(0, Math.round((Number(first.protein_g) || 0) * 10) / 10),
        carbs_g: Math.max(0, Math.round((Number(first.carbs_g) || 0) * 10) / 10),
        fat_g: Math.max(0, Math.round((Number(first.fat_g) || 0) * 10) / 10),
      });
      return;
    }

    onSaveEntries(
      mealType,
      validItems.map((item) => ({
        mealType,
        name: item.name.trim(),
        portion: item.portion.trim() || "1 serving",
        calories: Math.max(0, Math.round(Number(item.calories) || 0)),
        protein_g: Math.max(0, Math.round((Number(item.protein_g) || 0) * 10) / 10),
        carbs_g: Math.max(0, Math.round((Number(item.carbs_g) || 0) * 10) / 10),
        fat_g: Math.max(0, Math.round((Number(item.fat_g) || 0) * 10) / 10),
        source,
      }))
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Drag Handle (mobile) + Header */}
        <div className="pt-2.5 sm:pt-4 px-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold font-display text-slate-900 truncate">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close confirmation card"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Meal Group Selector */}
          <div className="mt-3 grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
            {MEAL_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setMealType(opt.key)}
                className={`min-h-[40px] px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  mealType === opt.key
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Editable Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {previewImageUrl && (
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/70">
              <img
                src={previewImageUrl}
                alt="Scanned meal preview"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover shrink-0"
              />
              <div className="text-xs text-slate-600">
                <p className="font-semibold text-slate-900">
                  Review & tweak portions
                </p>
                <p className="mt-0.5 text-slate-500">
                  Tap a multiplier or edit grams directly before saving.
                </p>
              </div>
            </div>
          )}

          {items.map((item) => (
            <div
              key={item.tempId}
              className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-white"
            >
              <div className="flex items-start gap-2">
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Food Item
                    </label>
                    <input
                      type="text"
                      required
                      value={item.name}
                      onChange={(e) =>
                        updateField(item.tempId, "name", e.target.value)
                      }
                      placeholder="e.g., Chicken Adobo"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Portion
                    </label>
                    <input
                      type="text"
                      value={item.portion}
                      onChange={(e) =>
                        updateField(item.tempId, "portion", e.target.value)
                      }
                      placeholder="e.g., 1 cup (160g)"
                      className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {!editingEntry && items.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeItem(item.tempId)}
                    aria-label="Remove item"
                    className="min-h-[44px] min-w-[44px] mt-5 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Portion Multiplier */}
              {!editingEntry && item.baseCalories > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-400 mr-1">
                    Scale:
                  </span>
                  {MULTIPLIERS.map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => handleMultiplier(item.tempId, mult)}
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold tabular-nums transition-colors ${
                        item.multiplier === mult
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
              )}

              {/* Editable Macro Grid */}
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Calories
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={item.calories}
                    onChange={(e) =>
                      updateField(
                        item.tempId,
                        "calories",
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-blue-700 mb-1">
                    Protein (g)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={item.protein_g}
                    onChange={(e) =>
                      updateField(
                        item.tempId,
                        "protein_g",
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-amber-700 mb-1">
                    Carbs (g)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={item.carbs_g}
                    onChange={(e) =>
                      updateField(
                        item.tempId,
                        "carbs_g",
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-rose-700 mb-1">
                    Fat (g)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={item.fat_g}
                    onChange={(e) =>
                      updateField(
                        item.tempId,
                        "fat_g",
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>
          ))}

          {!editingEntry && (
            <button
              type="button"
              onClick={addBlankItem}
              className="w-full min-h-[44px] flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add another item</span>
            </button>
          )}
        </div>

        {/* Sticky Footer Totals & Save CTA */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-white pb-safe shrink-0 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span className="font-medium">Meal total</span>
            <span>
              <strong className="text-slate-900 font-semibold">
                {Math.round(totals.calories)} kcal
              </strong>
              {" · "}
              {Math.round(totals.protein * 10) / 10}g P{" · "}
              {Math.round(totals.carbs * 10) / 10}g C{" · "}
              {Math.round(totals.fat * 10) / 10}g F
            </span>
          </div>

          <button
            type="submit"
            disabled={validItems.length === 0}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold text-sm flex items-center justify-center active:scale-[0.99] transition-all"
          >
            {editingEntry ? "Update Entry" : `Save to ${MEAL_OPTIONS.find((m) => m.key === mealType)?.label}`}
          </button>
        </div>
      </form>
    </div>
  );
}
