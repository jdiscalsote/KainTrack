import { useState } from "react";
import {
  ArrowLeft,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { calculateRecipeNutrition } from "../../data/pinoyRecipes";
import type { MealType, ParsedFoodItem, Recipe } from "../../types/nutrition";

interface RecipeDetailsPageProps {
  recipe: Recipe;
  onBack: () => void;
  onLogRecipe: (item: ParsedFoodItem, mealType: MealType) => void;
  onEditRecipe?: (recipe: Recipe) => void;
  onDeleteRecipe?: (recipeId: string) => void;
}

export function RecipeDetailsPage({
  recipe,
  onBack,
  onLogRecipe,
  onEditRecipe,
  onDeleteRecipe,
}: RecipeDetailsPageProps) {
  const [imgError, setImgError] = useState(false);
  const nutrition = calculateRecipeNutrition(
    recipe.ingredients,
    recipe.servings
  );

  const showImage = Boolean(recipe.imageUrl) && !imgError;

  const handleLogServing = () => {
    onLogRecipe(
      {
        name: recipe.name,
        portion: `1 serving (${nutrition.gramsPerServing}g)`,
        calories: nutrition.calories,
        protein_g: nutrition.protein_g,
        carbs_g: nutrition.carbs_g,
        fat_g: nutrition.fat_g,
      },
      recipe.mealType
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3 -ml-2 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Diet</span>
        </button>

        <div className="flex items-center gap-2">
          {recipe.source === "custom" && onEditRecipe && (
            <button
              type="button"
              onClick={() => onEditRecipe(recipe)}
              aria-label="Edit recipe"
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}
          {recipe.source === "custom" && onDeleteRecipe && (
            <button
              type="button"
              onClick={() => onDeleteRecipe(recipe.id)}
              aria-label="Delete recipe"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-rose-600 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleLogServing}
            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Log 1 Serving</span>
          </button>
        </div>
      </div>

      {/* Large Image */}
      <div className="w-full aspect-[16/10] sm:aspect-[16/9] rounded-3xl overflow-hidden bg-slate-100 border border-slate-200/80">
        {showImage ? (
          <img
            src={recipe.imageUrl ?? undefined}
            alt={recipe.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100 flex flex-col items-center justify-center gap-3 p-6 text-center">
            <span className="w-14 h-14 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-center text-emerald-700">
              <UtensilsCrossed className="w-7 h-7" />
            </span>
            <p className="text-sm font-semibold text-slate-600">
              {recipe.name}
            </p>
          </div>
        )}
      </div>

      {/* Name & Description */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-3">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {recipe.source === "kain_kitchen" ? "Kain Kitchen" : "My Recipe"}{" "}
            <span aria-hidden="true">·</span> {recipe.servings}{" "}
            {recipe.servings === 1 ? "serving" : "servings"}{" "}
            <span aria-hidden="true">·</span> {recipe.prepMinutes} min
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {recipe.name}
          </h1>
        </div>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
          {recipe.description}
        </p>
      </section>

      {/* Details (Per-Serving Macros & Yield) */}
      <section
        aria-label="Recipe nutrition details"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Details</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            Per serving ({nutrition.gramsPerServing}g)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Calories</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {nutrition.calories} kcal
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Protein</p>
            <p className="text-lg font-bold text-blue-700 mt-0.5">
              {nutrition.protein_g}g
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Fats</p>
            <p className="text-lg font-bold text-rose-700 mt-0.5">
              {nutrition.fat_g}g
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5">
            <p className="text-xs text-slate-500">Carbs</p>
            <p className="text-lg font-bold text-amber-700 mt-0.5">
              {nutrition.carbs_g}g
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3.5 col-span-2 sm:col-span-1">
            <p className="text-xs text-slate-500">Fiber</p>
            <p className="text-lg font-bold text-emerald-700 mt-0.5">
              {nutrition.fiber_g}g
            </p>
          </div>
        </div>
      </section>

      {/* Ingredients with Total Grams */}
      <section
        aria-label="Ingredients"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">Ingredients</h2>
          <span className="text-xs font-semibold text-emerald-700 tabular-nums">
            Total {nutrition.totalGrams}g
          </span>
        </div>

        <ul className="divide-y divide-slate-100">
          {recipe.ingredients.map((ing) => (
            <li
              key={ing.id}
              className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm"
            >
              <span className="font-medium text-slate-800">{ing.name}</span>
              <span className="text-xs text-slate-500 tabular-nums shrink-0">
                <strong className="text-slate-900 font-semibold">
                  {ing.grams}g
                </strong>{" "}
                · {ing.calories} kcal
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Instructions (Numbered List) */}
      <section
        aria-label="Cooking instructions"
        className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900">Instructions</h2>
        {recipe.instructions.length === 0 ? (
          <p className="text-xs text-slate-500">
            No cooking instructions listed for this recipe.
          </p>
        ) : (
          <ol className="space-y-3">
            {recipe.instructions.map((step, index) => (
              <li
                key={`${index}-${step.slice(0, 12)}`}
                className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed"
              >
                <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
