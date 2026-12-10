import { useRef, useState } from "react";
import { Award, Camera, CheckCircle2, ImagePlus, Loader2, Scale, X } from "lucide-react";
import { compareNutritionItems } from "../services/geminiClient";
import {
  compressImageFile,
  type CompressedImageResult,
} from "../services/imageUtils";
import type { CompareGoal, CompareResult } from "../types/nutrition";

interface SlotState {
  text: string;
  image: CompressedImageResult | null;
}

const PRESET_MATCHUPS: Array<{
  label: string;
  goal: CompareGoal;
  a: string;
  b: string;
}> = [
  {
    label: "Century Tuna Oil vs Hot & Spicy",
    goal: "high_protein",
    a: "Century Tuna Flakes in Vegetable Oil (180g can)",
    b: "Century Tuna Hot and Spicy (180g can)",
  },
  {
    label: "Wintermelon Milk Tea vs Oat Americano",
    goal: "calorie_deficit",
    a: "Large Wintermelon Milk Tea with pearls, 100% sugar",
    b: "Iced Americano with splash of unsweetened oat milk",
  },
  {
    label: "2 Pandesal & Cheese vs Boiled Eggs & Toast",
    goal: "high_protein",
    a: "2 pcs Pandesal with processed cheese spread",
    b: "2 boiled eggs with 1 slice whole wheat toast",
  },
];

export function CompareView() {
  const [goal, setGoal] = useState<CompareGoal>("high_protein");
  const [slotA, setSlotA] = useState<SlotState>({ text: "", image: null });
  const [slotB, setSlotB] = useState<SlotState>({ text: "", image: null });
  const [isComparing, setIsComparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResult | null>(null);

  const fileInputARef = useRef<HTMLInputElement>(null);
  const fileInputBRef = useRef<HTMLInputElement>(null);
  const cameraInputARef = useRef<HTMLInputElement>(null);
  const cameraInputBRef = useRef<HTMLInputElement>(null);

  const handleImagePick = async (
    slot: "A" | "B",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      if (slot === "A") {
        setSlotA((prev) => ({ ...prev, image: compressed }));
      } else {
        setSlotB((prev) => ({ ...prev, image: compressed }));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process image."
      );
    }
  };

  const canCompare =
    (slotA.text.trim().length > 0 || slotA.image !== null) &&
    (slotB.text.trim().length > 0 || slotB.image !== null);

  const handleCompare = async () => {
    if (!canCompare || isComparing) return;
    setIsComparing(true);
    setError(null);
    try {
      const comparison = await compareNutritionItems({
        goal,
        itemA: {
          text: slotA.text.trim() || undefined,
          imageBase64: slotA.image?.base64,
          mimeType: slotA.image?.mimeType,
        },
        itemB: {
          text: slotB.text.trim() || undefined,
          imageBase64: slotB.image?.base64,
          mimeType: slotB.image?.mimeType,
        },
      });
      setResult(comparison);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Comparison failed. Please try again."
      );
    } finally {
      setIsComparing(false);
    }
  };

  const applyPreset = (preset: (typeof PRESET_MATCHUPS)[number]) => {
    setGoal(preset.goal);
    setSlotA({ text: preset.a, image: null });
    setSlotB({ text: preset.b, image: null });
    setResult(null);
    setError(null);
  };

  const renderSlotCard = (
    label: string,
    slot: "A" | "B",
    state: SlotState,
    setState: React.Dispatch<React.SetStateAction<SlotState>>,
    fileRef: React.RefObject<HTMLInputElement | null>,
    cameraRef: React.RefObject<HTMLInputElement | null>
  ) => (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{label}</h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            aria-label={`Snap nutrition label for ${label}`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={`Upload photo for ${label}`}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleImagePick(slot, e)}
        className="hidden"
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => handleImagePick(slot, e)}
        className="hidden"
      />

      {state.image && (
        <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
          <img
            src={state.image.previewDataUrl}
            alt={`${label} nutrition preview`}
            referrerPolicy="no-referrer"
            className="w-full h-36 object-cover"
          />
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, image: null }))}
            aria-label={`Remove ${label} image`}
            className="absolute top-2 right-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <textarea
        rows={2}
        value={state.text}
        onChange={(e) =>
          setState((prev) => ({ ...prev, text: e.target.value }))
        }
        placeholder={
          slot === "A"
            ? "Type food/drink or paste nutrition facts (e.g., SkyFlakes 1 pack)"
            : "Type second option (e.g., Fita Crackers 1 pack)"
        }
        aria-label={`${label} food description`}
        className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header & Goal Toggle */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold font-display text-slate-900">
              Smart Compare
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Scan two nutrition labels or type two foods to see which fits your goal.
            </p>
          </div>

          <div
            role="group"
            aria-label="Comparison goal"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl shrink-0"
          >
            <button
              type="button"
              onClick={() => setGoal("high_protein")}
              className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                goal === "high_protein"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              High Protein
            </button>
            <button
              type="button"
              onClick={() => setGoal("calorie_deficit")}
              className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                goal === "calorie_deficit"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Calorie Deficit
            </button>
          </div>
        </div>

        {/* Sample Matchups */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <span className="text-[11px] font-medium text-slate-400 shrink-0">
            Quick battles:
          </span>
          {PRESET_MATCHUPS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="text-xs text-slate-600 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Two-Item Side-by-Side Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderSlotCard(
          "Option A",
          "A",
          slotA,
          setSlotA,
          fileInputARef,
          cameraInputARef
        )}
        {renderSlotCard(
          "Option B",
          "B",
          slotB,
          setSlotB,
          fileInputBRef,
          cameraInputBRef
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-4 py-3"
        >
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={!canCompare || isComparing}
        onClick={handleCompare}
        className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
      >
        {isComparing ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Comparing nutrition profiles...</span>
          </>
        ) : (
          <>
            <Scale className="w-4 h-4" />
            <span>
              Compare for{" "}
              {goal === "high_protein" ? "High Protein" : "Calorie Deficit"}
            </span>
          </>
        )}
      </button>

      {/* Battle Verdict Card */}
      {result && (
        <section
          aria-label="Comparison verdict"
          className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-emerald-700">
                {result.winner === "tie"
                  ? "Even Match"
                  : `Winner: Option ${result.winner}`}
              </p>
              <h2 className="text-lg font-bold font-display text-slate-900">
                {result.verdictTitle}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {result.reasoning}
              </p>
              <p className="text-xs text-slate-500 pt-1">
                <strong className="font-semibold text-slate-700">Tip:</strong>{" "}
                {result.tip}
              </p>
            </div>
          </div>

          {/* Side-by-Side Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Metric</th>
                  <th className="py-2.5 px-3 font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Option A</span>
                      {result.winner === "A" && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                    </span>
                  </th>
                  <th className="py-2.5 pl-3 font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Option B</span>
                      {result.winner === "B" && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm tabular-nums">
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">Item</td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                    {result.optionA.name}
                    <div className="text-xs font-normal text-slate-400">
                      {result.optionA.serving}
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 font-semibold text-slate-900">
                    {result.optionB.name}
                    <div className="text-xs font-normal text-slate-400">
                      {result.optionB.serving}
                    </div>
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">Calories</td>
                  <td className="py-2.5 px-3 font-mono font-medium text-slate-900">
                    {Math.round(result.optionA.calories)} kcal
                  </td>
                  <td className="py-2.5 pl-3 font-mono font-medium text-slate-900">
                    {Math.round(result.optionB.calories)} kcal
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">Protein</td>
                  <td className="py-2.5 px-3 font-mono font-medium text-blue-700">
                    {result.optionA.protein_g} g
                  </td>
                  <td className="py-2.5 pl-3 font-mono font-medium text-blue-700">
                    {result.optionB.protein_g} g
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">Carbs</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">
                    {result.optionA.carbs_g} g
                  </td>
                  <td className="py-2.5 pl-3 font-mono text-slate-700">
                    {result.optionB.carbs_g} g
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">Fat</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">
                    {result.optionA.fat_g} g
                  </td>
                  <td className="py-2.5 pl-3 font-mono text-slate-700">
                    {result.optionB.fat_g} g
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">
                    Protein / 100 kcal
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-emerald-700">
                    {result.optionA.proteinPer100Cal} g
                  </td>
                  <td className="py-2.5 pl-3 font-mono font-semibold text-emerald-700">
                    {result.optionB.proteinPer100Cal} g
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
