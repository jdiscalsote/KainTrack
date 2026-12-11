import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  UtensilsCrossed,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { KAIN_KITCHEN_RECIPES } from "../../data/pinoyRecipes";
import {
  storageService,
  type SyncState,
} from "../../services/storageService";
import type {
  DailyLog,
  DailyTargets,
  MealType,
  ParsedFoodItem,
  Recipe,
} from "../../types/nutrition";
import { RecipeBuilderModal } from "./RecipeBuilderModal";
import { RecipeCard } from "./RecipeCard";
import { RecipeDetailsPage } from "./RecipeDetailsPage";

interface DietPageProps {
  targets: DailyTargets;
  dailyLog: DailyLog;
  syncState: SyncState;
  onSyncNow: () => void;
  onAddMealItem: (mealType: MealType) => void;
  onLogRecipe: (item: ParsedFoodItem, mealType: MealType) => void;
}

interface DietPreset {
  id: string;
  name: string;
  subtitle: string;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

const DIET_PRESETS: DietPreset[] = [
  {
    id: "balanced_pinoy",
    name: "Balanced Pinoy",
    subtitle: "30% P · 45% C · 25% F — fits rice & ulam daily",
    proteinPct: 30,
    carbsPct: 45,
    fatPct: 25,
  },
  {
    id: "high_protein",
    name: "High Protein",
    subtitle: "35% P · 38% C · 27% F — lean muscle & satiety",
    proteinPct: 35,
    carbsPct: 38,
    fatPct: 27,
  },
  {
    id: "low_carb",
    name: "Lower Carb",
    subtitle: "35% P · 20% C · 45% F — lighter rice portions",
    proteinPct: 35,
    carbsPct: 20,
    fatPct: 45,
  },
  {
    id: "lean_bulk",
    name: "Energy & Training",
    subtitle: "28% P · 48% C · 24% F — extra fuel for workouts",
    proteinPct: 28,
    carbsPct: 48,
    fatPct: 24,
  },
];

const MEAL_SPLITS: Array<{
  mealType: MealType;
  label: string;
  share: number;
}> = [
  { mealType: "breakfast", label: "Breakfast", share: 0.25 },
  { mealType: "lunch", label: "Lunch", share: 0.35 },
  { mealType: "dinner", label: "Dinner", share: 0.3 },
  { mealType: "snacks", label: "Snacks", share: 0.1 },
];

type DietTab = "kain_kitchen" | "my_recipes";

export function DietPage({
  targets,
  dailyLog,
  syncState,
  onSyncNow,
  onAddMealItem,
  onLogRecipe,
}: DietPageProps) {
  const { updateProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<DietTab>("kain_kitchen");
  const [kainRecipes, setKainRecipes] = useState<Recipe[]>(KAIN_KITCHEN_RECIPES);
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showMacroGoals, setShowMacroGoals] = useState(false);

  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [appliedName, setAppliedName] = useState<string | null>(null);
  const [presetError, setPresetError] = useState<string | null>(null);

  const loadRecipes = useCallback(async () => {
    const [customList, kainList] = await Promise.all([
      storageService.getCustomRecipes(),
      storageService.getKainRecipes(),
    ]);
    setCustomRecipes(customList);
    setKainRecipes(kainList);
  }, []);

  useEffect(() => {
    void loadRecipes();
    return storageService.subscribeData(() => {
      void loadRecipes();
    });
  }, [loadRecipes]);

  // Auto-sync Diet recipes on mount, tab focus, reconnect, and every 45s while visible
  useEffect(() => {
    void storageService.syncRecipes();

    const triggerIfVisible = () => {
      if (document.visibilityState === "visible") {
        void storageService.syncRecipes();
      }
    };

    window.addEventListener("online", triggerIfVisible);
    document.addEventListener("visibilitychange", triggerIfVisible);
    const intervalId = window.setInterval(triggerIfVisible, 45000);

    return () => {
      window.removeEventListener("online", triggerIfVisible);
      document.removeEventListener("visibilitychange", triggerIfVisible);
      window.clearInterval(intervalId);
    };
  }, []);

  const displayedRecipes = useMemo(() => {
    const pool = activeTab === "my_recipes" ? customRecipes : kainRecipes;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [activeTab, customRecipes, kainRecipes, searchQuery]);

  const totalMacroKcal = Math.max(
    1,
    targets.protein_g * 4 + targets.carbs_g * 4 + targets.fat_g * 9
  );
  const proteinPct = Math.round(((targets.protein_g * 4) / totalMacroKcal) * 100);
  const carbsPct = Math.round(((targets.carbs_g * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const handleApplyPreset = async (preset: DietPreset) => {
    setPresetError(null);
    setAppliedName(null);
    setApplyingId(preset.id);

    const cal = Math.max(1000, targets.calories);
    const nextProtein = Math.round((cal * (preset.proteinPct / 100)) / 4);
    const nextCarbs = Math.round((cal * (preset.carbsPct / 100)) / 4);
    const nextFat = Math.round((cal * (preset.fatPct / 100)) / 9);

    try {
      await updateProfile({
        protein_goal_g: nextProtein,
        carbs_goal_g: nextCarbs,
        fat_goal_g: nextFat,
      });
      setAppliedName(preset.name);
    } catch (err) {
      setPresetError(
        err instanceof Error ? err.message : "Could not update diet preset."
      );
    } finally {
      setApplyingId(null);
    }
  };

  const handleSaveCustomRecipe = async (recipe: Recipe) => {
    const saved = await storageService.saveCustomRecipe(recipe);
    await loadRecipes();
    setBuilderOpen(false);
    setEditingRecipe(null);
    setActiveTab("my_recipes");
    if (selectedRecipe?.id === saved.id) {
      setSelectedRecipe(saved);
    }
  };

  const handleDeleteCustomRecipe = async (recipeId: string) => {
    await storageService.deleteCustomRecipe(recipeId);
    await loadRecipes();
    setSelectedRecipe(null);
  };

  if (selectedRecipe) {
    return (
      <>
        <RecipeDetailsPage
          recipe={selectedRecipe}
          onBack={() => setSelectedRecipe(null)}
          onLogRecipe={onLogRecipe}
          onEditRecipe={(recipe) => {
            setEditingRecipe(recipe);
            setBuilderOpen(true);
          }}
          onDeleteRecipe={(id) => void handleDeleteCustomRecipe(id)}
        />

        {builderOpen && (
          <RecipeBuilderModal
            initialRecipe={editingRecipe}
            onSave={handleSaveCustomRecipe}
            onClose={() => {
              setBuilderOpen(false);
              setEditingRecipe(null);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header (Left Top: Diet + Subtitle + Auto-Sync Status) */}
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Diet</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Meals with macros that fit your goals.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              {syncState.status === "offline" ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    Offline
                    {syncState.pendingCount > 0
                      ? ` · ${syncState.pendingCount} pending`
                      : ""}
                  </span>
                </>
              ) : syncState.status === "syncing" ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
                  <span>Syncing recipes...</span>
                </>
              ) : syncState.status === "error" ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span className="text-rose-700 font-medium">Sync issue</span>
                </>
              ) : syncState.status === "local" ? (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Saved locally</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Auto-sync on · Synced
                    {syncState.lastSyncedAt
                      ? ` ${new Date(syncState.lastSyncedAt).toLocaleTimeString(
                          [],
                          { hour: "numeric", minute: "2-digit" }
                        )}`
                      : ""}
                    {syncState.pendingCount > 0
                      ? ` (${syncState.pendingCount} pending)`
                      : ""}
                  </span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={onSyncNow}
              disabled={syncState.status === "syncing"}
              aria-label="Sync diet recipes now"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  syncState.status === "syncing" ? "animate-spin" : ""
                }`}
              />
              <span>Sync</span>
            </button>
          </div>

          {syncState.status === "error" && syncState.lastError && (
            <p role="alert" className="text-[11px] text-rose-600 mt-1">
              {syncState.lastError}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMacroGoals((prev) => !prev)}
            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <span>Macro Plan ({targets.calories} kcal)</span>
            {showMacroGoals ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingRecipe(null);
              setBuilderOpen(true);
            }}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Build Recipe</span>
          </button>
        </div>
      </div>

      {/* Optional Expandable Macro Split & Meal Budget Drawer */}
      {showMacroGoals && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section
            aria-label="Diet presets"
            className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                Daily Macro Split
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {targets.protein_g}g P · {targets.carbs_g}g C · {targets.fat_g}g F
              </span>
            </div>

            <div className="h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
              <div
                className="bg-blue-600 h-full transition-all duration-300"
                style={{ width: `${proteinPct}%` }}
              />
              <div
                className="bg-amber-500 h-full transition-all duration-300"
                style={{ width: `${carbsPct}%` }}
              />
              <div
                className="bg-rose-500 h-full transition-all duration-300"
                style={{ width: `${fatPct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DIET_PRESETS.map((preset) => {
                const isActive =
                  Math.abs(proteinPct - preset.proteinPct) <= 2 &&
                  Math.abs(carbsPct - preset.carbsPct) <= 2;
                const isApplying = applyingId === preset.id;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={Boolean(applyingId)}
                    onClick={() => void handleApplyPreset(preset)}
                    className={`min-h-[64px] p-3 rounded-2xl border text-left flex items-start justify-between gap-2 transition-colors ${
                      isActive
                        ? "border-emerald-600 bg-emerald-50/70"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-900">
                        {preset.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {preset.subtitle}
                      </p>
                    </div>
                    {isApplying ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0 mt-0.5" />
                    ) : isActive ? (
                      <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    ) : null}
                  </button>
                );
              })}
            </div>

            {presetError && (
              <p role="alert" className="text-xs font-medium text-rose-600">
                {presetError}
              </p>
            )}
            {appliedName && (
              <p className="text-xs font-medium text-emerald-700">
                Updated macro targets to {appliedName}.
              </p>
            )}
          </section>

          <section
            aria-label="Meal calorie distribution"
            className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900">
              Meal-by-Meal Budget
            </h2>
            <div className="divide-y divide-slate-100">
              {MEAL_SPLITS.map((slot) => {
                const budgetCal = Math.round(targets.calories * slot.share);
                const loggedCal = dailyLog.entries
                  .filter((e) => e.mealType === slot.mealType)
                  .reduce((sum, e) => sum + e.calories, 0);
                const pct = Math.min(
                  100,
                  Math.round((loggedCal / Math.max(1, budgetCal)) * 100)
                );

                return (
                  <div
                    key={slot.mealType}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {slot.label}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          <strong className="text-slate-800">{loggedCal}</strong>{" "}
                          / {budgetCal} kcal
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            loggedCal > budgetCal
                              ? "bg-rose-500"
                              : "bg-emerald-600"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddMealItem(slot.mealType)}
                      aria-label={`Add to ${slot.label}`}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Log</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Two Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Recipe collections"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-2xl self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "my_recipes"}
            onClick={() => setActiveTab("my_recipes")}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === "my_recipes"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            My Recipes ({customRecipes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "kain_kitchen"}
            onClick={() => setActiveTab("kain_kitchen")}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === "kain_kitchen"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Kain Kitchen ({kainRecipes.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search recipes..."
            aria-label="Search recipes"
            className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Recipe Grid */}
      {displayedRecipes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          {activeTab === "my_recipes" && customRecipes.length === 0 ? (
            <>
              <div className="space-y-1 max-w-sm mx-auto">
                <h2 className="text-base font-bold text-slate-900">
                  No custom recipes yet
                </h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Combine Filipino ingredients in the Recipe Builder to
                  calculate exact calories, protein, fats, carbs, and fiber per
                  serving.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRecipe(null);
                  setBuilderOpen(true);
                }}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create Your First Recipe</span>
              </button>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              No recipes matched &ldquo;{searchQuery}&rdquo;.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayedRecipes.map((recipe) => (
            <RecipeCard
              key={recipe.id}
              recipe={recipe}
              onSelect={setSelectedRecipe}
            />
          ))}
        </div>
      )}

      {builderOpen && (
        <RecipeBuilderModal
          initialRecipe={editingRecipe}
          onSave={handleSaveCustomRecipe}
          onClose={() => {
            setBuilderOpen(false);
            setEditingRecipe(null);
          }}
        />
      )}
    </div>
  );
}
