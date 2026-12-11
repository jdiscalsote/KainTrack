import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  isSupabaseConfigured,
  missingSupabaseVars,
  supabase,
  supabaseAnonKey,
  supabaseUrl,
} from "../../lib/supabase";

type AuthView = "signin" | "signup" | "forgot";

function mapAuthError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please check your details and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Your email address has not been confirmed yet. Check your inbox for the verification link.";
  }
  if (lower.includes("user already registered")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("password should be at least")) {
    return "Password must be at least 6 characters long.";
  }
  if (
    lower.includes("provider is not enabled") ||
    lower.includes("unsupported provider")
  ) {
    return "Google Sign-In is not enabled in your Supabase project yet. Enable Google under Authentication > Providers in the Supabase Dashboard, or use Email & Password below.";
  }
  if (lower.includes("rate limit")) {
    return "Email sending limit reached on Supabase's built-in mailer. Try Continue with Google, wait a few minutes, or disable 'Confirm email' in Supabase Auth > Providers > Email.";
  }
  if (
    lower.includes("signups are disabled") ||
    lower.includes("signups not allowed")
  ) {
    return "Email signups are turned off in Supabase. Turn ON 'Allow new users to sign up' and 'Enable Email provider' under Authentication > Sign In / Providers (keep 'Confirm email' OFF to skip verification emails).";
  }
  return raw;
}

export function AuthScreen() {
  const { isPasswordRecovery, clearPasswordRecovery } = useAuth();

  const [view, setView] = useState<AuthView>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabaseUrl || !supabaseAnonKey) return;

    // Surface any OAuth error returned in URL query/hash
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.replace(/^#/, "")
    );
    const urlError =
      params.get("error_description") ??
      hashParams.get("error_description") ??
      params.get("error") ??
      hashParams.get("error");
    if (urlError) {
      setError(mapAuthError(decodeURIComponent(urlError.replace(/\+/g, " "))));
    }

    // Check which external auth providers are enabled on the Supabase project
    let active = true;
    void fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { external?: { google?: boolean } } | null) => {
        if (!active || !data?.external) return;
        if (typeof data.external.google === "boolean") {
          setGoogleEnabled(data.external.google);
        }
      })
      .catch(() => {
        // Ignore network errors on preflight check
      });

    return () => {
      active = false;
    };
  }, []);

  const switchView = (next: AuthView) => {
    setView(next);
    setError(null);
    setNotice(null);
  };

  const handleGoogleAuth = async () => {
    if (!supabase) return;
    setError(null);
    setNotice(null);

    if (googleEnabled === false) {
      setError(
        "Google Sign-In is currently disabled in your Supabase project. Enable the Google provider in Supabase Dashboard (Authentication > Providers > Google), or sign in with Email & Password below."
      );
      return;
    }

    setGoogleSubmitting(true);
    try {
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: window.location.origin,
          skipBrowserRedirect: true,
        },
      });
      if (oauthErr) throw oauthErr;
      if (!data?.url) {
        throw new Error("Could not generate Google sign-in URL.");
      }

      // Verify provider is enabled before navigating browser to /authorize
      const settingsRes = await fetch(`${supabaseUrl}/auth/v1/settings`, {
        headers: { apikey: supabaseAnonKey },
      }).catch(() => null);
      if (settingsRes?.ok) {
        const settings = (await settingsRes.json().catch(() => null)) as {
          external?: { google?: boolean };
        } | null;
        if (settings?.external?.google === false) {
          setGoogleEnabled(false);
          throw new Error("Unsupported provider: provider is not enabled");
        }
      }

      if (window.self !== window.top && window.top) {
        try {
          window.top.location.href = data.url;
          return;
        } catch {
          // Cross-origin top frame restriction; fall back to current frame
        }
      }
      window.location.assign(data.url);
    } catch (err) {
      setError(
        err instanceof Error
          ? mapAuthError(err.message)
          : "Unable to start Google sign-in."
      );
      setGoogleSubmitting(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Please enter your email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (signInErr) throw signInErr;
    } catch (err) {
      setError(
        err instanceof Error
          ? mapAuthError(err.message)
          : "Unable to sign in. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!trimmedEmail) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          data: {
            full_name: trimmedName,
          },
          emailRedirectTo: window.location.origin,
        },
      });
      if (signUpErr) throw signUpErr;

      if (!data.session) {
        setNotice(
          "Account created! Check your inbox for a confirmation link, then sign in."
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? mapAuthError(err.message)
          : "Unable to create account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("Enter the email address for your account.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        {
          redirectTo: window.location.origin,
        }
      );
      if (resetErr) throw resetErr;
      setNotice(
        "Password reset link sent. Check your email and open the link on this device."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? mapAuthError(err.message)
          : "Could not send password reset email."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    setNotice(null);

    if (password.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password,
      });
      if (updateErr) throw updateErr;
      setPassword("");
      setConfirmPassword("");
      clearPasswordRecovery();
    } catch (err) {
      setError(
        err instanceof Error
          ? mapAuthError(err.message)
          : "Could not update password."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F7] text-slate-900 flex flex-col justify-center px-4 py-8 sm:px-6">
      <div className="w-full max-w-md mx-auto space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-1.5">
          <h1 className="text-3xl font-bold font-display tracking-tight text-slate-900">
            KainTrack
          </h1>
          <p className="text-sm text-slate-500">
            AI calorie &amp; macro tracker built for Filipino meals
          </p>
        </div>

        {/* Missing Env Setup Banner */}
        {!isSupabaseConfigured && (
          <div
            role="alert"
            className="rounded-3xl border border-amber-300 bg-amber-50 p-4 sm:p-5 space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1.5 text-xs text-amber-950">
                <p className="font-semibold text-sm">
                  Supabase configuration required
                </p>
                <p className="leading-relaxed text-amber-900">
                  Add the following environment variables in{" "}
                  <strong>Settings &gt; Secrets</strong> to enable sign-in and
                  PostgreSQL sync:
                </p>
                <ul className="list-disc pl-4 font-mono text-[11px] text-amber-950 space-y-0.5">
                  {missingSupabaseVars.map((key) => (
                    <li key={key}>{key}</li>
                  ))}
                  {missingSupabaseVars.length === 0 && (
                    <li>VITE_SUPABASE_URL (must start with https://)</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* Main Auth Card */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 space-y-5">
          {isPasswordRecovery ? (
            /* Recovery Flow: Set New Password */
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-2">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-xl font-bold font-display text-slate-900">
                  Set a new password
                </h2>
                <p className="text-xs text-slate-500">
                  Choose a strong password for your KainTrack account.
                </p>
              </div>

              <form onSubmit={handleUpdatePassword} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="recovery-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="recovery-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[48px] pl-3.5 pr-12 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-1 top-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="recovery-confirm-password"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Confirm New Password
                  </label>
                  <input
                    id="recovery-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isSupabaseConfigured}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save New Password</span>
                </button>
              </form>
            </div>
          ) : view === "forgot" ? (
            /* Forgot Password Flow */
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => switchView("signin")}
                className="min-h-[44px] -ml-2 px-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Sign In</span>
              </button>

              <div className="space-y-1">
                <h2 className="text-xl font-bold font-display text-slate-900">
                  Reset your password
                </h2>
                <p className="text-xs text-slate-500">
                  Enter your email and we&apos;ll send a recovery link.
                </p>
              </div>

              <form onSubmit={handleForgotPassword} className="space-y-3.5">
                <div>
                  <label
                    htmlFor="forgot-email"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Email Address
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{notice}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isSupabaseConfigured}
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>Send Reset Link</span>
                </button>
              </form>
            </div>
          ) : (
            /* Sign In & Create Account Views */
            <>
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-2xl"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "signin"}
                  onClick={() => switchView("signin")}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                    view === "signin"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "signup"}
                  onClick={() => switchView("signup")}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors ${
                    view === "signup"
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Create Account
                </button>
              </div>

              {/* Continue with Google at the top of both Sign In & Create Account */}
              <button
                type="button"
                disabled={
                  !isSupabaseConfigured || googleSubmitting || submitting
                }
                onClick={handleGoogleAuth}
                className="w-full h-12 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-900 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors"
              >
                {googleSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg
                    className="w-4 h-4"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-3 text-xs text-slate-400">
                <div className="h-px flex-1 bg-slate-200" />
                <span>or use email</span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <form
                onSubmit={view === "signin" ? handleSignIn : handleSignUp}
                className="space-y-3.5"
              >
                {view === "signup" && (
                  <div>
                    <label
                      htmlFor="auth-fullname"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="auth-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Marco Santos"
                      className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[48px] px-3.5 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Password
                    </label>
                    {view === "signin" && (
                      <button
                        type="button"
                        onClick={() => switchView("forgot")}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 py-0.5"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete={
                        view === "signin"
                          ? "current-password"
                          : "new-password"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full min-h-[48px] pl-3.5 pr-12 rounded-2xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-1 top-1 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
                  >
                    {error}
                  </div>
                )}

                {notice && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{notice}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={
                    !isSupabaseConfigured || submitting || googleSubmitting
                  }
                  className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    {view === "signin" ? "Sign In" : "Create Account"}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
