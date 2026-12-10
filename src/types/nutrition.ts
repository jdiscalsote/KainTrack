export type MealType = "breakfast" | "lunch" | "dinner" | "snacks";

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

export type CompareGoal = "high_protein" | "calorie_deficit";

export interface CompareOptionSummary {
  name: string;
  serving: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  proteinPer100Cal: number;
}

export interface CompareResult {
  winner: "A" | "B" | "tie";
  verdictTitle: string;
  reasoning: string;
  tip: string;
  optionA: CompareOptionSummary;
  optionB: CompareOptionSummary;
}
