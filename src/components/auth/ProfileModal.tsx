import { useState } from "react";
import {
  CheckCircle2,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import type { SyncState } from "../../services/storageService";
import type { WeightEntry } from "../../types/nutrition";
import { formatFriendlyDate } from "../../utils/dateUtils";

interface ProfileModalProps {
  syncState: SyncState;
  weightHistory: WeightEntry[];
  onRetrySync: () => void;
  onWeightUpdated: (weightKg: number) => Promise<void>;
  onClose: () => void;
}

export function ProfileModal({
  syncState,
  weightHistory,
  onRetrySync,
  onWeightUpdated,
  onClose,
}: ProfileModalProps) {
  const { user, profile, updateProfile, signOut } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [weightKg, setWeightKg] = useState(
    profile?.current_weight_kg !== null && profile?.current_weight_kg !== undefined
      ? String(profile.current_weight_kg)
      : ""
  );
  const [calories, setCalories] = useState(
    profile?.daily_calorie_goal ?? 2000
  );
  const [proteinG, setProteinG] = useState(profile?.protein_goal_g ?? 140);
  const [carbsG, setCarbsG] = useState(profile?.carbs_goal_g ?? 220);
  const [fatG, setFatG] = useState(profile?.fat_goal_g ?? 65);
  const [waterMl, setWaterMl] = useState(profile?.water_goal_ml ?? 2500);

  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const parsedWeight = weightKg.trim() ? parseFloat(weightKg) : null;
    if (
      parsedWeight !== null &&
      (Number.isNaN(parsedWeight) || parsedWeight < 20 || parsedWeight > 350)
    ) {
      setError("Weight must be between 20 and 350 kg.");
      return;
    }

    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName.trim(),
        current_weight_kg:
          parsedWeight !== null ? Math.round(parsedWeight * 10) / 10 : null,
        daily_calorie_goal: Math.max(800, Math.round(calories)),
        protein_goal_g: Math.max(20, Math.round(proteinG)),
        carbs_goal_g: Math.max(20, Math.round(carbsG)),
        fat_goal_g: Math.max(15, Math.round(fatG)),
        water_goal_ml: Math.max(500, Math.round(waterMl)),
      });
      if (parsedWeight !== null) {
        await onWeightUpdated(Math.round(parsedWeight * 10) / 10);
      }
      setSavedNotice(true);
      setTimeout(() => {
        onClose();
      }, 300);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save profile settings."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign out failed.");
      setSigningOut(false);
    }
  };

  const initials = (fullName || user?.email || "K")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Profile and account settings"
    >
      <form
        onSubmit={handleSave}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="pt-2.5 sm:pt-4 px-5 pb-3 border-b border-slate-100 shrink-0">
          <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-3 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={fullName || "User avatar"}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-base font-bold font-display text-slate-900 truncate">
                  Profile &amp; Targets
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  {user?.email ?? ""}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close profile settings"
              className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Cloud Sync Strip */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs">
            <div className="flex items-center gap-2">
              {syncState.status === "offline" ? (
                <>
                  <CloudOff className="w-4 h-4 text-amber-600" />
                  <span className="font-medium text-amber-800">
                    Offline · {syncState.pendingCount} queued
                  </span>
                </>
              ) : syncState.status === "syncing" ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span className="font-medium text-slate-700">Syncing...</span>
                </>
              ) : syncState.status === "error" ? (
                <>
                  <CloudOff className="w-4 h-4 text-rose-600" />
                  <span className="font-medium text-rose-700">
                    Sync paused ({syncState.pendingCount} queued)
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="font-medium text-emerald-800">
                    Synced with Supabase
                  </span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={onRetrySync}
              className="min-h-[34px] px-2.5 flex items-center gap-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-100"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Sync</span>
            </button>
          </div>

          {/* Account Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prof-name"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label
                htmlFor="prof-weight"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Current Weight (kg)
              </label>
              <input
                id="prof-weight"
                type="number"
                step="0.1"
                min={20}
                max={350}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                placeholder="65.0"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Macro Targets */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <p className="text-xs font-semibold text-slate-800">
              Daily Nutrition Targets
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Calories (kcal)
                </label>
                <input
                  type="number"
                  min={800}
                  max={8000}
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Water Goal (ml)
                </label>
                <input
                  type="number"
                  min={500}
                  max={10000}
                  step={250}
                  value={waterMl}
                  onChange={(e) => setWaterMl(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-blue-700 mb-1">
                  Protein (g)
                </label>
                <input
                  type="number"
                  min={20}
                  max={500}
                  value={proteinG}
                  onChange={(e) => setProteinG(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-amber-700 mb-1">
                  Carbs (g)
                </label>
                <input
                  type="number"
                  min={20}
                  max={900}
                  value={carbsG}
                  onChange={(e) => setCarbsG(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-rose-700 mb-1">
                  Fat (g)
                </label>
                <input
                  type="number"
                  min={15}
                  max={400}
                  value={fatG}
                  onChange={(e) => setFatG(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Recent Weight History */}
          {weightHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-800">
                Recent Weight Logs
              </p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 overflow-hidden">
                {weightHistory.slice(0, 4).map((entry) => (
                  <li
                    key={entry.dateKey}
                    className="flex items-center justify-between px-3.5 py-2 text-xs"
                  >
                    <span className="text-slate-600">
                      {formatFriendlyDate(entry.dateKey)}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {entry.weightKg.toFixed(1)} kg
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5"
            >
              {error}
            </p>
          )}
          {savedNotice && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
              Profile updated!
            </p>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-white pb-safe shrink-0 space-y-2.5">
          <button
            type="submit"
            disabled={saving || signingOut}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Changes</span>
          </button>

          <button
            type="button"
            disabled={saving || signingOut}
            onClick={handleSignOut}
            className="w-full h-11 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            {signingOut ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <LogOut className="w-4 h-4" />
            )}
            <span>Sign Out</span>
          </button>
        </div>
      </form>
    </div>
  );
}
