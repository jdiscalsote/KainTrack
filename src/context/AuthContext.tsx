import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { DEFAULT_TARGETS, storageService } from "../services/storageService";
import type { UserProfile } from "../types/nutrition";

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isPasswordRecovery: boolean;
  clearPasswordRecovery: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<UserProfile>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isSafeImageUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return null;
}

function deriveMetaName(user: User): string {
  const meta = user.user_metadata ?? {};
  const candidate = meta.full_name ?? meta.name ?? "";
  if (typeof candidate === "string" && candidate.trim()) {
    return candidate.trim();
  }
  if (user.email) {
    return user.email.split("@")[0] ?? "";
  }
  return "";
}

function normalizeProfileRow(
  row: Record<string, unknown>,
  user: User
): UserProfile {
  return {
    user_id: String(row.user_id ?? user.id),
    full_name:
      typeof row.full_name === "string" && row.full_name.trim()
        ? row.full_name
        : deriveMetaName(user),
    avatar_url:
      isSafeImageUrl(row.avatar_url) ??
      isSafeImageUrl(user.user_metadata?.avatar_url) ??
      isSafeImageUrl(user.user_metadata?.picture),
    sex: row.sex === "male" || row.sex === "female" ? row.sex : null,
    age: typeof row.age === "number" ? row.age : null,
    height_cm:
      row.height_cm !== null && row.height_cm !== undefined
        ? Number(row.height_cm)
        : null,
    current_weight_kg:
      row.current_weight_kg !== null && row.current_weight_kg !== undefined
        ? Number(row.current_weight_kg)
        : null,
    activity_level:
      typeof row.activity_level === "string"
        ? (row.activity_level as UserProfile["activity_level"])
        : null,
    goal:
      typeof row.goal === "string"
        ? (row.goal as UserProfile["goal"])
        : null,
    daily_calorie_goal: Number(
      row.daily_calorie_goal ?? DEFAULT_TARGETS.calories
    ),
    protein_goal_g: Number(row.protein_goal_g ?? DEFAULT_TARGETS.protein_g),
    carbs_goal_g: Number(row.carbs_goal_g ?? DEFAULT_TARGETS.carbs_g),
    fat_goal_g: Number(row.fat_goal_g ?? DEFAULT_TARGETS.fat_g),
    water_goal_ml: Number(row.water_goal_ml ?? DEFAULT_TARGETS.water_ml),
    onboarding_completed: Boolean(row.onboarding_completed),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return (
      window.location.hash.includes("type=recovery") ||
      new URLSearchParams(window.location.search).get("type") === "recovery"
    );
  });

  const fetchOrCreateProfile = useCallback(
    async (authUser: User): Promise<UserProfile | null> => {
      if (!supabase) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", authUser.id)
        .maybeSingle();

      if (!error && data) {
        return normalizeProfileRow(data as Record<string, unknown>, authUser);
      }

      // If the trigger row doesn't exist yet, create it cleanly
      const fallbackInsert = {
        user_id: authUser.id,
        full_name: deriveMetaName(authUser),
        avatar_url:
          isSafeImageUrl(authUser.user_metadata?.avatar_url) ??
          isSafeImageUrl(authUser.user_metadata?.picture),
        onboarding_completed: false,
      };

      const { data: created, error: insertError } = await supabase
        .from("profiles")
        .upsert(fallbackInsert, { onConflict: "user_id" })
        .select("*")
        .single();

      if (insertError || !created) {
        console.error("[KainTrack Auth] Could not fetch/create profile:", error ?? insertError);
        return normalizeProfileRow(fallbackInsert, authUser);
      }

      return normalizeProfileRow(created as Record<string, unknown>, authUser);
    },
    []
  );

  const syncSessionState = useCallback(
    async (nextSession: Session | null) => {
      setSession(nextSession);
      const nextUser = nextSession?.user ?? null;
      setUser(nextUser);
      storageService.setActiveUser(nextUser?.id ?? null);

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const loadedProfile = await fetchOrCreateProfile(nextUser);
      setProfile(loadedProfile);
      setLoading(false);
    },
    [fetchOrCreateProfile]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      void syncSessionState(data.session ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecovery(true);
      }
      void syncSessionState(nextSession ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [syncSessionState]);

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!user) return null;
    const fresh = await fetchOrCreateProfile(user);
    setProfile(fresh);
    return fresh;
  }, [user, fetchOrCreateProfile]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<UserProfile> => {
      if (!supabase || !user) {
        throw new Error("You must be signed in to update your profile.");
      }

      const payload: Record<string, unknown> = {
        user_id: user.id,
        ...patch,
      };
      delete payload.created_at;
      delete payload.updated_at;

      const { data, error } = await supabase
        .from("profiles")
        .upsert(payload, { onConflict: "user_id" })
        .select("*")
        .single();

      if (error || !data) {
        const msg = error?.message ?? "Failed to update profile.";
        if (msg.includes("schema cache") || error?.code === "PGRST204") {
          throw new Error(
            "Your Supabase 'profiles' table is missing new onboarding columns. Run supabase_schema.sql in your Supabase SQL Editor and click Start Tracking again."
          );
        }
        throw new Error(msg);
      }

      const normalized = normalizeProfileRow(
        data as Record<string, unknown>,
        user
      );
      setProfile(normalized);

      // Keep storageService macro/water targets synced immediately
      await storageService.saveTargets({
        calories: normalized.daily_calorie_goal,
        protein_g: normalized.protein_goal_g,
        carbs_g: normalized.carbs_goal_g,
        fat_g: normalized.fat_goal_g,
        water_ml: normalized.water_goal_ml,
      });

      return normalized;
    },
    [user]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
    setIsPasswordRecovery(false);
    setProfile(null);
    setSession(null);
    setUser(null);
    storageService.setActiveUser(null);
  }, []);

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isPasswordRecovery,
        clearPasswordRecovery,
        refreshProfile,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
