import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart2,
  Loader2,
  Plus,
  Sun,
  User as UserIcon,
  Utensils,
  X,
} from "lucide-react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { OnboardingWizard } from "./components/auth/OnboardingWizard";
import { CalorieMacroCard } from "./components/CalorieMacroCard";
import { ConfirmationSheet } from "./components/ConfirmationSheet";
import { DateStrip } from "./components/DateStrip";
import { DietPage } from "./components/diet/DietPage";
import { MealLogSection } from "./components/MealLogSection";
import { NaturalLanguageBar } from "./components/NaturalLanguageBar";
import { ProfilePage } from "./components/profile/ProfilePage";
import { ProgressPage } from "./components/progress/ProgressPage";
import { QuickAddMenuModal } from "./components/QuickAddMenuModal";
import {
  QuickFoodCatalogModal,
  type CatalogFoodItem,
} from "./components/QuickFoodCatalogModal";
import { QuickTrackersRow } from "./components/QuickTrackersRow";
import { ScannerModal } from "./components/ScannerModal";
import { useAuth } from "./context/AuthContext";
import { calculateRecipeNutrition } from "./data/pinoyRecipes";
import { parseNaturalMealText } from "./services/geminiClient";
import {
  DEFAULT_TARGETS,
  storageService,
  type SyncState,
} from "./services/storageService";
import type {
  DailyActivity,
  DailyLog,
  DailyTargets,
  FoodEntry,
  MealAnalysisResponse,
  MealType,
  NewFoodEntry,
  ParsedFoodItem,
  WeightEntry,
} from "./types/nutrition";
import {
  getSurroundingDates,
  suggestMealTypeByTime,
  toDateKey,
} from "./utils/dateUtils";

type ActiveTab = "today" | "progress" | "diet" | "profile";

interface DraftModalState {
  title: string;
  source: "manual" | "ai_scan" | "ai_text";
  initialMealType: MealType;
  items: ParsedFoodItem[];
  editingEntry?: FoodEntry | null;
  previewImageUrl?: string | null;
}

function KainTrackWorkspace() {
  const { user, profile } = useAuth();

  const [activeTab, setActiveTab] = useState<ActiveTab>("today");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    toDateKey(new Date())
  );
  const [syncState, setSyncState] = useState<SyncState>(() =>
    storageService.getSyncState()
  );

  const [targets, setTargets] = useState<DailyTargets>(() =>
    profile
      ? {
          calories: profile.daily_calorie_goal,
          protein_g: profile.protein_goal_g,
          carbs_g: profile.carbs_goal_g,
          fat_g: profile.fat_goal_g,
          water_ml: profile.water_goal_ml,
        }
      : DEFAULT_TARGETS
  );
  const [dailyLog, setDailyLog] = useState<DailyLog>({
    dateKey: selectedDate,
    entries: [],
    waterMl: 0,
    weightKg: null,
  });
  const [activity, setActivity] = useState<DailyActivity>({
    dateKey: selectedDate,
    moveKcal: 0,
    moveGoalKcal: 500,
    exerciseMin: 0,
    exerciseGoalMin: 30,
    steps: 0,
    stepsGoal: 8000,
  });
  const [calorieTotals, setCalorieTotals] = useState<Record<string, number>>(
    {}
  );
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);

  const [isParsingText, setIsParsingText] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<"food" | "label" | null>(null);
  const [catalogModal, setCatalogModal] = useState<"browse" | "saved" | null>(
    null
  );
  const [recentCatalogItems, setRecentCatalogItems] = useState<
    CatalogFoodItem[]
  >([]);
  const [weightModalOpen, setWeightModalOpen] = useState(false);
  const [quickWeightInput, setQuickWeightInput] = useState("");
  const [savingQuickWeight, setSavingQuickWeight] = useState(false);
  const [draftModal, setDraftModal] = useState<DraftModalState | null>(null);
  const nlInputRef = useRef<HTMLInputElement | null>(null);

  const loadDayData = useCallback(
    async (dateKey: string) => {
      const surroundingKeys = getSurroundingDates(dateKey).map(
        (d) => d.dateKey
      );
      const [loadedTargets, log, totals, weights, loadedActivity] =
        await Promise.all([
          storageService.getTargets(),
          storageService.getDailyLog(dateKey),
          storageService.getDateRangeCalorieTotals(surroundingKeys),
          storageService.getRecentWeightEntries(10),
          storageService.getActivity(dateKey),
        ]);

      setTargets(
        profile
          ? {
              calories: profile.daily_calorie_goal,
              protein_g: profile.protein_goal_g,
              carbs_g: profile.carbs_goal_g,
              fat_g: profile.fat_goal_g,
              water_ml: profile.water_goal_ml,
            }
          : loadedTargets
      );
      setDailyLog(log);
      setCalorieTotals(totals);
      setWeightHistory(weights);
      setActivity(loadedActivity);
    },
    [profile]
  );

  useEffect(() => {
    const unsubSync = storageService.subscribeSync(setSyncState);
    const unsubData = storageService.subscribeData(() => {
      void loadDayData(selectedDate);
    });
    return () => {
      unsubSync();
      unsubData();
    };
  }, [selectedDate, loadDayData]);

  useEffect(() => {
    void loadDayData(selectedDate);
    if (user) {
      const keys = getSurroundingDates(selectedDate).map((d) => d.dateKey);
      void storageService.refreshCloudData(keys);
    }
  }, [selectedDate, user, loadDayData]);

  useEffect(() => {
    if (!user) return;
    const syncAllIfVisible = () => {
      if (document.visibilityState === "visible") {
        const keys = getSurroundingDates(selectedDate).map((d) => d.dateKey);
        void storageService.refreshCloudData(keys);
      }
    };
    window.addEventListener("online", syncAllIfVisible);
    document.addEventListener("visibilitychange", syncAllIfVisible);
    return () => {
      window.removeEventListener("online", syncAllIfVisible);
      document.removeEventListener("visibilitychange", syncAllIfVisible);
    };
  }, [selectedDate, user]);

  const refreshTotalsAndWeights = useCallback(async (dateKey: string) => {
    const surroundingKeys = getSurroundingDates(dateKey).map((d) => d.dateKey);
    const [totals, weights] = await Promise.all([
      storageService.getDateRangeCalorieTotals(surroundingKeys),
      storageService.getRecentWeightEntries(10),
    ]);
    setCalorieTotals(totals);
    setWeightHistory(weights);
  }, []);

  const handleParseNaturalText = async (text: string) => {
    setIsParsingText(true);
    setParseError(null);
    try {
      const analysis = await parseNaturalMealText(text);
      setDraftModal({
        title: analysis.dishSummary || "Confirm Meal",
        source: "ai_text",
        initialMealType: analysis.suggestedMealType || suggestMealTypeByTime(),
        items: analysis.items,
      });
    } catch (err) {
      setParseError(
        err instanceof Error
          ? err.message
          : "Could not parse that meal description."
      );
    } finally {
      setIsParsingText(false);
    }
  };

  const handleScannerAnalyzed = (
    analysis: MealAnalysisResponse,
    previewUrl: string
  ) => {
    setScannerMode(null);
    setDraftModal({
      title: analysis.dishSummary || "Confirm Scanned Food",
      source: "ai_scan",
      initialMealType: analysis.suggestedMealType || suggestMealTypeByTime(),
      items: analysis.items,
      previewImageUrl: previewUrl,
    });
  };

  const handleSaveEntries = async (_mealType: MealType, items: NewFoodEntry[]) => {
    const updated = await storageService.addMealEntries(selectedDate, items);
    setDailyLog(updated);
    setDraftModal(null);
    await refreshTotalsAndWeights(selectedDate);
  };

  const handleUpdateEntry = async (entry: FoodEntry) => {
    const updated = await storageService.updateMealEntry(selectedDate, entry);
    setDailyLog(updated);
    setDraftModal(null);
    await refreshTotalsAndWeights(selectedDate);
  };

  const handleDeleteEntry = async (entryId: string) => {
    const updated = await storageService.deleteMealEntry(selectedDate, entryId);
    setDailyLog(updated);
    await refreshTotalsAndWeights(selectedDate);
  };

  const handleAdjustWater = async (deltaMl: number) => {
    const updated = await storageService.adjustWater(selectedDate, deltaMl);
    setDailyLog(updated);
  };

  const handleSaveWeight = async (weightKg: number) => {
    const updated = await storageService.logWeight(selectedDate, weightKg);
    setDailyLog(updated);
    await refreshTotalsAndWeights(selectedDate);
  };

  const handleSaveActivity = async (next: DailyActivity) => {
    const saved = await storageService.saveActivity(next);
    setActivity(saved);
  };

  const handleLoadSampleDay = async () => {
    const sampleEntries: NewFoodEntry[] = [
      {
        mealType: "breakfast",
        name: "Pandesal with Kesong Puti",
        portion: "2 pcs (90g)",
        calories: 245,
        protein_g: 9.5,
        carbs_g: 36,
        fat_g: 7,
        source: "manual",
      },
      {
        mealType: "lunch",
        name: "Garlic Rice (Sinangag)",
        portion: "1 cup (160g)",
        calories: 240,
        protein_g: 4.5,
        carbs_g: 44,
        fat_g: 5,
        source: "manual",
      },
      {
        mealType: "lunch",
        name: "Fried Boneless Bangus",
        portion: "1 medium fillet (150g)",
        calories: 310,
        protein_g: 29,
        carbs_g: 2,
        fat_g: 20,
        source: "manual",
      },
      {
        mealType: "snacks",
        name: "Taho (Classic Soft Tofu)",
        portion: "1 small cup (200g)",
        calories: 175,
        protein_g: 8,
        carbs_g: 31,
        fat_g: 2.5,
        source: "manual",
      },
    ];
    await storageService.addMealEntries(selectedDate, sampleEntries);
    const updatedWater = await storageService.adjustWater(selectedDate, 1000);
    setDailyLog(updatedWater);
    await refreshTotalsAndWeights(selectedDate);
  };

  const handleRetrySync = () => {
    const keys = getSurroundingDates(selectedDate).map((d) => d.dateKey);
    void storageService.refreshCloudData(keys);
  };

  const consumed = dailyLog.entries.reduce(
    (acc, item) => ({
      calories: acc.calories + item.calories,
      protein: acc.protein + item.protein_g,
      carbs: acc.carbs + item.carbs_g,
      fat: acc.fat + item.fat_g,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const latestKnownWeightKg =
    dailyLog.weightKg ??
    profile?.current_weight_kg ??
    weightHistory[0]?.weightKg ??
    null;

  const openCatalogModal = async (mode: "browse" | "saved") => {
    const keys = getSurroundingDates(selectedDate).map((d) => d.dateKey);
    const [logs, customRecipes, kainRecipes] = await Promise.all([
      storageService.getDateRangeLogs(keys),
      storageService.getCustomRecipes(),
      storageService.getKainRecipes(),
    ]);
    const recent: CatalogFoodItem[] = [];

    for (const recipe of customRecipes) {
      const n = calculateRecipeNutrition(recipe.ingredients, recipe.servings);
      recent.push({
        id: `recipe-${recipe.id}`,
        name: recipe.name,
        portion: `1 serving (${n.gramsPerServing}g)`,
        calories: n.calories,
        protein_g: n.protein_g,
        carbs_g: n.carbs_g,
        fat_g: n.fat_g,
        category: "My Recipes",
        defaultMealType: recipe.mealType,
      });
    }

    for (const log of [...logs].reverse()) {
      for (const entry of [...log.entries].reverse()) {
        recent.push({
          id: `recent-${entry.name.trim().toLowerCase()}`,
          name: entry.name,
          portion: entry.portion,
          calories: entry.calories,
          protein_g: entry.protein_g,
          carbs_g: entry.carbs_g,
          fat_g: entry.fat_g,
          category: "Recently Logged",
          defaultMealType: entry.mealType,
        });
      }
    }

    for (const recipe of kainRecipes) {
      const n = calculateRecipeNutrition(recipe.ingredients, recipe.servings);
      recent.push({
        id: `recipe-${recipe.id}`,
        name: recipe.name,
        portion: `1 serving (${n.gramsPerServing}g)`,
        calories: n.calories,
        protein_g: n.protein_g,
        carbs_g: n.carbs_g,
        fat_g: n.fat_g,
        category: "Kain Kitchen",
        defaultMealType: recipe.mealType,
      });
    }

    setRecentCatalogItems(recent);
    setCatalogModal(mode);
  };

  const openQuickWeightModal = () => {
    setQuickWeightInput(
      latestKnownWeightKg !== null ? String(latestKnownWeightKg) : "65"
    );
    setWeightModalOpen(true);
  };

  const handleQuickWeightSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(quickWeightInput);
    if (Number.isNaN(parsed) || parsed < 20 || parsed > 350) return;
    setSavingQuickWeight(true);
    try {
      await handleSaveWeight(parsed);
      setWeightModalOpen(false);
    } finally {
      setSavingQuickWeight(false);
    }
  };

  const displayName =
    profile?.full_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Profile";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const selectTab = (tab: ActiveTab) => {
    setQuickAddOpen(false);
    setActiveTab(tab);
  };

  const openBlankManualModal = (mealType: MealType = suggestMealTypeByTime()) => {
    setDraftModal({
      title: "Add Food Item",
      source: "manual",
      initialMealType: mealType,
      items: [
        {
          name: "",
          portion: "1 serving",
          calories: 0,
          protein_g: 0,
          carbs_g: 0,
          fat_g: 0,
        },
      ],
    });
  };

  const handleDescribeMealAction = () => {
    setActiveTab("today");
    window.setTimeout(() => {
      nlInputRef.current?.focus();
      nlInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-slate-900 flex flex-col">
      {/* Sticky Top App Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-[52px] sm:h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              selectTab("today");
            }}
            className="text-lg font-bold font-display tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            KainTrack
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => selectTab("today")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "today"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => selectTab("progress")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "progress"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              Progress
            </button>
            <button
              type="button"
              onClick={() => selectTab("diet")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "diet"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              Diet
            </button>
            <button
              type="button"
              onClick={() => selectTab("profile")}
              className={`py-1 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "profile"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-slate-200"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold inline-flex items-center justify-center">
                  {initials}
                </span>
              )}
              <span className="max-w-[140px] truncate">{displayName}</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickAddOpen((prev) => !prev)}
              aria-expanded={quickAddOpen}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Quick Add</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="top"
        className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 pb-24 lg:pb-10"
      >
        {activeTab === "today" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-22">
              <div className="lg:hidden">
                <DateStrip
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  calorieTotals={calorieTotals}
                />
              </div>

              <CalorieMacroCard
                consumedCalories={consumed.calories}
                consumedProtein={consumed.protein}
                consumedCarbs={consumed.carbs}
                consumedFat={consumed.fat}
                targets={targets}
                onEditTargets={() => selectTab("profile")}
              />

              <QuickTrackersRow
                waterMl={dailyLog.waterMl}
                targetWaterMl={targets.water_ml}
                weightKg={dailyLog.weightKg}
                latestKnownWeightKg={latestKnownWeightKg}
                onAdjustWater={handleAdjustWater}
                onSaveWeight={handleSaveWeight}
              />
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="hidden lg:block">
                <DateStrip
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  calorieTotals={calorieTotals}
                />
              </div>

              <NaturalLanguageBar
                inputRef={nlInputRef}
                onParseText={handleParseNaturalText}
                onOpenScanner={() => setScannerMode("food")}
                isParsing={isParsingText}
                error={parseError}
              />

              <MealLogSection
                entries={dailyLog.entries}
                onAddManual={(mealType) => openBlankManualModal(mealType)}
                onEditEntry={(entry) =>
                  setDraftModal({
                    title: "Edit Food Item",
                    source: entry.source,
                    initialMealType: entry.mealType,
                    items: [],
                    editingEntry: entry,
                  })
                }
                onDeleteEntry={handleDeleteEntry}
                onLoadSampleDay={handleLoadSampleDay}
              />
            </div>
          </div>
        ) : activeTab === "progress" ? (
          <ProgressPage
            targets={targets}
            weightHistory={weightHistory}
            onSaveWeight={handleSaveWeight}
          />
        ) : activeTab === "diet" ? (
          <DietPage
            targets={targets}
            dailyLog={dailyLog}
            syncState={syncState}
            onSyncNow={() => void storageService.syncRecipes()}
            onAddMealItem={(mealType) => openBlankManualModal(mealType)}
            onLogRecipe={(item, mealType) =>
              setDraftModal({
                title: item.name,
                source: "manual",
                initialMealType: mealType,
                items: [item],
              })
            }
          />
        ) : (
          <ProfilePage
            activity={activity}
            syncState={syncState}
            weightHistory={weightHistory}
            onSaveActivity={handleSaveActivity}
            onRetrySync={handleRetrySync}
            onWeightUpdated={handleSaveWeight}
          />
        )}
      </main>

      {/* Fixed Bottom Tab Bar (Mobile / Tablet only) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 rounded-t-2xl shadow-[0_-4px_20px_-6px_rgba(15,23,42,0.08)] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          <button
            type="button"
            onClick={() => selectTab("today")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "today" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <Sun className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Today
            </span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("progress")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "progress" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <BarChart2 className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Progress
            </span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setQuickAddOpen((prev) => !prev)}
              aria-label="Quick Add"
              aria-expanded={quickAddOpen}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all active:scale-95 shadow-md ${
                quickAddOpen
                  ? "bg-slate-900 text-white rotate-45 shadow-slate-900/20"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25"
              }`}
            >
              <Plus className="w-6 h-6" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => selectTab("diet")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "diet" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <Utensils className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Diet
            </span>
          </button>

          <button
            type="button"
            onClick={() => selectTab("profile")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "profile" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Profile
            </span>
          </button>
        </div>
      </nav>

      {/* Modals & Confirmation Card */}
      {quickAddOpen && (
        <QuickAddMenuModal
          onSavedFoods={() => void openCatalogModal("saved")}
          onDescribeMeal={handleDescribeMealAction}
          onManualAdd={() => openBlankManualModal()}
          onScanLabel={() => setScannerMode("label")}
          onScanFood={() => setScannerMode("food")}
          onBrowseFoods={() => void openCatalogModal("browse")}
          onQuickWater={() => void handleAdjustWater(250)}
          onQuickWeight={openQuickWeightModal}
          onOpenActivity={() => selectTab("profile")}
          onClose={() => setQuickAddOpen(false)}
        />
      )}

      {catalogModal && (
        <QuickFoodCatalogModal
          initialTab={catalogModal}
          recentItems={recentCatalogItems}
          onSelectFood={(item, mealType) => {
            setCatalogModal(null);
            setDraftModal({
              title: item.name,
              source: "manual",
              initialMealType: mealType,
              items: [item],
            });
          }}
          onClose={() => setCatalogModal(null)}
        />
      )}

      {weightModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Log weight"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWeightModalOpen(false);
          }}
        >
          <form
            onSubmit={handleQuickWeightSubmit}
            className="w-full max-w-xs bg-white rounded-3xl border border-slate-200/80 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold font-display text-slate-900">
                Log Weight
              </h2>
              <button
                type="button"
                onClick={() => setWeightModalOpen(false)}
                aria-label="Close weight modal"
                className="min-h-[36px] min-w-[36px] -mr-1 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label
                htmlFor="quick-weight-kg"
                className="block text-xs font-medium text-slate-500 mb-1.5"
              >
                Current weight (kg)
              </label>
              <input
                id="quick-weight-kg"
                type="number"
                step="0.1"
                min={20}
                max={350}
                autoFocus
                value={quickWeightInput}
                onChange={(e) => setQuickWeightInput(e.target.value)}
                className="w-full min-h-[48px] px-3.5 rounded-xl border border-slate-200 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={savingQuickWeight}
              className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold transition-colors"
            >
              {savingQuickWeight ? "Saving..." : "Save Weight"}
            </button>
          </form>
        </div>
      )}

      {scannerMode && (
        <ScannerModal
          initialMode={scannerMode}
          onAnalyzed={handleScannerAnalyzed}
          onClose={() => setScannerMode(null)}
        />
      )}

      {draftModal && (
        <ConfirmationSheet
          title={draftModal.title}
          source={draftModal.source}
          initialMealType={draftModal.initialMealType}
          initialItems={draftModal.items}
          editingEntry={draftModal.editingEntry}
          previewImageUrl={draftModal.previewImageUrl}
          onSaveEntries={handleSaveEntries}
          onUpdateEntry={handleUpdateEntry}
          onClose={() => setDraftModal(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  const { session, profile, loading, isPasswordRecovery } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8F7] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
        <p className="text-sm font-medium text-slate-600">
          Loading your KainTrack profile...
        </p>
      </div>
    );
  }

  if (!session || isPasswordRecovery) {
    return <AuthScreen />;
  }

  if (profile && !profile.onboarding_completed) {
    return <OnboardingWizard />;
  }

  return <KainTrackWorkspace />;
}
