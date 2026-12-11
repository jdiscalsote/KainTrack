import { useMemo, useRef, useState } from "react";
import { ImagePlus, Plus, Search, Trash2, X } from "lucide-react";
import {
  calculateRecipeNutrition,
  PINOY_INGREDIENT_DATABASE,
  scaleIngredientByGrams,
} from "../../data/pinoyRecipes";
import { compressImageFile } from "../../services/imageUtils";
import { generateUuid } from "../../services/storageService";
import type {
  IngredientPer100g,
  MealType,
  Recipe,
  RecipeIngredient,
} from "../../types/nutrition";

interface RecipeBuilderModalProps {
  initialRecipe?: Recipe | null;
  onSave: (recipe: Recipe) => Promise<void>;
  onClose: () => void;
}

export function RecipeBuilderModal({
  initialRecipe,
  onSave,
  onClose,
}: RecipeBuilderModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(initialRecipe?.name ?? "");
  const [description, setDescription] = useState(
    initialRecipe?.description ?? ""
  );
  const [imageUrl, setImageUrl] = useState<string | null>(
    initialRecipe?.imageUrl ?? null
  );
  const [servings, setServings] = useState(initialRecipe?.servings ?? 2);
  const [prepMinutes, setPrepMinutes] = useState(
    initialRecipe?.prepMinutes ?? 25
  );
  const [mealType, setMealType] = useState<MealType>(
    initialRecipe?.mealType ?? "lunch"
  );
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>(
    initialRecipe?.ingredients ?? []
  );
  const [instructions, setInstructions] = useState<string[]>(
    initialRecipe?.instructions.length
      ? initialRecipe.instructions
      : ["Prep and measure all ingredients."]
  );

  const [ingredientSearch, setIngredientSearch] = useState("");
  const [showCustomIngForm, setShowCustomIngForm] = useState(false);
  const [customIngName, setCustomIngName] = useState("");
  const [customIngGrams, setCustomIngGrams] = useState(100);
  const [customIngCalories, setCustomIngCalories] = useState(120);
  const [customIngProtein, setCustomIngProtein] = useState(10);
  const [customIngFat, setCustomIngFat] = useState(3);
  const [customIngCarbs, setCustomIngCarbs] = useState(12);
  const [customIngFiber, setCustomIngFiber] = useState(2);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredDbIngredients = useMemo(() => {
    const q = ingredientSearch.trim().toLowerCase();
    if (!q) return PINOY_INGREDIENT_DATABASE.slice(0, 8);
    return PINOY_INGREDIENT_DATABASE.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
    );
  }, [ingredientSearch]);

  const perServing = useMemo(
    () => calculateRecipeNutrition(ingredients, servings),
    [ingredients, servings]
  );

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed.previewDataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not process selected photo."
      );
    }
  };

  const handleAddDbIngredient = (base: IngredientPer100g) => {
    setIngredients((prev) => [
      ...prev,
      scaleIngredientByGrams(base, base.defaultGrams),
    ]);
  };

  const handleUpdateIngredientGrams = (id: string, nextGrams: number) => {
    const safeGrams = Math.max(0, Math.round(nextGrams));
    setIngredients((prev) =>
      prev.map((ing) => {
        if (ing.id !== id) return ing;
        const matchedDb = PINOY_INGREDIENT_DATABASE.find(
          (db) => db.name === ing.name
        );
        if (matchedDb) {
          return scaleIngredientByGrams(matchedDb, safeGrams, ing.id);
        }
        const ratio = ing.grams > 0 ? safeGrams / ing.grams : 1;
        return {
          ...ing,
          grams: safeGrams,
          calories: Math.round(ing.calories * ratio),
          protein_g: Math.round(ing.protein_g * ratio * 10) / 10,
          fat_g: Math.round(ing.fat_g * ratio * 10) / 10,
          carbs_g: Math.round(ing.carbs_g * ratio * 10) / 10,
          fiber_g: Math.round(ing.fiber_g * ratio * 10) / 10,
        };
      })
    );
  };

  const handleAddCustomIngredient = () => {
    if (!customIngName.trim()) return;
    setIngredients((prev) => [
      ...prev,
      {
        id: `custom-ing-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: customIngName.trim(),
        grams: Math.max(1, Math.round(customIngGrams)),
        calories: Math.max(0, Math.round(customIngCalories)),
        protein_g: Math.max(0, Math.round(customIngProtein * 10) / 10),
        fat_g: Math.max(0, Math.round(customIngFat * 10) / 10),
        carbs_g: Math.max(0, Math.round(customIngCarbs * 10) / 10),
        fiber_g: Math.max(0, Math.round(customIngFiber * 10) / 10),
      },
    ]);
    setCustomIngName("");
    setShowCustomIngForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter a recipe name.");
      return;
    }
    if (ingredients.length === 0) {
      setError("Add at least one ingredient to calculate macros.");
      return;
    }

    setSaving(true);
    try {
      const cleanedInstructions = instructions
        .map((s) => s.trim())
        .filter(Boolean);

      const recipe: Recipe = {
        id: initialRecipe?.id ?? generateUuid(),
        name: name.trim(),
        description:
          description.trim() ||
          `Homemade ${name.trim()} calculated at ${perServing.calories} kcal per serving.`,
        imageUrl,
        servings: Math.max(1, Math.round(servings)),
        prepMinutes: Math.max(1, Math.round(prepMinutes)),
        mealType,
        ingredients,
        instructions: cleanedInstructions,
        source: "custom",
        createdAt: initialRecipe?.createdAt ?? new Date().toISOString(),
      };
      await onSave(recipe);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save custom recipe."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Recipe Builder"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200/80"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {initialRecipe ? "Edit Custom Recipe" : "Custom Recipe Builder"}
            </h2>
            <p className="text-xs text-slate-500">
              Combine ingredients to calculate macros per serving and save to
              your catalog
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe builder"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Live Per-Serving Macro Calculator Strip */}
          <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200/80 p-4 space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-emerald-900">
                Per Serving ({perServing.gramsPerServing}g)
              </span>
              <span className="text-emerald-800 tabular-nums">
                Total yield: {perServing.totalGrams}g across {servings}{" "}
                {servings === 1 ? "serving" : "servings"}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2 text-xs tabular-nums">
              <div>
                <p className="text-slate-500">Calories</p>
                <p className="text-sm font-bold text-slate-900">
                  {perServing.calories} kcal
                </p>
              </div>
              <div>
                <p className="text-slate-500">Protein</p>
                <p className="text-sm font-bold text-blue-700">
                  {perServing.protein_g}g
                </p>
              </div>
              <div>
                <p className="text-slate-500">Fats</p>
                <p className="text-sm font-bold text-rose-700">
                  {perServing.fat_g}g
                </p>
              </div>
              <div>
                <p className="text-slate-500">Carbs</p>
                <p className="text-sm font-bold text-amber-700">
                  {perServing.carbs_g}g
                </p>
              </div>
              <div>
                <p className="text-slate-500">Fiber</p>
                <p className="text-sm font-bold text-emerald-700">
                  {perServing.fiber_g}g
                </p>
              </div>
            </div>
          </div>

          {/* Basic Info + Optional Photo */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start">
            <div className="sm:col-span-2 space-y-3">
              <div>
                <label
                  htmlFor="recipe-name"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Recipe Name
                </label>
                <input
                  id="recipe-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., High-Protein Chicken Adobo"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label
                  htmlFor="recipe-desc"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Description
                </label>
                <textarea
                  id="recipe-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short note on ingredients, flavor, or serving style..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1">
                Photo (optional)
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full aspect-[4/3] rounded-2xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 overflow-hidden flex flex-col items-center justify-center gap-1.5 text-slate-500 transition-colors"
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Recipe preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <ImagePlus className="w-5 h-5 text-slate-400" />
                    <span className="text-xs font-medium">Upload Photo</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Servings, Prep Time, Meal Slot */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="recipe-servings"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Servings
              </label>
              <input
                id="recipe-servings"
                type="number"
                min={1}
                max={24}
                value={servings}
                onChange={(e) =>
                  setServings(Math.max(1, parseInt(e.target.value, 10) || 1))
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-prep"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Prep (min)
              </label>
              <input
                id="recipe-prep"
                type="number"
                min={1}
                max={240}
                value={prepMinutes}
                onChange={(e) =>
                  setPrepMinutes(
                    Math.max(1, parseInt(e.target.value, 10) || 10)
                  )
                }
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="recipe-meal-type"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Meal Slot
              </label>
              <select
                id="recipe-meal-type"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900"
              >
                <option value="breakfast">Breakfast</option>
                <option value="lunch">Lunch</option>
                <option value="dinner">Dinner</option>
                <option value="snacks">Snacks</option>
              </select>
            </div>
          </div>

          {/* Ingredient Picker */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Ingredients ({ingredients.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomIngForm((prev) => !prev)}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                {showCustomIngForm ? "Cancel Custom" : "+ Custom Ingredient"}
              </button>
            </div>

            {showCustomIngForm && (
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={customIngName}
                    onChange={(e) => setCustomIngName(e.target.value)}
                    placeholder="Ingredient name"
                    aria-label="Custom ingredient name"
                    className="col-span-2 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={customIngGrams}
                    onChange={(e) =>
                      setCustomIngGrams(Number(e.target.value) || 0)
                    }
                    placeholder="Grams"
                    aria-label="Custom ingredient grams"
                    className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
                  />
                </div>
                <div className="grid grid-cols-5 gap-2">
                  <label className="text-[11px] text-slate-500">
                    kcal
                    <input
                      type="number"
                      min={0}
                      value={customIngCalories}
                      onChange={(e) =>
                        setCustomIngCalories(Number(e.target.value) || 0)
                      }
                      className="mt-0.5 w-full min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs tabular-nums text-slate-900"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    P (g)
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={customIngProtein}
                      onChange={(e) =>
                        setCustomIngProtein(Number(e.target.value) || 0)
                      }
                      className="mt-0.5 w-full min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs tabular-nums text-slate-900"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    F (g)
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={customIngFat}
                      onChange={(e) =>
                        setCustomIngFat(Number(e.target.value) || 0)
                      }
                      className="mt-0.5 w-full min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs tabular-nums text-slate-900"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    C (g)
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={customIngCarbs}
                      onChange={(e) =>
                        setCustomIngCarbs(Number(e.target.value) || 0)
                      }
                      className="mt-0.5 w-full min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs tabular-nums text-slate-900"
                    />
                  </label>
                  <label className="text-[11px] text-slate-500">
                    Fiber (g)
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={customIngFiber}
                      onChange={(e) =>
                        setCustomIngFiber(Number(e.target.value) || 0)
                      }
                      className="mt-0.5 w-full min-h-[38px] px-2 rounded-lg border border-slate-200 bg-white text-xs tabular-nums text-slate-900"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomIngredient}
                  className="min-h-[38px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Add to Recipe
                </button>
              </div>
            )}

            {/* Quick Filipino Ingredient Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={ingredientSearch}
                onChange={(e) => setIngredientSearch(e.target.value)}
                placeholder="Search Pinoy ingredients (chicken, rice, bangus, kangkong, toyo...)"
                aria-label="Search ingredients to add"
                className="w-full min-h-[42px] pl-10 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredDbIngredients.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAddDbIngredient(item)}
                  className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 text-xs font-medium text-slate-700 hover:text-emerald-800 inline-flex items-center gap-1 transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>{item.name}</span>
                </button>
              ))}
            </div>

            {/* Added Ingredients List */}
            {ingredients.length > 0 && (
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-3.5">
                {ingredients.map((ing) => (
                  <li
                    key={ing.id}
                    className="py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {ing.name}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {ing.calories} kcal · {ing.protein_g} P · {ing.fat_g} F ·{" "}
                        {ing.carbs_g} C · {ing.fiber_g} Fiber
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={ing.grams}
                        onChange={(e) =>
                          handleUpdateIngredientGrams(
                            ing.id,
                            Number(e.target.value) || 0
                          )
                        }
                        aria-label={`${ing.name} grams`}
                        className="w-16 min-h-[36px] px-2 rounded-lg border border-slate-200 text-xs text-right tabular-nums"
                      />
                      <span className="text-xs text-slate-500">g</span>
                      <button
                        type="button"
                        onClick={() =>
                          setIngredients((prev) =>
                            prev.filter((item) => item.id !== ing.id)
                          )
                        }
                        aria-label={`Remove ${ing.name}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Instructions Builder */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Instructions</h3>
              <button
                type="button"
                onClick={() => setInstructions((prev) => [...prev, ""])}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
              >
                + Add Step
              </button>
            </div>

            <div className="space-y-2">
              {instructions.map((step, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-6 text-xs font-bold text-slate-400 tabular-nums text-right shrink-0">
                    {index + 1}.
                  </span>
                  <input
                    type="text"
                    value={step}
                    onChange={(e) =>
                      setInstructions((prev) =>
                        prev.map((s, i) => (i === index ? e.target.value : s))
                      )
                    }
                    placeholder={`Step ${index + 1}`}
                    aria-label={`Instruction step ${index + 1}`}
                    className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  {instructions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setInstructions((prev) =>
                          prev.filter((_, i) => i !== index)
                        )
                      }
                      aria-label={`Remove step ${index + 1}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-white pb-safe flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[46px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-semibold transition-colors"
          >
            {saving ? "Saving..." : "Save to My Recipes & Catalog"}
          </button>
        </div>
      </form>
    </div>
  );
}
