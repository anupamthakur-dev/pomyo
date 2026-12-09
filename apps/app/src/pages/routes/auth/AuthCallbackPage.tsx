import { Navigate, useSearchParams } from "react-router";
import { useAuth } from "../../../features/auth";

export default function AuthCallbackPage() {
  const { session, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedPath = searchParams.get("next");
  const destination = requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
    ? requestedPath
    : "/workspace";

  if (isLoading) {
    return (
      <main className="grid min-h-[60vh] place-items-center px-6">
        <p role="status" className="text-sm text-foreground-muted">Completing Google sign-in…</p>
      </main>
    );
  }

  return session
    ? <Navigate to={destination} replace />
    : <Navigate to="/auth" replace state={{ authError: "Google sign-in was not completed. Please try again." }} />;
}
