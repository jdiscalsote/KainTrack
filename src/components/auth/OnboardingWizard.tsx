import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { storageService } from "../../services/storageService";
import type {
  ActivityLevel,
  BiologicalSex,
  FitnessGoal,
} from "../../types/nutrition";
import { toDateKey } from "../../utils/dateUtils";

const ACTIVITY_OPTIONS: Array<{
  key: ActivityLevel;
  label: string;
  detail: string;
  multiplier: number;
}> = [
  {
    key: "sedentary",
    label: "Sedentary",
    detail: "Desk job, minimal exercise",
    multiplier: 1.2,
  },
  {
    key: "light",
    label: "Lightly Active",
    detail: "Light workouts 1–3 days/wk",
    multiplier: 1.375,
  },
  {
    key: "moderate",
    label: "Moderately Active",
    detail: "Exercise 3–5 days/wk",
    multiplier: 1.55,
  },
  {
    key: "active",
    label: "Very Active",
    detail: "Hard training 6–7 days/wk",
    multiplier: 1.725,
  },
  {
    key: "very_active",
    label: "Athlete",
    detail: "Physical job or 2x daily training",
    multiplier: 1.9,
  },
];

const GOAL_OPTIONS: Array<{
  key: FitnessGoal;
  label: string;
  detail: string;
}> = [
  {
    key: "lose_weight",
    label: "Lose Weight",
    detail: "Steady ~450 kcal daily deficit",
  },
  {
    key: "maintain",
    label: "Maintain",
    detail: "Fuel daily energy & stay steady",
  },
  {
    key: "build_muscle",
    label: "Build Muscle",
    detail: "Lean +300 kcal surplus & high protein",
  },
];

function calculateMifflinStJeorMacros(params: {
  sex: BiologicalSex;
  age: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityLevel;
  goal: FitnessGoal;
}) {
  const { sex, age, weightKg, heightCm, activity, goal } = params;
  const bmr =
    sex === "male"
      ? 10 * weightKg + 6.25 * heightCm - 5 * age + 5
      : 10 * weightKg + 6.25 * heightCm - 5 * age - 161;

  const multiplier =
    ACTIVITY_OPTIONS.find((opt) => opt.key === activity)?.multiplier ?? 1.55;
  const tdee = bmr * multiplier;

  let calories = Math.round(tdee);
  if (goal === "lose_weight") {
    calories = Math.max(1200, Math.round(tdee - 450));
  } else if (goal === "build_muscle") {
    calories = Math.round(tdee + 300);
  }

  const proteinFactor = goal === "maintain" ? 1.8 : 2.0;
  const protein_g = Math.max(50, Math.round(weightKg * proteinFactor));
  const fat_g = Math.max(30, Math.round((calories * 0.27) / 9));
  const remainingCalories = Math.max(200, calories - protein_g * 4 - fat_g * 9);
  const carbs_g = Math.max(40, Math.round(remainingCalories / 4));

  return { calories, protein_g, carbs_g, fat_g };
}

export function OnboardingWizard() {
  const { profile, updateProfile, signOut } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [sex, setSex] = useState<BiologicalSex>(profile?.sex ?? "male");
  const [age, setAge] = useState<number>(profile?.age ?? 26);
  const [weightKg, setWeightKg] = useState<number>(
    profile?.current_weight_kg ?? 65
  );
  const [heightCm, setHeightCm] = useState<number>(profile?.height_cm ?? 168);
  const [activity, setActivity] = useState<ActivityLevel>(
    profile?.activity_level ?? "moderate"
  );

  const [goal, setGoal] = useState<FitnessGoal>(profile?.goal ?? "maintain");
  const initialCalc = calculateMifflinStJeorMacros({
    sex,
    age,
    weightKg,
    heightCm,
    activity,
    goal,
  });

  const [calories, setCalories] = useState<number>(initialCalc.calories);
  const [proteinG, setProteinG] = useState<number>(initialCalc.protein_g);
  const [carbsG, setCarbsG] = useState<number>(initialCalc.carbs_g);
  const [fatG, setFatG] = useState<number>(initialCalc.fat_g);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recalculateFor = (nextGoal: FitnessGoal) => {
    setGoal(nextGoal);
    const calc = calculateMifflinStJeorMacros({
      sex,
      age,
      weightKg,
      heightCm,
      activity,
      goal: nextGoal,
    });
    setCalories(calc.calories);
    setProteinG(calc.protein_g);
    setCarbsG(calc.carbs_g);
    setFatG(calc.fat_g);
  };

  const handleStep1Continue = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (age < 13 || age > 120) {
      setError("Please enter a valid age between 13 and 120.");
      return;
    }
    if (weightKg < 20 || weightKg > 350) {
      setError("Please enter a valid weight between 20 and 350 kg.");
      return;
    }
    if (heightCm < 80 || heightCm > 260) {
      setError("Please enter a valid height between 80 and 260 cm.");
      return;
    }

    const calc = calculateMifflinStJeorMacros({
      sex,
      age,
      weightKg,
      heightCm,
      activity,
      goal,
    });
    setCalories(calc.calories);
    setProteinG(calc.protein_g);
    setCarbsG(calc.carbs_g);
    setFatG(calc.fat_g);
    setStep(2);
  };

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await updateProfile({
        sex,
        age: Math.round(age),
        height_cm: Math.round(heightCm * 10) / 10,
        current_weight_kg: Math.round(weightKg * 10) / 10,
        activity_level: activity,
        goal,
        daily_calorie_goal: Math.max(800, Math.round(calories)),
        protein_goal_g: Math.max(20, Math.round(proteinG)),
        carbs_goal_g: Math.max(20, Math.round(carbsG)),
        fat_goal_g: Math.max(15, Math.round(fatG)),
        onboarding_completed: true,
      });
      await storageService.logWeight(
        toDateKey(new Date()),
        Math.round(weightKg * 10) / 10
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save onboarding targets. Please try again."
      );
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-slate-900 px-4 py-8 sm:px-6 flex flex-col justify-center">
      <div className="w-full max-w-lg mx-auto space-y-5">
        {/* Progress Header */}
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Step {step} of 2
            </p>
            <h1 className="text-2xl font-bold font-display text-slate-900 mt-0.5">
              {step === 1
                ? `Welcome${profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}`
                : "Your Daily Nutrition Plan"}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="min-h-[44px] px-3 text-xs font-medium text-slate-500 hover:text-slate-900 rounded-xl hover:bg-white transition-colors"
          >
            Sign Out
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-600 rounded-full transition-all duration-300"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>

        {step === 1 ? (
          <form
            onSubmit={handleStep1Continue}
            className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
          >
            <p className="text-xs text-slate-500 leading-relaxed">
              We use your measurements to estimate daily energy needs with the
              Mifflin-St Jeor formula.
            </p>

            {/* Biological Sex */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700">
                Sex
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["male", "female"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSex(opt)}
                    className={`min-h-[48px] rounded-2xl border text-sm font-semibold capitalize transition-colors ${
                      sex === opt
                        ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>

            {/* Age, Weight, Height */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="ob-age"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Age
                </label>
                <input
                  id="ob-age"
                  type="number"
                  min={13}
                  max={120}
                  required
                  value={age}
                  onChange={(e) => setAge(Number(e.target.value))}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="ob-weight"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Weight (kg)
                </label>
                <input
                  id="ob-weight"
                  type="number"
                  min={20}
                  max={350}
                  step="0.1"
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="ob-height"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Height (cm)
                </label>
                <input
                  id="ob-height"
                  type="number"
                  min={80}
                  max={260}
                  step="0.5"
                  required
                  value={heightCm}
                  onChange={(e) => setHeightCm(Number(e.target.value))}
                  className="w-full min-h-[48px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* Activity Level */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Activity Level
              </span>
              <div className="space-y-2">
                {ACTIVITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setActivity(opt.key)}
                    className={`w-full min-h-[52px] px-4 py-2.5 rounded-2xl border text-left flex items-center justify-between gap-3 transition-colors ${
                      activity === opt.key
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          activity === opt.key
                            ? "text-emerald-900"
                            : "text-slate-900"
                        }`}
                      >
                        {opt.label}
                      </p>
                      <p className="text-xs text-slate-500">{opt.detail}</p>
                    </div>
                    {activity === opt.key && (
                      <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>Continue to Goal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleFinish}
            className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
          >
            {/* Goal Selector */}
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-700">
                Select Your Primary Goal
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GOAL_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => recalculateFor(opt.key)}
                    className={`min-h-[64px] p-3 rounded-2xl border text-left transition-colors ${
                      goal === opt.key
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <p
                      className={`text-sm font-semibold ${
                        goal === opt.key ? "text-emerald-900" : "text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {opt.detail}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Mifflin-St Jeor Results */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Daily Targets (fine-tune anytime)
                </span>
                <span className="text-[11px] text-slate-400">
                  Mifflin-St Jeor estimate
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label
                    htmlFor="ob-cal"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Daily Calories (kcal)
                  </label>
                  <input
                    id="ob-cal"
                    type="number"
                    min={800}
                    max={8000}
                    required
                    value={calories}
                    onChange={(e) => setCalories(Number(e.target.value))}
                    className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-base font-bold font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-pro"
                    className="block text-xs font-medium text-blue-700 mb-1"
                  >
                    Protein (g)
                  </label>
                  <input
                    id="ob-pro"
                    type="number"
                    min={20}
                    max={500}
                    required
                    value={proteinG}
                    onChange={(e) => setProteinG(Number(e.target.value))}
                    className="w-full min-h-[46px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ob-carbs"
                    className="block text-xs font-medium text-amber-700 mb-1"
                  >
                    Carbs (g)
                  </label>
                  <input
                    id="ob-carbs"
                    type="number"
                    min={20}
                    max={900}
                    required
                    value={carbsG}
                    onChange={(e) => setCarbsG(Number(e.target.value))}
                    className="w-full min-h-[46px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="col-span-2">
                  <label
                    htmlFor="ob-fat"
                    className="block text-xs font-medium text-rose-700 mb-1"
                  >
                    Fat (g)
                  </label>
                  <input
                    id="ob-fat"
                    type="number"
                    min={15}
                    max={400}
                    required
                    value={fatG}
                    onChange={(e) => setFatG(Number(e.target.value))}
                    className="w-full min-h-[46px] px-3 rounded-2xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5"
              >
                {error}
              </p>
            )}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                disabled={saving}
                className="min-h-[48px] px-4 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex-1 h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Start Tracking</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
