import { isSupabaseConfigured, supabase } from "../lib/supabaseClient";
import type {
  DailyLog,
  DailyTargets,
  FoodEntry,
  MealType,
  NewFoodEntry,
  WeightEntry,
} from "../types/nutrition";

export type SyncStatus = "local" | "synced" | "syncing" | "offline" | "error";

export interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastError: string | null;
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

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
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
  };
  private isFlushing = false;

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
    if (!this.isCloudReady() || !supabase || !this.userId || !this.isOnline()) {
      return;
    }

    // Flush any optimistic local writes first so cloud state never clobbers pending edits
    await this.syncPendingMutations();
    if (this.readQueue().length > 0) {
      return;
    }

    this.updateSyncState({ status: "syncing", lastError: null });
    try {
      const sortedDates = [...dateKeys].sort();
      const minDate = sortedDates[0];
      const maxDate = sortedDates[sortedDates.length - 1];

      const [profileRes, foodRes, waterRes] = await Promise.all([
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

        if (p.current_weight_kg !== null && p.current_weight_kg !== undefined) {
          const weights = this.readAllWeights();
          const todayKey = sortedDates[sortedDates.length - 2] ?? sortedDates[0];
          if (todayKey && Object.keys(weights).length === 0) {
            weights[todayKey] = {
              dateKey: todayKey,
              weightKg: Number(p.current_weight_kg),
              updatedAt: new Date().toISOString(),
            };
            this.writeAllWeights(weights);
          }
        }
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
            existing?.weightKg ??
            (profileRes.data?.current_weight_kg !== null &&
            profileRes.data?.current_weight_kg !== undefined &&
            key === sortedDates[sortedDates.length - 2]
              ? Number(profileRes.data.current_weight_kg)
              : null),
        };
      }

      this.writeAllLogs(logs);
      this.updateSyncState({
        status: "synced",
        pendingCount: 0,
        lastError: null,
      });
      this.notifyDataChanged();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not refresh cloud data.";
      this.updateSyncState({
        status: this.isOnline() ? "error" : "offline",
        lastError: message,
      });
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
