import {
  KAIN_KITCHEN_RECIPES,
  KAIN_RECIPE_IMAGES,
} from "../data/pinoyRecipes";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type {
  DailyActivity,
  DailyLog,
  DailyTargets,
  FoodEntry,
  MealType,
  NewFoodEntry,
  Recipe,
  RecipeIngredient,
  WeightEntry,
} from "../types/nutrition";

export type SyncStatus = "local" | "synced" | "syncing" | "offline" | "error";

export interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastError: string | null;
  lastSyncedAt: string | null;
}

/**
 * Storage abstraction interface backed by Supabase PostgreSQL + Auth
 * with write-through optimistic local cache and offline retry queue.
 */
export interface IStorageService {
  setActiveUser(userId: string | null): void;
  getSyncState(): SyncState;
  subscribeSync(listener: (state: SyncState) => void): () => void;
  subscribeData(listener: () => void): () => void;
  syncPendingMutations(): Promise<void>;
  refreshCloudData(dateKeys: string[]): Promise<void>;
  syncRecipes(): Promise<void>;
  getTargets(): Promise<DailyTargets>;
  saveTargets(targets: DailyTargets): Promise<DailyTargets>;
  getDailyLog(dateKey: string): Promise<DailyLog>;
  addMealEntries(dateKey: string, entries: NewFoodEntry[]): Promise<DailyLog>;
  updateMealEntry(dateKey: string, entry: FoodEntry): Promise<DailyLog>;
  deleteMealEntry(dateKey: string, entryId: string): Promise<DailyLog>;
  adjustWater(dateKey: string, deltaMl: number): Promise<DailyLog>;
  logWeight(dateKey: string, weightKg: number): Promise<DailyLog>;
  getRecentWeightEntries(limit?: number): Promise<WeightEntry[]>;
  getDateRangeCalorieTotals(dateKeys: string[]): Promise<Record<string, number>>;
  getDateRangeLogs(dateKeys: string[]): Promise<DailyLog[]>;
  getActivity(dateKey: string): Promise<DailyActivity>;
  saveActivity(activity: DailyActivity): Promise<DailyActivity>;
  getKainRecipes(): Promise<Recipe[]>;
  getCustomRecipes(): Promise<Recipe[]>;
  saveCustomRecipe(recipe: Recipe): Promise<Recipe>;
  deleteCustomRecipe(recipeId: string): Promise<void>;
  getFavoriteFoodIds(): Promise<string[]>;
  toggleFavoriteFoodId(foodKey: string): Promise<string[]>;
  clearDay(dateKey: string): Promise<DailyLog>;
}

export const DEFAULT_TARGETS: DailyTargets = {
  calories: 2000,
  protein_g: 140,
  carbs_g: 220,
  fat_g: 65,
  water_ml: 2500,
};

type PendingOp =
  | {
      id: string;
      kind: "insert_foods";
      rows: Array<{
        id: string;
        user_id: string;
        logged_date: string;
        meal_type: MealType;
        food_name: string;
        portion_description: string;
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
        source_type: "manual" | "ai_scan" | "ai_text";
        created_at: string;
      }>;
    }
  | {
      id: string;
      kind: "update_food";
      row: {
        id: string;
        user_id: string;
        meal_type: MealType;
        food_name: string;
        portion_description: string;
        calories: number;
        protein_g: number;
        carbs_g: number;
        fat_g: number;
      };
    }
  | {
      id: string;
      kind: "delete_food";
      foodId: string;
      userId: string;
    }
  | {
      id: string;
      kind: "upsert_water";
      userId: string;
      loggedDate: string;
      amountMl: number;
    }
  | {
      id: string;
      kind: "upsert_profile";
      userId: string;
      patch: {
        daily_calorie_goal?: number;
        protein_goal_g?: number;
        carbs_goal_g?: number;
        fat_goal_g?: number;
        water_goal_ml?: number;
        current_weight_kg?: number;
      };
    }
  | {
      id: string;
      kind: "upsert_recipe";
      row: {
        id: string;
        user_id: string;
        name: string;
        description: string;
        image_url: string | null;
        servings: number;
        prep_minutes: number;
        meal_type: MealType;
        ingredients: RecipeIngredient[];
        instructions: string[];
        created_at: string;
      };
    }
  | {
      id: string;
      kind: "delete_recipe";
      recipeId: string;
      userId: string;
    }
  | {
      id: string;
      kind: "upsert_activity";
      row: {
        user_id: string;
        logged_date: string;
        move_kcal: number;
        move_goal_kcal: number;
        exercise_min: number;
        exercise_goal_min: number;
        steps: number;
        steps_goal: number;
      };
    }
  | {
      id: string;
      kind: "upsert_weight";
      userId: string;
      loggedDate: string;
      weightKg: number;
    }
  | {
      id: string;
      kind: "add_favorite";
      userId: string;
      foodKey: string;
    }
  | {
      id: string;
      kind: "remove_favorite";
      userId: string;
      foodKey: string;
    };

interface ProfileRow {
  user_id: string;
  daily_calorie_goal: number;
  protein_goal_g: number;
  carbs_goal_g: number;
  fat_goal_g: number;
  water_goal_ml?: number;
  current_weight_kg: number | null;
}

interface FoodLogRow {
  id: string;
  user_id: string;
  logged_date: string;
  meal_type: MealType;
  food_name: string;
  portion_description: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source_type: "manual" | "ai_scan" | "ai_text";
  created_at: string;
}

interface WaterLogRow {
  id: string;
  user_id: string;
  logged_date: string;
  amount_ml: number;
}

interface CustomRecipeRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  image_url: string | null;
  servings: number;
  prep_minutes: number;
  meal_type: MealType;
  ingredients: RecipeIngredient[];
  instructions: string[];
  created_at: string;
}

interface ActivityLogRow {
  user_id: string;
  logged_date: string;
  move_kcal: number;
  move_goal_kcal: number;
  exercise_min: number;
  exercise_goal_min: number;
  steps: number;
  steps_goal: number;
}

interface WeightLogRow {
  user_id: string;
  logged_date: string;
  weight_kg: number;
  updated_at: string;
}

interface FavoriteFoodRow {
  user_id: string;
  food_key: string;
}

interface KainRecipeRow {
  slug: string;
  name: string;
  description: string;
  image_url: string | null;
  servings: number;
  prep_minutes: number;
  meal_type: MealType;
  ingredients: RecipeIngredient[];
  instructions: string[];
  created_at: string;
}

const DEFAULT_FAVORITE_FOOD_IDS = [
  "cat-rice-white",
  "cat-adobo-chicken",
  "cat-bangus-fried",
];

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function isMissingTableError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("schema cache") ||
    lower.includes("does not exist") ||
    lower.includes("could not find the table")
  );
}

function dataUrlToBlob(dataUrl: string): { blob: Blob; ext: string } | null {
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1];
  const base64 = match[2];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const ext = mimeType.includes("png")
    ? "png"
    : mimeType.includes("webp")
      ? "webp"
      : "jpg";
  return { blob: new Blob([bytes], { type: mimeType }), ext };
}

async function uploadRecipeImageToStorage(
  userId: string,
  recipeId: string,
  imageUrl: string | null
): Promise<string | null> {
  if (!imageUrl || !imageUrl.startsWith("data:image/") || !supabase) {
    return imageUrl;
  }
  const decoded = dataUrlToBlob(imageUrl);
  if (!decoded) return imageUrl;

  const objectPath = `${userId}/${recipeId}.${decoded.ext}`;
  const { error } = await supabase.storage
    .from("recipe-images")
    .upload(objectPath, decoded.blob, {
      upsert: true,
      contentType: decoded.blob.type,
    });

  if (error) {
    // Gracefully keep compressed data URL if storage bucket isn't created yet
    return imageUrl;
  }

  const { data } = supabase.storage
    .from("recipe-images")
    .getPublicUrl(objectPath);
  return data.publicUrl ? `${data.publicUrl}?v=${Date.now()}` : imageUrl;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

class SupabaseStorageService implements IStorageService {
  private userId: string | null = null;
  private syncListeners = new Set<(state: SyncState) => void>();
  private dataListeners = new Set<() => void>();
  private syncState: SyncState = {
    status: "local",
    pendingCount: 0,
    lastError: null,
    lastSyncedAt: null,
  };
  private isFlushing = false;
  private isRefreshing = false;

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => {
        void this.syncPendingMutations();
      });
      window.addEventListener("offline", () => {
        this.updateSyncState({
          status: this.isCloudReady() ? "offline" : "local",
        });
      });
    }
  }

  private getScope(): string {
    return this.userId ?? "local";
  }

  private keys() {
    const scope = this.getScope();
    return {
      TARGETS: `kaintrack:v2:${scope}:targets`,
      LOGS: `kaintrack:v2:${scope}:daily_logs`,
      WEIGHTS: `kaintrack:v2:${scope}:weights`,
      ACTIVITY: `kaintrack:v2:${scope}:activity`,
      RECIPES: `kaintrack:v2:${scope}:custom_recipes`,
      KAIN_RECIPES: "kaintrack:v2:kain_recipes",
      FAVORITES: `kaintrack:v2:${scope}:favorite_foods`,
      QUEUE: `kaintrack:v2:${scope}:pending_ops`,
    };
  }

  private isCloudReady(): boolean {
    return Boolean(isSupabaseConfigured && supabase && this.userId);
  }

  private isOnline(): boolean {
    return typeof navigator === "undefined" ? true : navigator.onLine;
  }

  private updateSyncState(partial: Partial<SyncState>): void {
    this.syncState = { ...this.syncState, ...partial };
    for (const listener of this.syncListeners) {
      listener(this.syncState);
    }
  }

  private notifyDataChanged(): void {
    for (const listener of this.dataListeners) {
      listener();
    }
  }

  setActiveUser(userId: string | null): void {
    this.userId = userId;
    const queue = this.readQueue();
    if (!this.isCloudReady()) {
      this.updateSyncState({
        status: "local",
        pendingCount: 0,
        lastError: null,
        lastSyncedAt: null,
      });
      return;
    }
    this.updateSyncState({
      status: this.isOnline() ? "synced" : "offline",
      pendingCount: queue.length,
      lastError: null,
    });
    if (queue.length > 0 && this.isOnline()) {
      void this.syncPendingMutations();
    }
  }

  getSyncState(): SyncState {
    return this.syncState;
  }

  subscribeSync(listener: (state: SyncState) => void): () => void {
    this.syncListeners.add(listener);
    listener(this.syncState);
    return () => {
      this.syncListeners.delete(listener);
    };
  }

  subscribeData(listener: () => void): () => void {
    this.dataListeners.add(listener);
    return () => {
      this.dataListeners.delete(listener);
    };
  }

  private readAllLogs(): Record<string, DailyLog> {
    return safeReadJson<Record<string, DailyLog>>(this.keys().LOGS, {});
  }

  private writeAllLogs(logs: Record<string, DailyLog>): void {
    safeWriteJson(this.keys().LOGS, logs);
  }

  private readAllWeights(): Record<string, WeightEntry> {
    return safeReadJson<Record<string, WeightEntry>>(this.keys().WEIGHTS, {});
  }

  private writeAllWeights(weights: Record<string, WeightEntry>): void {
    safeWriteJson(this.keys().WEIGHTS, weights);
  }

  private readQueue(): PendingOp[] {
    return safeReadJson<PendingOp[]>(this.keys().QUEUE, []);
  }

  private writeQueue(queue: PendingOp[]): void {
    safeWriteJson(this.keys().QUEUE, queue);
    this.updateSyncState({ pendingCount: queue.length });
  }

  private enqueueOp(op: PendingOp): void {
    const queue = this.readQueue();
    queue.push(op);
    this.writeQueue(queue);
    if (this.isOnline()) {
      void this.syncPendingMutations();
    } else {
      this.updateSyncState({ status: "offline" });
    }
  }

  private async executeOp(op: PendingOp): Promise<void> {
    if (!supabase) return;

    if (op.kind === "insert_foods") {
      const { error } = await supabase.from("food_logs").insert(op.rows);
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "update_food") {
      const { error } = await supabase
        .from("food_logs")
        .update({
          meal_type: op.row.meal_type,
          food_name: op.row.food_name,
          portion_description: op.row.portion_description,
          calories: op.row.calories,
          protein_g: op.row.protein_g,
          carbs_g: op.row.carbs_g,
          fat_g: op.row.fat_g,
        })
        .eq("id", op.row.id)
        .eq("user_id", op.row.user_id);
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "delete_food") {
      const { error } = await supabase
        .from("food_logs")
        .delete()
        .eq("id", op.foodId)
        .eq("user_id", op.userId);
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "upsert_water") {
      const { error } = await supabase.from("water_logs").upsert(
        {
          user_id: op.userId,
          logged_date: op.loggedDate,
          amount_ml: op.amountMl,
        },
        { onConflict: "user_id,logged_date" }
      );
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "upsert_profile") {
      const { error } = await supabase.from("profiles").upsert(
        {
          user_id: op.userId,
          ...op.patch,
        },
        { onConflict: "user_id" }
      );
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "upsert_recipe") {
      const resolvedImageUrl = await uploadRecipeImageToStorage(
        op.row.user_id,
        op.row.id,
        op.row.image_url
      );
      const { error } = await supabase
        .from("custom_recipes")
        .upsert(
          { ...op.row, image_url: resolvedImageUrl },
          { onConflict: "id" }
        );
      if (error) throw new Error(error.message);

      if (resolvedImageUrl && resolvedImageUrl !== op.row.image_url) {
        const cached = safeReadJson<Recipe[]>(this.keys().RECIPES, []);
        const updatedCache = cached.map((item) =>
          item.id === op.row.id ? { ...item, imageUrl: resolvedImageUrl } : item
        );
        safeWriteJson(this.keys().RECIPES, updatedCache);
        this.notifyDataChanged();
      }
      return;
    }

    if (op.kind === "delete_recipe") {
      const { error } = await supabase
        .from("custom_recipes")
        .delete()
        .eq("id", op.recipeId)
        .eq("user_id", op.userId);
      if (error) throw new Error(error.message);
      await supabase.storage
        .from("recipe-images")
        .remove([
          `${op.userId}/${op.recipeId}.jpg`,
          `${op.userId}/${op.recipeId}.png`,
          `${op.userId}/${op.recipeId}.webp`,
        ])
        .catch(() => undefined);
      return;
    }

    if (op.kind === "upsert_activity") {
      const { error } = await supabase
        .from("activity_logs")
        .upsert(op.row, { onConflict: "user_id,logged_date" });
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "upsert_weight") {
      const { error } = await supabase.from("weight_logs").upsert(
        {
          user_id: op.userId,
          logged_date: op.loggedDate,
          weight_kg: op.weightKg,
        },
        { onConflict: "user_id,logged_date" }
      );
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "add_favorite") {
      const { error } = await supabase.from("favorite_foods").upsert(
        {
          user_id: op.userId,
          food_key: op.foodKey,
        },
        { onConflict: "user_id,food_key" }
      );
      if (error) throw new Error(error.message);
      return;
    }

    if (op.kind === "remove_favorite") {
      const { error } = await supabase
        .from("favorite_foods")
        .delete()
        .eq("user_id", op.userId)
        .eq("food_key", op.foodKey);
      if (error) throw new Error(error.message);
    }
  }

  async syncPendingMutations(): Promise<void> {
    if (!this.isCloudReady() || this.isFlushing) return;
    if (!this.isOnline()) {
      this.updateSyncState({ status: "offline" });
      return;
    }

    const queue = this.readQueue();
    if (queue.length === 0) {
      this.updateSyncState({ status: "synced", pendingCount: 0, lastError: null });
      return;
    }

    this.isFlushing = true;
    this.updateSyncState({ status: "syncing", lastError: null });

    try {
      const remaining = [...queue];
      while (remaining.length > 0) {
        const nextOp = remaining[0];
        await this.executeOp(nextOp);
        remaining.shift();
        this.writeQueue(remaining);
      }
      this.updateSyncState({
        status: "synced",
        pendingCount: 0,
        lastError: null,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Cloud sync failed.";
      this.updateSyncState({
        status: this.isOnline() ? "error" : "offline",
        lastError: message,
      });
    } finally {
      this.isFlushing = false;
    }
  }

  async refreshCloudData(dateKeys: string[]): Promise<void> {
    if (!this.isCloudReady() || !supabase || !this.userId) {
      return;
    }
    if (!this.isOnline()) {
      this.updateSyncState({
        status: "offline",
        pendingCount: this.readQueue().length,
      });
      return;
    }
    if (this.isRefreshing) return;

    this.isRefreshing = true;
    try {
      // Flush any optimistic local writes first so cloud state never clobbers pending edits
      await this.syncPendingMutations();
      if (this.readQueue().length > 0) {
        return;
      }

      this.updateSyncState({ status: "syncing", lastError: null });
      const sortedDates = [...dateKeys].sort();
      const minDate = sortedDates[0];
      const maxDate = sortedDates[sortedDates.length - 1];

      const [
        profileRes,
        foodRes,
        waterRes,
        recipesRes,
        activityRes,
        weightRes,
        favoritesRes,
        kainRes,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select(
            "user_id, daily_calorie_goal, protein_goal_g, carbs_goal_g, fat_goal_g, water_goal_ml, current_weight_kg"
          )
          .eq("user_id", this.userId)
          .maybeSingle<ProfileRow>(),
        supabase
          .from("food_logs")
          .select(
            "id, user_id, logged_date, meal_type, food_name, portion_description, calories, protein_g, carbs_g, fat_g, source_type, created_at"
          )
          .eq("user_id", this.userId)
          .gte("logged_date", minDate)
          .lte("logged_date", maxDate)
          .order("created_at", { ascending: true }),
        supabase
          .from("water_logs")
          .select("id, user_id, logged_date, amount_ml")
          .eq("user_id", this.userId)
          .gte("logged_date", minDate)
          .lte("logged_date", maxDate),
        supabase
          .from("custom_recipes")
          .select(
            "id, user_id, name, description, image_url, servings, prep_minutes, meal_type, ingredients, instructions, created_at"
          )
          .eq("user_id", this.userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("activity_logs")
          .select(
            "user_id, logged_date, move_kcal, move_goal_kcal, exercise_min, exercise_goal_min, steps, steps_goal"
          )
          .eq("user_id", this.userId)
          .gte("logged_date", minDate)
          .lte("logged_date", maxDate),
        supabase
          .from("weight_logs")
          .select("user_id, logged_date, weight_kg, updated_at")
          .eq("user_id", this.userId)
          .order("logged_date", { ascending: false })
          .limit(30),
        supabase
          .from("favorite_foods")
          .select("user_id, food_key")
          .eq("user_id", this.userId),
        supabase
          .from("kain_recipes")
          .select(
            "slug, name, description, image_url, servings, prep_minutes, meal_type, ingredients, instructions, created_at"
          )
          .order("created_at", { ascending: true }),
      ]);

      if (profileRes.error) throw new Error(profileRes.error.message);
      if (foodRes.error) throw new Error(foodRes.error.message);
      if (waterRes.error) throw new Error(waterRes.error.message);

      if (profileRes.data) {
        const p = profileRes.data;
        const targets: DailyTargets = {
          calories: p.daily_calorie_goal ?? DEFAULT_TARGETS.calories,
          protein_g: p.protein_goal_g ?? DEFAULT_TARGETS.protein_g,
          carbs_g: p.carbs_goal_g ?? DEFAULT_TARGETS.carbs_g,
          fat_g: p.fat_goal_g ?? DEFAULT_TARGETS.fat_g,
          water_ml: p.water_goal_ml ?? DEFAULT_TARGETS.water_ml,
        };
        safeWriteJson(this.keys().TARGETS, targets);
      }

      // Sync daily weight history from weight_logs and auto-migrate local-only entries
      let schemaMigrationWarning: string | null = null;
      const weightByDate = new Map<string, number>();
      if (weightRes.error) {
        if (isMissingTableError(weightRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync recipes, weights & activity.";
        } else {
          throw new Error(weightRes.error.message);
        }
      } else {
        const weights = this.readAllWeights();
        const cloudWeightDates = new Set<string>();
        for (const row of (weightRes.data ?? []) as WeightLogRow[]) {
          const wKg = Number(row.weight_kg);
          cloudWeightDates.add(row.logged_date);
          weightByDate.set(row.logged_date, wKg);
          weights[row.logged_date] = {
            dateKey: row.logged_date,
            weightKg: wKg,
            updatedAt: row.updated_at,
          };
        }

        const weightsToMigrate: Array<{
          user_id: string;
          logged_date: string;
          weight_kg: number;
        }> = [];
        for (const [dateKey, entry] of Object.entries(weights)) {
          if (!cloudWeightDates.has(dateKey) && entry.weightKg > 0) {
            weightByDate.set(dateKey, entry.weightKg);
            weightsToMigrate.push({
              user_id: this.userId,
              logged_date: dateKey,
              weight_kg: entry.weightKg,
            });
          }
        }
        if (weightsToMigrate.length > 0) {
          const { error: migrateWeightErr } = await supabase
            .from("weight_logs")
            .upsert(weightsToMigrate, { onConflict: "user_id,logged_date" });
          if (migrateWeightErr && !isMissingTableError(migrateWeightErr.message)) {
            throw new Error(migrateWeightErr.message);
          }
        }
        this.writeAllWeights(weights);
      }

      const logs = this.readAllLogs();
      const foodsByDate = new Map<string, FoodEntry[]>();
      for (const row of (foodRes.data ?? []) as FoodLogRow[]) {
        const list = foodsByDate.get(row.logged_date) ?? [];
        list.push({
          id: row.id,
          mealType: row.meal_type,
          name: row.food_name,
          portion: row.portion_description,
          calories: Number(row.calories),
          protein_g: Number(row.protein_g),
          carbs_g: Number(row.carbs_g),
          fat_g: Number(row.fat_g),
          source: row.source_type,
          createdAt: row.created_at,
        });
        foodsByDate.set(row.logged_date, list);
      }

      const waterByDate = new Map<string, number>();
      for (const row of (waterRes.data ?? []) as WaterLogRow[]) {
        waterByDate.set(row.logged_date, Number(row.amount_ml));
      }

      for (const key of dateKeys) {
        const existing = logs[key];
        logs[key] = {
          dateKey: key,
          entries: foodsByDate.get(key) ?? [],
          waterMl: waterByDate.get(key) ?? 0,
          weightKg:
            weightByDate.get(key) ??
            existing?.weightKg ??
            (profileRes.data?.current_weight_kg !== null &&
            profileRes.data?.current_weight_kg !== undefined &&
            key === sortedDates[sortedDates.length - 2]
              ? Number(profileRes.data.current_weight_kg)
              : null),
        };
      }
      this.writeAllLogs(logs);

      // Sync custom recipes & auto-migrate existing local recipes without overwriting
      if (recipesRes.error) {
        if (isMissingTableError(recipesRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync recipes, weights & activity.";
        } else {
          throw new Error(recipesRes.error.message);
        }
      } else {
        const cloudRecipes: Recipe[] = (
          (recipesRes.data ?? []) as CustomRecipeRow[]
        ).map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description ?? "",
          imageUrl: row.image_url,
          servings: Number(row.servings) || 1,
          prepMinutes: Number(row.prep_minutes) || 20,
          mealType: row.meal_type,
          ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
          instructions: Array.isArray(row.instructions) ? row.instructions : [],
          source: "custom",
          createdAt: row.created_at,
        }));

        const cloudIds = new Set(cloudRecipes.map((r) => r.id));
        const cloudSigs = new Set(
          cloudRecipes.map(
            (r) => `${r.name.trim().toLowerCase()}|${r.createdAt}`
          )
        );

        const scopedLocal = safeReadJson<Recipe[]>(this.keys().RECIPES, []);
        const guestKey = "kaintrack:v2:local:custom_recipes";
        const guestLocal = safeReadJson<Recipe[]>(guestKey, []);

        const seenLocalIds = new Set<string>();
        const recipesToMigrate: Recipe[] = [];

        for (const raw of [...scopedLocal, ...guestLocal]) {
          if (!raw || !raw.name) continue;
          const validId = UUID_REGEX.test(raw.id) ? raw.id : generateUuid();
          const createdAt = raw.createdAt || new Date().toISOString();
          const sig = `${raw.name.trim().toLowerCase()}|${createdAt}`;
          if (
            cloudIds.has(raw.id) ||
            cloudIds.has(validId) ||
            cloudSigs.has(sig) ||
            seenLocalIds.has(validId) ||
            seenLocalIds.has(sig)
          ) {
            continue;
          }
          seenLocalIds.add(validId);
          seenLocalIds.add(sig);
          recipesToMigrate.push({
            ...raw,
            id: validId,
            source: "custom",
            createdAt,
          });
        }

        if (recipesToMigrate.length > 0) {
          const userId = this.userId;
          const preparedMigrations = await Promise.all(
            recipesToMigrate.map(async (r) => ({
              ...r,
              imageUrl: await uploadRecipeImageToStorage(
                userId,
                r.id,
                r.imageUrl ?? null
              ),
            }))
          );
          const { error: migrateErr } = await supabase
            .from("custom_recipes")
            .upsert(
              preparedMigrations.map((r) => ({
                id: r.id,
                user_id: userId,
                name: r.name,
                description: r.description ?? "",
                image_url: r.imageUrl ?? null,
                servings: Number(r.servings) || 1,
                prep_minutes: Number(r.prepMinutes) || 20,
                meal_type: r.mealType,
                ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
                instructions: Array.isArray(r.instructions)
                  ? r.instructions
                  : [],
                created_at: r.createdAt,
              })),
              { onConflict: "id" }
            );
          if (migrateErr) {
            if (isMissingTableError(migrateErr.message)) {
              schemaMigrationWarning =
                "Run updated supabase_schema.sql in Supabase SQL Editor to sync recipes, weights & activity.";
            } else {
              throw new Error(migrateErr.message);
            }
          } else {
            for (let i = 0; i < recipesToMigrate.length; i += 1) {
              recipesToMigrate[i] = preparedMigrations[i];
            }
            if (guestLocal.length > 0) {
              try {
                window.localStorage.removeItem(guestKey);
              } catch {
                // ignore storage errors
              }
            }
          }
        }

        safeWriteJson(this.keys().RECIPES, [
          ...recipesToMigrate,
          ...cloudRecipes,
        ]);
      }

      // Sync daily activity logs & auto-migrate local-only non-zero activity logs
      if (activityRes.error) {
        if (isMissingTableError(activityRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync recipes, weights & activity.";
        } else {
          throw new Error(activityRes.error.message);
        }
      } else {
        const activityMap = safeReadJson<Record<string, DailyActivity>>(
          this.keys().ACTIVITY,
          {}
        );
        const cloudActivityDates = new Set<string>();
        for (const row of (activityRes.data ?? []) as ActivityLogRow[]) {
          cloudActivityDates.add(row.logged_date);
          activityMap[row.logged_date] = {
            dateKey: row.logged_date,
            moveKcal: Number(row.move_kcal),
            moveGoalKcal: Number(row.move_goal_kcal),
            exerciseMin: Number(row.exercise_min),
            exerciseGoalMin: Number(row.exercise_goal_min),
            steps: Number(row.steps),
            stepsGoal: Number(row.steps_goal),
          };
        }

        const activitiesToMigrate = Object.values(activityMap).filter(
          (a) =>
            !cloudActivityDates.has(a.dateKey) &&
            (a.moveKcal > 0 || a.exerciseMin > 0 || a.steps > 0)
        );
        if (activitiesToMigrate.length > 0) {
          const userId = this.userId;
          const { error: migrateActErr } = await supabase
            .from("activity_logs")
            .upsert(
              activitiesToMigrate.map((a) => ({
                user_id: userId,
                logged_date: a.dateKey,
                move_kcal: a.moveKcal,
                move_goal_kcal: a.moveGoalKcal,
                exercise_min: a.exerciseMin,
                exercise_goal_min: a.exerciseGoalMin,
                steps: a.steps,
                steps_goal: a.stepsGoal,
              })),
              { onConflict: "user_id,logged_date" }
            );
          if (migrateActErr && !isMissingTableError(migrateActErr.message)) {
            throw new Error(migrateActErr.message);
          }
        }
        safeWriteJson(this.keys().ACTIVITY, activityMap);
      }

      // Sync favorite catalog foods
      if (favoritesRes.error) {
        if (isMissingTableError(favoritesRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync recipes, weights & activity.";
        } else {
          throw new Error(favoritesRes.error.message);
        }
      } else if (favoritesRes.data) {
        const favKeys = (favoritesRes.data as FavoriteFoodRow[]).map(
          (row) => row.food_key
        );
        safeWriteJson(this.keys().FAVORITES, favKeys);
      }

      // Sync shared Kain Kitchen Filipino recipes catalog
      if (kainRes.error) {
        if (isMissingTableError(kainRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync Kain Kitchen & custom recipes.";
        } else {
          throw new Error(kainRes.error.message);
        }
      } else if (kainRes.data && kainRes.data.length > 0) {
        const mappedKain: Recipe[] = (kainRes.data as KainRecipeRow[]).map(
          (row) => ({
            id: row.slug,
            name: row.name,
            description: row.description ?? "",
            imageUrl: row.image_url || KAIN_RECIPE_IMAGES[row.slug] || null,
            servings: Number(row.servings) || 1,
            prepMinutes: Number(row.prep_minutes) || 20,
            mealType: row.meal_type,
            ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
            instructions: Array.isArray(row.instructions)
              ? row.instructions
              : [],
            source: "kain_kitchen",
            createdAt: row.created_at,
          })
        );
        safeWriteJson(this.keys().KAIN_RECIPES, mappedKain);
      }

      this.updateSyncState({
        status: schemaMigrationWarning ? "error" : "synced",
        pendingCount: this.readQueue().length,
        lastError: schemaMigrationWarning,
        lastSyncedAt: schemaMigrationWarning
          ? this.syncState.lastSyncedAt
          : new Date().toISOString(),
      });
      this.notifyDataChanged();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not refresh cloud data.";
      this.updateSyncState({
        status: this.isOnline() ? "error" : "offline",
        lastError: message,
      });
    } finally {
      this.isRefreshing = false;
    }
  }

  async syncRecipes(): Promise<void> {
    if (!this.isCloudReady() || !supabase || !this.userId) {
      return;
    }
    if (!this.isOnline()) {
      this.updateSyncState({
        status: "offline",
        pendingCount: this.readQueue().length,
      });
      return;
    }
    if (this.isRefreshing) return;

    this.isRefreshing = true;
    try {
      await this.syncPendingMutations();
      if (this.readQueue().length > 0) {
        return;
      }

      this.updateSyncState({ status: "syncing", lastError: null });

      const [recipesRes, kainRes] = await Promise.all([
        supabase
          .from("custom_recipes")
          .select(
            "id, user_id, name, description, image_url, servings, prep_minutes, meal_type, ingredients, instructions, created_at"
          )
          .eq("user_id", this.userId)
          .order("created_at", { ascending: false }),
        supabase
          .from("kain_recipes")
          .select(
            "slug, name, description, image_url, servings, prep_minutes, meal_type, ingredients, instructions, created_at"
          )
          .order("created_at", { ascending: true }),
      ]);

      let schemaMigrationWarning: string | null = null;

      if (recipesRes.error) {
        if (isMissingTableError(recipesRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync custom recipes.";
        } else {
          throw new Error(recipesRes.error.message);
        }
      } else {
        const cloudRecipes: Recipe[] = (
          (recipesRes.data ?? []) as CustomRecipeRow[]
        ).map((row) => ({
          id: row.id,
          name: row.name,
          description: row.description ?? "",
          imageUrl: row.image_url,
          servings: Number(row.servings) || 1,
          prepMinutes: Number(row.prep_minutes) || 20,
          mealType: row.meal_type,
          ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
          instructions: Array.isArray(row.instructions) ? row.instructions : [],
          source: "custom",
          createdAt: row.created_at,
        }));

        const cloudIds = new Set(cloudRecipes.map((r) => r.id));
        const cloudSigs = new Set(
          cloudRecipes.map(
            (r) => `${r.name.trim().toLowerCase()}|${r.createdAt}`
          )
        );

        const scopedLocal = safeReadJson<Recipe[]>(this.keys().RECIPES, []);
        const guestKey = "kaintrack:v2:local:custom_recipes";
        const guestLocal = safeReadJson<Recipe[]>(guestKey, []);

        const seenLocalIds = new Set<string>();
        const recipesToMigrate: Recipe[] = [];

        for (const raw of [...scopedLocal, ...guestLocal]) {
          if (!raw || !raw.name) continue;
          const validId = UUID_REGEX.test(raw.id) ? raw.id : generateUuid();
          const createdAt = raw.createdAt || new Date().toISOString();
          const sig = `${raw.name.trim().toLowerCase()}|${createdAt}`;
          if (
            cloudIds.has(raw.id) ||
            cloudIds.has(validId) ||
            cloudSigs.has(sig) ||
            seenLocalIds.has(validId) ||
            seenLocalIds.has(sig)
          ) {
            continue;
          }
          seenLocalIds.add(validId);
          seenLocalIds.add(sig);
          recipesToMigrate.push({
            ...raw,
            id: validId,
            source: "custom",
            createdAt,
          });
        }

        if (recipesToMigrate.length > 0) {
          const userId = this.userId;
          const preparedMigrations = await Promise.all(
            recipesToMigrate.map(async (r) => ({
              ...r,
              imageUrl: await uploadRecipeImageToStorage(
                userId,
                r.id,
                r.imageUrl ?? null
              ),
            }))
          );
          const { error: migrateErr } = await supabase
            .from("custom_recipes")
            .upsert(
              preparedMigrations.map((r) => ({
                id: r.id,
                user_id: userId,
                name: r.name,
                description: r.description ?? "",
                image_url: r.imageUrl ?? null,
                servings: Number(r.servings) || 1,
                prep_minutes: Number(r.prepMinutes) || 20,
                meal_type: r.mealType,
                ingredients: Array.isArray(r.ingredients) ? r.ingredients : [],
                instructions: Array.isArray(r.instructions)
                  ? r.instructions
                  : [],
                created_at: r.createdAt,
              })),
              { onConflict: "id" }
            );
          if (migrateErr) {
            if (isMissingTableError(migrateErr.message)) {
              schemaMigrationWarning =
                "Run updated supabase_schema.sql in Supabase SQL Editor to sync custom recipes.";
            } else {
              throw new Error(migrateErr.message);
            }
          } else {
            for (let i = 0; i < recipesToMigrate.length; i += 1) {
              recipesToMigrate[i] = preparedMigrations[i];
            }
            if (guestLocal.length > 0) {
              try {
                window.localStorage.removeItem(guestKey);
              } catch {
                // ignore storage errors
              }
            }
          }
        }

        safeWriteJson(this.keys().RECIPES, [
          ...recipesToMigrate,
          ...cloudRecipes,
        ]);
      }

      if (kainRes.error) {
        if (isMissingTableError(kainRes.error.message)) {
          schemaMigrationWarning =
            "Run updated supabase_schema.sql in Supabase SQL Editor to sync Kain Kitchen & custom recipes.";
        } else {
          throw new Error(kainRes.error.message);
        }
      } else if (kainRes.data && kainRes.data.length > 0) {
        const mappedKain: Recipe[] = (kainRes.data as KainRecipeRow[]).map(
          (row) => ({
            id: row.slug,
            name: row.name,
            description: row.description ?? "",
            imageUrl: row.image_url || KAIN_RECIPE_IMAGES[row.slug] || null,
            servings: Number(row.servings) || 1,
            prepMinutes: Number(row.prep_minutes) || 20,
            mealType: row.meal_type,
            ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
            instructions: Array.isArray(row.instructions)
              ? row.instructions
              : [],
            source: "kain_kitchen",
            createdAt: row.created_at,
          })
        );
        safeWriteJson(this.keys().KAIN_RECIPES, mappedKain);
      }

      this.updateSyncState({
        status: schemaMigrationWarning ? "error" : "synced",
        pendingCount: this.readQueue().length,
        lastError: schemaMigrationWarning,
        lastSyncedAt: schemaMigrationWarning
          ? this.syncState.lastSyncedAt
          : new Date().toISOString(),
      });
      this.notifyDataChanged();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not sync diet recipes.";
      this.updateSyncState({
        status: this.isOnline() ? "error" : "offline",
        lastError: message,
      });
    } finally {
      this.isRefreshing = false;
    }
  }

  async getTargets(): Promise<DailyTargets> {
    const saved = safeReadJson<Partial<DailyTargets>>(this.keys().TARGETS, {});
    return { ...DEFAULT_TARGETS, ...saved };
  }

  async saveTargets(targets: DailyTargets): Promise<DailyTargets> {
    const sanitized: DailyTargets = {
      calories: Math.max(800, Math.round(targets.calories)),
      protein_g: Math.max(20, Math.round(targets.protein_g)),
      carbs_g: Math.max(20, Math.round(targets.carbs_g)),
      fat_g: Math.max(15, Math.round(targets.fat_g)),
      water_ml: Math.max(500, Math.round(targets.water_ml)),
    };

    safeWriteJson(this.keys().TARGETS, sanitized);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_profile",
        userId: this.userId,
        patch: {
          daily_calorie_goal: sanitized.calories,
          protein_goal_g: sanitized.protein_g,
          carbs_goal_g: sanitized.carbs_g,
          fat_goal_g: sanitized.fat_g,
          water_goal_ml: sanitized.water_ml,
        },
      });
    }

    return sanitized;
  }

  async getDailyLog(dateKey: string): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const existing = logs[dateKey];
    if (existing) {
      return existing;
    }
    return {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };
  }

  async addMealEntries(
    dateKey: string,
    entries: NewFoodEntry[]
  ): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const current = logs[dateKey] ?? {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };

    const now = new Date().toISOString();
    const created: FoodEntry[] = entries.map((item) => ({
      ...item,
      id: generateUuid(),
      calories: Math.max(0, Math.round(item.calories)),
      protein_g: Math.max(0, Math.round(item.protein_g * 10) / 10),
      carbs_g: Math.max(0, Math.round(item.carbs_g * 10) / 10),
      fat_g: Math.max(0, Math.round(item.fat_g * 10) / 10),
      createdAt: now,
    }));

    const updated: DailyLog = {
      ...current,
      entries: [...current.entries, ...created],
    };
    logs[dateKey] = updated;
    this.writeAllLogs(logs);

    if (this.isCloudReady() && this.userId && created.length > 0) {
      const userId = this.userId;
      this.enqueueOp({
        id: generateUuid(),
        kind: "insert_foods",
        rows: created.map((entry) => ({
          id: entry.id,
          user_id: userId,
          logged_date: dateKey,
          meal_type: entry.mealType,
          food_name: entry.name,
          portion_description: entry.portion,
          calories: entry.calories,
          protein_g: entry.protein_g,
          carbs_g: entry.carbs_g,
          fat_g: entry.fat_g,
          source_type: entry.source,
          created_at: entry.createdAt,
        })),
      });
    }

    return updated;
  }

  async updateMealEntry(dateKey: string, entry: FoodEntry): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const current = logs[dateKey] ?? {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };

    const sanitizedEntry: FoodEntry = {
      ...entry,
      calories: Math.max(0, Math.round(entry.calories)),
      protein_g: Math.max(0, Math.round(entry.protein_g * 10) / 10),
      carbs_g: Math.max(0, Math.round(entry.carbs_g * 10) / 10),
      fat_g: Math.max(0, Math.round(entry.fat_g * 10) / 10),
    };

    const updated: DailyLog = {
      ...current,
      entries: current.entries.map((item) =>
        item.id === entry.id ? sanitizedEntry : item
      ),
    };
    logs[dateKey] = updated;
    this.writeAllLogs(logs);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "update_food",
        row: {
          id: sanitizedEntry.id,
          user_id: this.userId,
          meal_type: sanitizedEntry.mealType,
          food_name: sanitizedEntry.name,
          portion_description: sanitizedEntry.portion,
          calories: sanitizedEntry.calories,
          protein_g: sanitizedEntry.protein_g,
          carbs_g: sanitizedEntry.carbs_g,
          fat_g: sanitizedEntry.fat_g,
        },
      });
    }

    return updated;
  }

  async deleteMealEntry(dateKey: string, entryId: string): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const current = logs[dateKey];
    if (!current) {
      return { dateKey, entries: [], waterMl: 0, weightKg: null };
    }
    const updated: DailyLog = {
      ...current,
      entries: current.entries.filter((item) => item.id !== entryId),
    };
    logs[dateKey] = updated;
    this.writeAllLogs(logs);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "delete_food",
        foodId: entryId,
        userId: this.userId,
      });
    }

    return updated;
  }

  async adjustWater(dateKey: string, deltaMl: number): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const current = logs[dateKey] ?? {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };
    const updated: DailyLog = {
      ...current,
      waterMl: Math.max(0, Math.round(current.waterMl + deltaMl)),
    };
    logs[dateKey] = updated;
    this.writeAllLogs(logs);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_water",
        userId: this.userId,
        loggedDate: dateKey,
        amountMl: updated.waterMl,
      });
    }

    return updated;
  }

  async logWeight(dateKey: string, weightKg: number): Promise<DailyLog> {
    const rounded = Math.max(20, Math.min(350, Math.round(weightKg * 10) / 10));
    const logs = this.readAllLogs();
    const current = logs[dateKey] ?? {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };
    const updated: DailyLog = {
      ...current,
      weightKg: rounded,
    };
    logs[dateKey] = updated;
    this.writeAllLogs(logs);

    const weights = this.readAllWeights();
    weights[dateKey] = {
      dateKey,
      weightKg: rounded,
      updatedAt: new Date().toISOString(),
    };
    this.writeAllWeights(weights);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_weight",
        userId: this.userId,
        loggedDate: dateKey,
        weightKg: rounded,
      });
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_profile",
        userId: this.userId,
        patch: {
          current_weight_kg: rounded,
        },
      });
    }

    return updated;
  }

  async getRecentWeightEntries(limit = 14): Promise<WeightEntry[]> {
    const weights = this.readAllWeights();
    return Object.values(weights)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
      .slice(0, limit);
  }

  async getDateRangeCalorieTotals(
    dateKeys: string[]
  ): Promise<Record<string, number>> {
    const logs = this.readAllLogs();
    const result: Record<string, number> = {};
    for (const key of dateKeys) {
      const log = logs[key];
      result[key] = log
        ? log.entries.reduce((sum, entry) => sum + entry.calories, 0)
        : 0;
    }
    return result;
  }

  async getDateRangeLogs(dateKeys: string[]): Promise<DailyLog[]> {
    const logs = this.readAllLogs();
    return dateKeys.map(
      (key) =>
        logs[key] ?? {
          dateKey: key,
          entries: [],
          waterMl: 0,
          weightKg: null,
        }
    );
  }

  async getActivity(dateKey: string): Promise<DailyActivity> {
    const all = safeReadJson<Record<string, DailyActivity>>(
      this.keys().ACTIVITY,
      {}
    );
    const existing = all[dateKey];
    if (existing) return existing;

    // Carry forward custom activity goals from most recent entry if available
    const recent = Object.values(all).sort((a, b) =>
      b.dateKey.localeCompare(a.dateKey)
    )[0];

    return {
      dateKey,
      moveKcal: 0,
      moveGoalKcal: recent?.moveGoalKcal ?? 500,
      exerciseMin: 0,
      exerciseGoalMin: recent?.exerciseGoalMin ?? 30,
      steps: 0,
      stepsGoal: recent?.stepsGoal ?? 8000,
    };
  }

  async saveActivity(activity: DailyActivity): Promise<DailyActivity> {
    const sanitized: DailyActivity = {
      dateKey: activity.dateKey,
      moveKcal: Math.max(0, Math.round(activity.moveKcal)),
      moveGoalKcal: Math.max(100, Math.round(activity.moveGoalKcal)),
      exerciseMin: Math.max(0, Math.round(activity.exerciseMin)),
      exerciseGoalMin: Math.max(5, Math.round(activity.exerciseGoalMin)),
      steps: Math.max(0, Math.round(activity.steps)),
      stepsGoal: Math.max(1000, Math.round(activity.stepsGoal)),
    };
    const all = safeReadJson<Record<string, DailyActivity>>(
      this.keys().ACTIVITY,
      {}
    );
    all[sanitized.dateKey] = sanitized;
    safeWriteJson(this.keys().ACTIVITY, all);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_activity",
        row: {
          user_id: this.userId,
          logged_date: sanitized.dateKey,
          move_kcal: sanitized.moveKcal,
          move_goal_kcal: sanitized.moveGoalKcal,
          exercise_min: sanitized.exerciseMin,
          exercise_goal_min: sanitized.exerciseGoalMin,
          steps: sanitized.steps,
          steps_goal: sanitized.stepsGoal,
        },
      });
    }

    return sanitized;
  }

  async getKainRecipes(): Promise<Recipe[]> {
    const cached = safeReadJson<Recipe[]>(this.keys().KAIN_RECIPES, []);
    if (Array.isArray(cached) && cached.length > 0) {
      return cached.map((r) => ({
        ...r,
        imageUrl: r.imageUrl || KAIN_RECIPE_IMAGES[r.id] || null,
        source: "kain_kitchen",
      }));
    }
    return KAIN_KITCHEN_RECIPES;
  }

  async getCustomRecipes(): Promise<Recipe[]> {
    const saved = safeReadJson<Recipe[]>(this.keys().RECIPES, []);
    return Array.isArray(saved) ? saved : [];
  }

  async saveCustomRecipe(recipe: Recipe): Promise<Recipe> {
    const validId = UUID_REGEX.test(recipe.id) ? recipe.id : generateUuid();
    const normalized: Recipe = {
      ...recipe,
      id: validId,
      source: "custom",
      createdAt: recipe.createdAt || new Date().toISOString(),
    };

    const current = await this.getCustomRecipes();
    const existsIndex = current.findIndex(
      (item) => item.id === recipe.id || item.id === normalized.id
    );
    const next =
      existsIndex >= 0
        ? current.map((item, idx) => (idx === existsIndex ? normalized : item))
        : [normalized, ...current];
    safeWriteJson(this.keys().RECIPES, next);
    this.notifyDataChanged();

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_recipe",
        row: {
          id: normalized.id,
          user_id: this.userId,
          name: normalized.name,
          description: normalized.description,
          image_url: normalized.imageUrl ?? null,
          servings: normalized.servings,
          prep_minutes: normalized.prepMinutes,
          meal_type: normalized.mealType,
          ingredients: normalized.ingredients,
          instructions: normalized.instructions,
          created_at: normalized.createdAt,
        },
      });
    }

    return normalized;
  }

  async deleteCustomRecipe(recipeId: string): Promise<void> {
    const current = await this.getCustomRecipes();
    const next = current.filter((item) => item.id !== recipeId);
    safeWriteJson(this.keys().RECIPES, next);
    this.notifyDataChanged();

    if (this.isCloudReady() && this.userId && UUID_REGEX.test(recipeId)) {
      this.enqueueOp({
        id: generateUuid(),
        kind: "delete_recipe",
        recipeId,
        userId: this.userId,
      });
    }
  }

  async getFavoriteFoodIds(): Promise<string[]> {
    try {
      const raw = window.localStorage.getItem(this.keys().FAVORITES);
      if (raw === null) {
        return DEFAULT_FAVORITE_FOOD_IDS;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return DEFAULT_FAVORITE_FOOD_IDS;
    }
  }

  async toggleFavoriteFoodId(foodKey: string): Promise<string[]> {
    const current = await this.getFavoriteFoodIds();
    const exists = current.includes(foodKey);
    const next = exists
      ? current.filter((item) => item !== foodKey)
      : [foodKey, ...current];
    safeWriteJson(this.keys().FAVORITES, next);

    if (this.isCloudReady() && this.userId) {
      this.enqueueOp({
        id: generateUuid(),
        kind: exists ? "remove_favorite" : "add_favorite",
        userId: this.userId,
        foodKey,
      });
    }

    return next;
  }

  async clearDay(dateKey: string): Promise<DailyLog> {
    const logs = this.readAllLogs();
    const existing = logs[dateKey];
    const empty: DailyLog = {
      dateKey,
      entries: [],
      waterMl: 0,
      weightKg: null,
    };
    logs[dateKey] = empty;
    this.writeAllLogs(logs);

    if (this.isCloudReady() && this.userId && existing) {
      const userId = this.userId;
      for (const entry of existing.entries) {
        this.enqueueOp({
          id: generateUuid(),
          kind: "delete_food",
          foodId: entry.id,
          userId,
        });
      }
      this.enqueueOp({
        id: generateUuid(),
        kind: "upsert_water",
        userId,
        loggedDate: dateKey,
        amountMl: 0,
      });
    }

    return empty;
  }
}

export const storageService: IStorageService = new SupabaseStorageService();
