import { useEffect, useMemo, useState } from "react";
import { Heart, Plus, Search, X } from "lucide-react";
import { storageService } from "../services/storageService";
import type { MealType, ParsedFoodItem } from "../types/nutrition";
import { suggestMealTypeByTime } from "../utils/dateUtils";

export interface CatalogFoodItem extends ParsedFoodItem {
  id: string;
  category: string;
  defaultMealType?: MealType;
}

const PINOY_FOOD_CATALOG: CatalogFoodItem[] = [
  {
    id: "cat-rice-white",
    name: "Steamed White Rice",
    portion: "1 cup (158g)",
    calories: 205,
    protein_g: 4.3,
    carbs_g: 44.5,
    fat_g: 0.4,
    category: "Rice & Staples",
  },
  {
    id: "cat-rice-garlic",
    name: "Garlic Rice (Sinangag)",
    portion: "1 cup (160g)",
    calories: 240,
    protein_g: 4.5,
    carbs_g: 44,
    fat_g: 5,
    category: "Rice & Staples",
    defaultMealType: "breakfast",
  },
  {
    id: "cat-pandesal",
    name: "Pandesal",
    portion: "2 pcs (80g)",
    calories: 220,
    protein_g: 6.5,
    carbs_g: 41,
    fat_g: 3,
    category: "Breakfast",
    defaultMealType: "breakfast",
  },
  {
    id: "cat-egg-boiled",
    name: "Hard-Boiled Egg",
    portion: "2 large eggs (100g)",
    calories: 155,
    protein_g: 12.6,
    carbs_g: 1.1,
    fat_g: 10.6,
    category: "Breakfast",
    defaultMealType: "breakfast",
  },
  {
    id: "cat-taho",
    name: "Taho (Classic Soft Tofu)",
    portion: "1 small cup (200g)",
    calories: 175,
    protein_g: 8,
    carbs_g: 31,
    fat_g: 2.5,
    category: "Snacks",
    defaultMealType: "snacks",
  },
  {
    id: "cat-adobo-chicken",
    name: "Chicken Adobo",
    portion: "1 serving (170g)",
    calories: 295,
    protein_g: 26,
    carbs_g: 6,
    fat_g: 18,
    category: "Ulam",
    defaultMealType: "lunch",
  },
  {
    id: "cat-sinigang-pork",
    name: "Pork Sinigang (with Broth & Veggies)",
    portion: "1 bowl (320g)",
    calories: 280,
    protein_g: 21,
    carbs_g: 12,
    fat_g: 16,
    category: "Ulam",
    defaultMealType: "lunch",
  },
  {
    id: "cat-bangus-fried",
    name: "Fried Boneless Bangus",
    portion: "1 medium fillet (150g)",
    calories: 310,
    protein_g: 29,
    carbs_g: 2,
    fat_g: 20,
    category: "Ulam",
    defaultMealType: "lunch",
  },
  {
    id: "cat-inasal",
    name: "Grilled Chicken Inasal (Pecho)",
    portion: "1 breast quarter (180g)",
    calories: 285,
    protein_g: 34,
    carbs_g: 4,
    fat_g: 14,
    category: "Ulam",
    defaultMealType: "dinner",
  },
  {
    id: "cat-tapa",
    name: "Beef Tapa",
    portion: "1 serving (120g)",
    calories: 255,
    protein_g: 24,
    carbs_g: 7,
    fat_g: 14,
    category: "Breakfast",
    defaultMealType: "breakfast",
  },
  {
    id: "cat-tortang-talong",
    name: "Tortang Talong (Eggplant Omelet)",
    portion: "1 medium piece (160g)",
    calories: 195,
    protein_g: 9.5,
    carbs_g: 10,
    fat_g: 13,
    category: "Ulam",
    defaultMealType: "lunch",
  },
  {
    id: "cat-monggo",
    name: "Ginisang Monggo",
    portion: "1 bowl (240g)",
    calories: 210,
    protein_g: 12,
    carbs_g: 28,
    fat_g: 5.5,
    category: "Ulam",
    defaultMealType: "lunch",
  },
  {
    id: "cat-sisig-tofu",
    name: "Sizzling Tofu Sisig",
    portion: "1 serving (160g)",
    calories: 230,
    protein_g: 14,
    carbs_g: 10,
    fat_g: 15,
    category: "Ulam",
    defaultMealType: "dinner",
  },
  {
    id: "cat-tinola",
    name: "Chicken Tinola",
    portion: "1 bowl (300g)",
    calories: 215,
    protein_g: 24,
    carbs_g: 8,
    fat_g: 9,
    category: "Ulam",
    defaultMealType: "dinner",
  },
  {
    id: "cat-saba",
    name: "Boiled Saba Banana",
    portion: "2 medium pcs (140g)",
    calories: 155,
    protein_g: 1.8,
    carbs_g: 38,
    fat_g: 0.5,
    category: "Snacks",
    defaultMealType: "snacks",
  },
  {
    id: "cat-oatmeal",
    name: "Rolled Oats (Cooked)",
    portion: "1 bowl (230g)",
    calories: 165,
    protein_g: 6,
    carbs_g: 28,
    fat_g: 3.2,
    category: "Breakfast",
    defaultMealType: "breakfast",
  },
  {
    id: "cat-chicken-breast",
    name: "Grilled Chicken Breast",
    portion: "150g cooked",
    calories: 245,
    protein_g: 45,
    carbs_g: 0,
    fat_g: 5.5,
    category: "High Protein",
  },
  {
    id: "cat-whey",
    name: "Whey Protein Shake (Water)",
    portion: "1 scoop (32g)",
    calories: 125,
    protein_g: 24,
    carbs_g: 3,
    fat_g: 1.5,
    category: "High Protein",
    defaultMealType: "snacks",
  },
  {
    id: "cat-coffee-black",
    name: "Brewed Barako / Black Coffee",
    portion: "1 mug (250ml)",
    calories: 5,
    protein_g: 0.3,
    carbs_g: 0.5,
    fat_g: 0,
    category: "Drinks",
    defaultMealType: "breakfast",
  },
];

interface QuickFoodCatalogModalProps {
  initialTab: "browse" | "saved";
  recentItems: CatalogFoodItem[];
  onSelectFood: (item: ParsedFoodItem, mealType: MealType) => void;
  onClose: () => void;
}

export function QuickFoodCatalogModal({
  initialTab,
  recentItems,
  onSelectFood,
  onClose,
}: QuickFoodCatalogModalProps) {
  const [tab, setTab] = useState<"browse" | "saved">(initialTab);
  const [query, setQuery] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  useEffect(() => {
    void storageService.getFavoriteFoodIds().then(setFavoriteIds);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const toggleFavorite = (id: string) => {
    void storageService.toggleFavoriteFoodId(id).then(setFavoriteIds);
  };

  const combinedCatalog = useMemo(() => {
    const seenNames = new Set<string>();
    const merged: CatalogFoodItem[] = [];
    for (const item of [...recentItems, ...PINOY_FOOD_CATALOG]) {
      const normalized = item.name.trim().toLowerCase();
      if (!normalized || seenNames.has(normalized)) continue;
      seenNames.add(normalized);
      merged.push(item);
    }
    return merged;
  }, [recentItems]);

  const displayedItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const base =
      tab === "saved"
        ? combinedCatalog.filter(
            (item) =>
              favoriteIds.includes(item.id) ||
              item.category === "Recently Logged" ||
              item.category === "My Recipes"
          )
        : combinedCatalog;

    if (!normalizedQuery) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery) ||
        item.portion.toLowerCase().includes(normalizedQuery)
    );
  }, [tab, query, combinedCatalog, favoriteIds]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={tab === "saved" ? "Saved & recent foods" : "Browse foods"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl max-h-[86vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200/80">
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold font-display text-slate-900">
                {tab === "saved" ? "Saved & Recent" : "Browse Foods"}
              </h2>
              <p className="text-xs text-slate-500">
                Tap any food to adjust portion and add to today
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close food browser"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Switch + Search */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTab("browse")}
              className={`flex-1 min-h-[38px] text-xs font-semibold rounded-lg transition-colors ${
                tab === "browse"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Browse Catalog
            </button>
            <button
              type="button"
              onClick={() => setTab("saved")}
              className={`flex-1 min-h-[38px] text-xs font-semibold rounded-lg transition-colors ${
                tab === "saved"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Saved &amp; Recent
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search rice, adobo, bangus, eggs..."
              aria-label="Search foods"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-5 pb-safe">
          {displayedItems.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-700">
                No matching foods found
              </p>
              <p className="text-xs text-slate-500">
                Try another keyword or switch to Browse Catalog.
              </p>
            </div>
          ) : (
            displayedItems.map((item) => {
              const isFav = favoriteIds.includes(item.id);
              return (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onSelectFood(
                        {
                          name: item.name,
                          portion: item.portion,
                          calories: item.calories,
                          protein_g: item.protein_g,
                          carbs_g: item.carbs_g,
                          fat_g: item.fat_g,
                        },
                        item.defaultMealType ?? suggestMealTypeByTime()
                      )
                    }
                    className="flex-1 min-w-0 text-left py-1 rounded-xl hover:bg-slate-50/80 transition-colors"
                  >
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums truncate mt-0.5">
                      {item.portion} ·{" "}
                      <strong className="text-slate-700">
                        {item.calories} kcal
                      </strong>{" "}
                      · {item.protein_g}g P · {item.carbs_g}g C · {item.fat_g}g F
                    </p>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
                      aria-label={
                        isFav
                          ? `Remove ${item.name} from saved`
                          : `Save ${item.name}`
                      }
                      className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                        isFav
                          ? "text-rose-500 hover:bg-rose-50"
                          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? "fill-current" : ""}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectFood(
                          {
                            name: item.name,
                            portion: item.portion,
                            calories: item.calories,
                            protein_g: item.protein_g,
                            carbs_g: item.carbs_g,
                            fat_g: item.fat_g,
                          },
                          item.defaultMealType ?? suggestMealTypeByTime()
                        )
                      }
                      aria-label={`Log ${item.name}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
