import { useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  Flame,
  Footprints,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import type { SyncState } from "../../services/storageService";
import type {
  ActivityLevel,
  BiologicalSex,
  DailyActivity,
  FitnessGoal,
  WeightEntry,
} from "../../types/nutrition";
import { formatFriendlyDate } from "../../utils/dateUtils";

interface ProfilePageProps {
  activity: DailyActivity;
  syncState: SyncState;
  weightHistory: WeightEntry[];
  onSaveActivity: (next: DailyActivity) => Promise<void>;
  onRetrySync: () => void;
  onWeightUpdated: (weightKg: number) => Promise<void>;
}

const ACTIVITY_OPTIONS: Array<{
  key: ActivityLevel;
  label: string;
  multiplier: number;
}> = [
  { key: "sedentary", label: "Sedentary (Desk job)", multiplier: 1.2 },
  { key: "light", label: "Lightly Active (1–3 days/wk)", multiplier: 1.375 },
  { key: "moderate", label: "Moderately Active (3–5 days/wk)", multiplier: 1.55 },
  { key: "active", label: "Very Active (6–7 days/wk)", multiplier: 1.725 },
  { key: "very_active", label: "Athlete (2x daily / physical job)", multiplier: 1.9 },
];

const GOAL_OPTIONS: Array<{ key: FitnessGoal; label: string }> = [
  { key: "lose_weight", label: "Lose Weight" },
  { key: "maintain", label: "Maintain" },
  { key: "build_muscle", label: "Build Muscle" },
];

function ActivityRing({
  value,
  goal,
  color,
  label,
  unit,
  icon,
}: {
  value: number;
  goal: number;
  color: string;
  label: string;
  unit: string;
  icon: React.ReactNode;
}) {
  const size = 84;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, value / Math.max(1, goal));
  const offset = circumference * (1 - pct);

  return (
    <div className="flex flex-col items-center text-center gap-2">
      <div className="relative flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          role="img"
          aria-label={`${label}: ${value} of ${goal} ${unit}`}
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
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          {icon}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-900">{label}</p>
        <p className="text-xs font-mono font-semibold text-slate-800 tabular-nums mt-0.5">
          {value.toLocaleString()}
          <span className="text-[11px] font-normal text-slate-400">
            /{goal.toLocaleString()} {unit}
          </span>
        </p>
      </div>
    </div>
  );
}

export function ProfilePage({
  activity,
  syncState,
  weightHistory,
  onSaveActivity,
  onRetrySync,
  onWeightUpdated,
}: ProfilePageProps) {
  const { user, profile, updateProfile, signOut } = useAuth();

  // Activity inline edit toggle
  const [editingActivity, setEditingActivity] = useState(false);
  const [activityDraft, setActivityDraft] = useState<DailyActivity>(activity);

  // Profile & Setup form state
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [sex, setSex] = useState<BiologicalSex>(profile?.sex ?? "male");
  const [age, setAge] = useState<string>(
    profile?.age !== null && profile?.age !== undefined ? String(profile.age) : "26"
  );
  const [heightCm, setHeightCm] = useState<string>(
    profile?.height_cm !== null && profile?.height_cm !== undefined
      ? String(profile.height_cm)
      : "168"
  );
  const [weightKg, setWeightKg] = useState<string>(
    profile?.current_weight_kg !== null && profile?.current_weight_kg !== undefined
      ? String(profile.current_weight_kg)
      : "65"
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    profile?.activity_level ?? "moderate"
  );
  const [goal, setGoal] = useState<FitnessGoal>(profile?.goal ?? "maintain");

  const [calories, setCalories] = useState(
    profile?.daily_calorie_goal ?? 2000
  );
  const [proteinG, setProteinG] = useState(profile?.protein_goal_g ?? 140);
  const [carbsG, setCarbsG] = useState(profile?.carbs_goal_g ?? 220);
  const [fatG, setFatG] = useState(profile?.fat_goal_g ?? 65);
  const [waterMl, setWaterMl] = useState(profile?.water_goal_ml ?? 2500);

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const quickAdjustActivity = async (patch: Partial<DailyActivity>) => {
    const next: DailyActivity = {
      ...activity,
      ...patch,
    };
    setActivityDraft(next);
    await onSaveActivity(next);
  };

  const handleSaveActivityForm = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveActivity(activityDraft);
    setEditingActivity(false);
  };

  const handleRecalculateMacros = () => {
    const parsedAge = parseInt(age, 10) || 26;
    const parsedWeight = parseFloat(weightKg) || 65;
    const parsedHeight = parseFloat(heightCm) || 168;
    const bmr =
      sex === "male"
        ? 10 * parsedWeight + 6.25 * parsedHeight - 5 * parsedAge + 5
        : 10 * parsedWeight + 6.25 * parsedHeight - 5 * parsedAge - 161;
    const mult =
      ACTIVITY_OPTIONS.find((opt) => opt.key === activityLevel)?.multiplier ??
      1.55;
    const tdee = bmr * mult;

    let nextCal = Math.round(tdee);
    if (goal === "lose_weight") {
      nextCal = Math.max(1200, Math.round(tdee - 450));
    } else if (goal === "build_muscle") {
      nextCal = Math.round(tdee + 300);
    }

    const nextPro = Math.max(50, Math.round(parsedWeight * (goal === "maintain" ? 1.8 : 2.0)));
    const nextFat = Math.max(30, Math.round((nextCal * 0.27) / 9));
    const nextCarbs = Math.max(40, Math.round((nextCal - nextPro * 4 - nextFat * 9) / 4));

    setCalories(nextCal);
    setProteinG(nextPro);
    setFatG(nextFat);
    setCarbsG(nextCarbs);
    setSavedNotice("Macros recalculated from your setup. Click Save Profile to apply.");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setError("Please enter your full name.");
      return;
    }

    const parsedWeight = weightKg.trim() ? parseFloat(weightKg) : null;
    if (
      parsedWeight !== null &&
      (Number.isNaN(parsedWeight) || parsedWeight < 20 || parsedWeight > 350)
    ) {
      setError("Weight must be between 20 and 350 kg.");
      return;
    }

    const parsedAge = age.trim() ? parseInt(age, 10) : null;
    const parsedHeight = heightCm.trim() ? parseFloat(heightCm) : null;

    setSaving(true);
    try {
      await updateProfile({
        full_name: trimmedName,
        sex,
        age: parsedAge,
        height_cm: parsedHeight !== null ? Math.round(parsedHeight * 10) / 10 : null,
        current_weight_kg:
          parsedWeight !== null ? Math.round(parsedWeight * 10) / 10 : null,
        activity_level: activityLevel,
        goal,
        daily_calorie_goal: Math.max(800, Math.round(calories)),
        protein_goal_g: Math.max(20, Math.round(proteinG)),
        carbs_goal_g: Math.max(20, Math.round(carbsG)),
        fat_goal_g: Math.max(15, Math.round(fatG)),
        water_goal_ml: Math.max(500, Math.round(waterMl)),
      });
      if (parsedWeight !== null) {
        await onWeightUpdated(Math.round(parsedWeight * 10) / 10);
      }
      setSavedNotice("Profile and daily targets saved.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save profile changes."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign out failed.");
      setSigningOut(false);
    }
  };

  const displayName = fullName.trim() || user?.email?.split("@")[0] || "Member";
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* 1. Header: Today · Activity (Move, Exercise, Steps) */}
      <section
        aria-label="Today's activity summary"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">
              Today <span aria-hidden="true">·</span> Activity
            </p>
            <h1 className="text-xl font-bold font-display text-slate-900 mt-0.5">
              Daily Movement
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setActivityDraft(activity);
              setEditingActivity((prev) => !prev);
            }}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{editingActivity ? "Done" : "Edit Activity"}</span>
          </button>
        </div>

        {/* Move (kcal), Exercise (min), Steps Rings */}
        <div className="grid grid-cols-3 gap-3 sm:gap-5 pt-1">
          <ActivityRing
            value={activity.moveKcal}
            goal={activity.moveGoalKcal}
            color="#E11D48"
            label="Move"
            unit="kcal"
            icon={<Flame className="w-5 h-5 text-rose-600" />}
          />
          <ActivityRing
            value={activity.exerciseMin}
            goal={activity.exerciseGoalMin}
            color="#059669"
            label="Exercise"
            unit="min"
            icon={<Timer className="w-5 h-5 text-emerald-600" />}
          />
          <ActivityRing
            value={activity.steps}
            goal={activity.stepsGoal}
            color="#2563EB"
            label="Steps"
            unit="steps"
            icon={<Footprints className="w-5 h-5 text-blue-600" />}
          />
        </div>

        {/* Quick-add or Full Edit Activity Controls */}
        {editingActivity ? (
          <form
            onSubmit={handleSaveActivityForm}
            className="pt-4 border-t border-slate-100 space-y-3"
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Move (kcal)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activityDraft.moveKcal}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      moveKcal: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Exercise (min)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activityDraft.exerciseMin}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      exerciseMin: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Steps
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={activityDraft.steps}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      steps: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Move Goal
                </label>
                <input
                  type="number"
                  min={100}
                  step={50}
                  value={activityDraft.moveGoalKcal}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      moveGoalKcal: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-700"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Exercise Goal
                </label>
                <input
                  type="number"
                  min={5}
                  step={5}
                  value={activityDraft.exerciseGoalMin}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      exerciseGoalMin: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-700"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Steps Goal
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={activityDraft.stepsGoal}
                  onChange={(e) =>
                    setActivityDraft((d) => ({
                      ...d,
                      stepsGoal: Number(e.target.value),
                    }))
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-700"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              Save Activity
            </button>
          </form>
        ) : (
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() =>
                void quickAdjustActivity({ moveKcal: activity.moveKcal + 50 })
              }
              className="min-h-[44px] px-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>50 kcal</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void quickAdjustActivity({
                  exerciseMin: activity.exerciseMin + 10,
                })
              }
              className="min-h-[44px] px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>10 min</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void quickAdjustActivity({ steps: activity.steps + 1000 })
              }
              className="min-h-[44px] px-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-800 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>1k steps</span>
            </button>
          </div>
        )}
      </section>

      {/* 2 & 3. Profile Identity + Rest of Setup */}
      <form onSubmit={handleSaveProfile} className="space-y-5">
        {/* Profile - Name Card */}
        <section
          aria-label="Profile identity"
          className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3.5 min-w-0">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 text-base font-bold flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">
                  Profile <span aria-hidden="true">·</span> Account
                </p>
                <h2 className="text-lg font-bold font-display text-slate-900 truncate">
                  {displayName}
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                {syncState.status === "offline" ? (
                  <>
                    <CloudOff className="w-4 h-4 text-amber-600" />
                    <span>Offline ({syncState.pendingCount} queued)</span>
                  </>
                ) : syncState.status === "syncing" ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>Syncing</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Synced</span>
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={onRetrySync}
                aria-label="Sync with Supabase"
                className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-fullname"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Profile Name
            </label>
            <input
              id="profile-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Enter your display name"
              className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </section>

        {/* Rest of Setup: Body Metrics, Goal & Nutrition Targets */}
        <section
          aria-label="Body setup and nutrition goals"
          className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-base font-bold font-display text-slate-900">
                Setup &amp; Nutrition Targets
              </h2>
              <p className="text-xs text-slate-500">
                Update your measurements, fitness goal, or daily macro targets.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRecalculateMacros}
              className="min-h-[40px] px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold self-start sm:self-auto transition-colors whitespace-nowrap"
            >
              Recalculate Macros
            </button>
          </div>

          {/* Sex & Goal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Sex
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-2xl">
                {(["male", "female"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSex(opt)}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize transition-colors ${
                      sex === opt
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Goal
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-2xl">
                {GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setGoal(opt.key)}
                    className={`min-h-[40px] px-1.5 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      goal === opt.key
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Age, Height, Weight, Activity */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="setup-age"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Age
              </label>
              <input
                id="setup-age"
                type="number"
                min={13}
                max={120}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="setup-height"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Height (cm)
              </label>
              <input
                id="setup-height"
                type="number"
                min={80}
                max={260}
                step="0.5"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="setup-weight"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Weight (kg)
              </label>
              <input
                id="setup-weight"
                type="number"
                min={20}
                max={350}
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="setup-activity"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Lifestyle Activity Level
            </label>
            <select
              id="setup-activity"
              value={activityLevel}
              onChange={(e) =>
                setActivityLevel(e.target.value as ActivityLevel)
              }
              className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {ACTIVITY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Macro & Water Targets */}
          <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Calories
              </label>
              <input
                type="number"
                min={800}
                max={8000}
                value={calories}
                onChange={(e) => setCalories(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-blue-700 mb-1">
                Protein (g)
              </label>
              <input
                type="number"
                min={20}
                max={500}
                value={proteinG}
                onChange={(e) => setProteinG(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-amber-700 mb-1">
                Carbs (g)
              </label>
              <input
                type="number"
                min={20}
                max={900}
                value={carbsG}
                onChange={(e) => setCarbsG(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-rose-700 mb-1">
                Fat (g)
              </label>
              <input
                type="number"
                min={15}
                max={400}
                value={fatG}
                onChange={(e) => setFatG(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-sky-700 mb-1">
                Water (ml)
              </label>
              <input
                type="number"
                min={500}
                max={10000}
                step={250}
                value={waterMl}
                onChange={(e) => setWaterMl(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Weight History */}
          {weightHistory.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Recent Weight History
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

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
          {savedNotice && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5">
              {savedNotice}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || signingOut}
            className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Profile &amp; Targets</span>
          </button>
        </section>
      </form>

      {/* 4. Bottom Logout Button */}
      <div className="pt-1">
        <button
          type="button"
          disabled={saving || signingOut}
          onClick={handleSignOut}
          className="w-full h-12 rounded-2xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
        >
          {signingOut ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <LogOut className="w-4 h-4" />
          )}
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );
}
