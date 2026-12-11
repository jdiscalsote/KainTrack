import { useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { calculateRecipeNutrition } from "../../data/pinoyRecipes";
import type { Recipe } from "../../types/nutrition";

interface RecipeCardProps {
  recipe: Recipe;
  onSelect: (recipe: Recipe) => void;
}

export function RecipeCard({ recipe, onSelect }: RecipeCardProps) {
  const [imgError, setImgError] = useState(false);
  const nutrition = calculateRecipeNutrition(
    recipe.ingredients,
    recipe.servings
  );

  const showImage = Boolean(recipe.imageUrl) && !imgError;

  return (
    <button
      type="button"
      onClick={() => onSelect(recipe)}
      className="group w-full bg-white rounded-3xl border border-slate-200/80 hover:border-emerald-300 overflow-hidden text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 flex flex-col"
    >
      {/* Image */}
      <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden relative">
        {showImage ? (
          <img
            src={recipe.imageUrl ?? undefined}
            alt={recipe.name}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-50 via-slate-50 to-slate-100 flex flex-col items-center justify-center gap-2 p-4 text-center">
            <span className="w-11 h-11 rounded-2xl bg-white border border-slate-200/80 flex items-center justify-center text-emerald-700">
              <UtensilsCrossed className="w-5 h-5" />
            </span>
            <span className="text-xs font-medium text-slate-500 line-clamp-1">
              {recipe.name}
            </span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-2 w-full">
        <div>
          <h3 className="text-base font-bold text-slate-900 line-clamp-1 group-hover:text-emerald-800 transition-colors">
            {recipe.name}
          </h3>
          <p className="text-sm font-bold text-emerald-700 tabular-nums mt-0.5">
            {nutrition.calories} kcal
          </p>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-2 border-t border-slate-100 text-xs tabular-nums text-slate-700">
          <span className="font-semibold text-blue-700 truncate">
            {nutrition.protein_g} P
          </span>
          <span className="font-semibold text-rose-700 truncate">
            {nutrition.fat_g} F
          </span>
          <span className="font-semibold text-amber-700 truncate">
            {nutrition.carbs_g} C
          </span>
          <span className="font-semibold text-emerald-700 truncate">
            {nutrition.fiber_g} Fiber
          </span>
        </div>
      </div>
    </button>
  );
}
