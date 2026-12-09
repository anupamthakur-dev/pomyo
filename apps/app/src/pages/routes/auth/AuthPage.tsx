import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../../../features/auth";

function getReturnPath(state: unknown): string {
  if (!state || typeof state !== "object" || !("from" in state)) {
    return "/workspace";
  }
  const from = (state as { from?: { pathname?: unknown } }).from;
  const pathname = from?.pathname;
  return typeof pathname === "string" && pathname.startsWith("/") && !pathname.startsWith("//")
    ? pathname
    : "/workspace";
}

export default function AuthPage() {
  const { session, isLoading, requestEmailOtp, verifyEmailOtp, signInWithGoogle } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const returnPath = getReturnPath(location.state);

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(() => {
    const state = location.state as { authError?: unknown } | null;
    return typeof state?.authError === "string" ? state.authError : "";
  });
  const [notice, setNotice] = useState("");

  if (isLoading) {
    return (
      <main className="grid min-h-[calc(100svh-4rem)] place-items-center px-6">
        <p role="status" className="text-sm text-foreground-muted">Checking your account…</p>
      </main>
    );
  }

  if (session) return <Navigate to={returnPath} replace />;

  async function handleRequestCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);
    try {
      await requestEmailOtp(email);
      setStep("code");
      setNotice("A six-digit sign-in code has been sent. Check your inbox.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not send the code. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await verifyEmailOtp(email, code);
      navigate(returnPath, { replace: true });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "That code could not be verified. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setError("");
    setIsSubmitting(true);
    try {
      await signInWithGoogle(returnPath);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Google sign-in could not be started.");
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100svh-4rem)] w-full max-w-md flex-col justify-center px-5 py-12">
      <div className="rounded-2xl border border-current/10 bg-background p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-sm font-semibold text-foreground-muted">← Back to Focuspace</Link>
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-foreground-muted">Pomyo account</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Make focus yours.</h1>
        <p className="mt-2 text-sm leading-6 text-foreground-muted">
          Sign in to access your workspace. You can use a one-time email code or Google.
        </p>

        <button
          type="button"
          onClick={() => void handleGoogleSignIn()}
          disabled={isSubmitting || isLoading}
          className="mt-7 flex min-h-11 w-full items-center justify-center gap-3 rounded-xl border border-current/15 px-4 text-sm font-medium transition hover:bg-current/5 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleMark />
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-xs text-foreground-muted">
          <span className="h-px flex-1 bg-current/15" />
          OR CONTINUE WITH EMAIL
          <span className="h-px flex-1 bg-current/15" />
        </div>

        {step === "email" ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <label className="block space-y-2 text-sm font-medium" htmlFor="auth-email">
              Email address
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="min-h-11 w-full rounded-xl border border-current/15 bg-transparent px-3 text-base outline-none transition focus:border-current/40 focus:ring-2 focus:ring-current/10"
              />
            </label>
            <button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="min-h-11 w-full rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Sending code…" : "Send sign-in code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="auth-code" className="block text-sm font-medium">Six-digit code</label>
              <p className="text-sm text-foreground-muted">Sent to {email}.</p>
            </div>
            <input
              id="auth-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              aria-label="Six-digit email verification code"
              className="min-h-14 w-full rounded-xl border border-current/15 bg-transparent px-3 text-center font-mono text-2xl tracking-[0.5em] outline-none transition focus:border-current/40 focus:ring-2 focus:ring-current/10"
            />
            <button
              type="submit"
              disabled={isSubmitting || code.length !== 6}
              className="min-h-11 w-full rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Verifying…" : "Verify and continue"}
            </button>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => {
                  setError("");
                  setIsSubmitting(true);
                  void requestEmailOtp(email)
                    .then(() => setNotice("A fresh sign-in code has been sent."))
                    .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not resend the code."))
                    .finally(() => setIsSubmitting(false));
                }}
                className="py-2 text-sm text-foreground-muted underline-offset-4 hover:underline disabled:opacity-50"
              >
                Resend code
              </button>
              <button
                type="button"
                onClick={() => { setStep("email"); setCode(""); setError(""); setNotice(""); }}
                className="py-2 text-sm text-foreground-muted underline-offset-4 hover:underline"
              >
                Use a different email
              </button>
            </div>
          </form>
        )}

        {notice && <p role="status" className="mt-4 text-sm text-foreground-muted">{notice}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      </div>
      <p className="mt-5 text-center text-xs leading-5 text-foreground-muted">
        Prefer not to sign in? <Link to="/" className="underline underline-offset-4">Continue as a guest</Link>.
      </p>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.73 7.18l7.64 5.93c4.46-4.12 7.13-10.2 7.13-17.58Z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.93 23.93 0 0 0 0 21.56l7.98-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.87l-7.64-5.93c-2.12 1.42-4.84 2.27-8.26 2.27-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}
