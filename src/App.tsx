import { useCallback, useEffect, useState } from "react";
import { Camera, Home, Loader2, LogOut, Scale, User as UserIcon } from "lucide-react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { OnboardingWizard } from "./components/auth/OnboardingWizard";
import { ProfileModal } from "./components/auth/ProfileModal";
import { CalorieMacroCard } from "./components/CalorieMacroCard";
import { CompareView } from "./components/CompareView";
import { ConfirmationSheet } from "./components/ConfirmationSheet";
import { DateStrip } from "./components/DateStrip";
import { MealLogSection } from "./components/MealLogSection";
import { NaturalLanguageBar } from "./components/NaturalLanguageBar";
import { QuickTrackersRow } from "./components/QuickTrackersRow";
import { ScannerModal } from "./components/ScannerModal";
import { useAuth } from "./context/AuthContext";
import { parseNaturalMealText } from "./services/geminiClient";
import {
  DEFAULT_TARGETS,
  storageService,
  type SyncState,
} from "./services/storageService";
import type {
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

type ActiveTab = "today" | "compare";

interface DraftModalState {
  title: string;
  source: "manual" | "ai_scan" | "ai_text";
  initialMealType: MealType;
  items: ParsedFoodItem[];
  editingEntry?: FoodEntry | null;
  previewImageUrl?: string | null;
}

function KainTrackWorkspace() {
  const { user, profile, signOut } = useAuth();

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
  const [calorieTotals, setCalorieTotals] = useState<Record<string, number>>(
    {}
  );
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);

  const [isParsingText, setIsParsingText] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [draftModal, setDraftModal] = useState<DraftModalState | null>(null);

  const loadDayData = useCallback(
    async (dateKey: string) => {
      const surroundingKeys = getSurroundingDates(dateKey).map(
        (d) => d.dateKey
      );
      const [loadedTargets, log, totals, weights] = await Promise.all([
        storageService.getTargets(),
        storageService.getDailyLog(dateKey),
        storageService.getDateRangeCalorieTotals(surroundingKeys),
        storageService.getRecentWeightEntries(10),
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
    setScannerOpen(false);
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

  const displayName =
    profile?.full_name?.trim() ||
    user?.email?.split("@")[0] ||
    "Account";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-slate-900 flex flex-col">
      {/* Sticky Top App Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 h-[52px] sm:h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("today");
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
              onClick={() => setActiveTab("today")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "today"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("compare")}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === "compare"
                  ? "text-emerald-700 font-semibold border-b-2 border-emerald-600"
                  : "hover:text-slate-900"
              }`}
            >
              Smart Compare
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="py-1 inline-flex items-center gap-2 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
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
            <button
              type="button"
              onClick={() => void signOut()}
              className="py-1 inline-flex items-center gap-1.5 hover:text-rose-600 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Open profile and account settings"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full border border-slate-200 bg-white overflow-hidden"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-emerald-800">
                  {initials}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <Camera className="w-4 h-4" />
              <span>Snap Meal</span>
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
                onEditTargets={() => setProfileOpen(true)}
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
                onParseText={handleParseNaturalText}
                onOpenScanner={() => setScannerOpen(true)}
                isParsing={isParsingText}
                error={parseError}
              />

              <MealLogSection
                entries={dailyLog.entries}
                onAddManual={(mealType) =>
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
                  })
                }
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
        ) : (
          <div className="max-w-4xl mx-auto">
            <CompareView />
          </div>
        )}
      </main>

      {/* Fixed Bottom Tab Bar (Mobile / Tablet only) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveTab("today")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "today" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Today
            </span>
          </button>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-600 hover:text-emerald-700 transition-colors"
          >
            <Camera className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Snap AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("compare")}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
              activeTab === "compare" ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            <Scale className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Compare
            </span>
          </button>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-slate-500 hover:text-slate-800 transition-colors"
          >
            <UserIcon className="w-5 h-5" />
            <span className="text-[11px] font-semibold tracking-tight">
              Profile
            </span>
          </button>
        </div>
      </nav>

      {/* Modals & Bottom Sheets */}
      {scannerOpen && (
        <ScannerModal
          onAnalyzed={handleScannerAnalyzed}
          onClose={() => setScannerOpen(false)}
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

      {profileOpen && (
        <ProfileModal
          syncState={syncState}
          weightHistory={weightHistory}
          onRetrySync={handleRetrySync}
          onWeightUpdated={handleSaveWeight}
          onClose={() => setProfileOpen(false)}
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
