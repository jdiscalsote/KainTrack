export type MealType = "breakfast" | "lunch" | "dinner" | "snacks";

export type BiologicalSex = "male" | "female";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type FitnessGoal = "lose_weight" | "maintain" | "build_muscle";

export interface UserProfile {
  user_id: string;
  full_name: string;
  avatar_url: string | null;
  sex: BiologicalSex | null;
  age: number | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  activity_level: ActivityLevel | null;
  goal: FitnessGoal | null;
  daily_calorie_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fat_goal_g: number;
  water_goal_ml: number;
  onboarding_completed: boolean;
}

export interface DailyTargets {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  water_ml: number;
}

export interface FoodEntry {
  id: string;
  mealType: MealType;
  name: string;
  portion: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source: "manual" | "ai_scan" | "ai_text";
  createdAt: string;
}

export type NewFoodEntry = Omit<FoodEntry, "id" | "createdAt">;

export interface WeightEntry {
  dateKey: string;
  weightKg: number;
  updatedAt: string;
}

export interface DailyActivity {
  dateKey: string;
  moveKcal: number;
  moveGoalKcal: number;
  exerciseMin: number;
  exerciseGoalMin: number;
  steps: number;
  stepsGoal: number;
}

export interface DailyLog {
  dateKey: string;
  entries: FoodEntry[];
  waterMl: number;
  weightKg: number | null;
}

export interface ParsedFoodItem {
  name: string;
  portion: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MealAnalysisResponse {
  sourceType: "meal" | "nutrition_label";
  dishSummary: string;
  suggestedMealType: MealType;
  items: ParsedFoodItem[];
}

export interface RecipeIngredient {
  id: string;
  name: string;
  grams: number;
  calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
}

export interface RecipeNutritionSummary {
  totalGrams: number;
  gramsPerServing: number;
  calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  imageUrl?: string | null;
  servings: number;
  prepMinutes: number;
  mealType: MealType;
  ingredients: RecipeIngredient[];
  instructions: string[];
  source: "kain_kitchen" | "custom";
  createdAt: string;
}

export interface IngredientPer100g {
  id: string;
  name: string;
  category: string;
  defaultGrams: number;
  calories: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  fiber_g: number;
}
