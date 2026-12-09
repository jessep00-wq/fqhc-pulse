import { useEffect, useState, useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate, useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Check, Circle, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/Logo";
import { BRAND } from "@/lib/brand";
import { captureFromUrl, readPlanIntent, appendPlanToUrl } from "@/lib/planIntent";
import { parsePlanSelection } from "@/lib/pricingPlans";
import { trackAnonEvent } from "@/lib/trackEvent";
import { authErrorMessage, parseAuthLink } from "@/lib/authLinkParams";
import { useResendCooldown } from "@/hooks/useResendCooldown";

import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useUserRole } from "@/hooks/useUserRole";
import { useOrg } from "@/contexts/OrgContext";
import { Navigate, Link } from "@/lib/router-compat";

type StaffRole = "Front Desk" | "MA/RN" | "Provider" | "Care Coordinator" | "QI Manager" | "Quality Director" | "Administrator";
const ROLES: StaffRole[] = ["Front Desk", "MA/RN", "Provider", "Care Coordinator", "QI Manager", "Quality Director", "Administrator"];

const passwordRules = [
  { label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { label: "Contains uppercase letter", test: (p: string) => /[A-Z]/.test(p) },
  { label: "Contains lowercase letter", test: (p: string) => /[a-z]/.test(p) },
  { label: "Contains a number", test: (p: string) => /\d/.test(p) },
];

export default function Auth() {
  const { session, loading: authLoading } = useAuth();
  const { isAdmin, loading: roleLoading } = useUserRole();
  const { hasOrg, loading: orgLoading } = useOrg();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(!searchParams.get("signup"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [staffRole, setStaffRole] = useState<StaffRole>("QI Manager");
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showVerifyEmail, setShowVerifyEmail] = useState(false);
  // Populated when an auth email link failed (expired / already used) and the
  // landing page forwarded the failure here.
  const [linkError, setLinkError] = useState<{ code: string; description: string } | null>(() => {
    const code = searchParams.get("authError");
    if (!code) return null;
    return { code, description: searchParams.get("authErrorDescription") ?? "" };
  });

  const passwordValid = useMemo(
    () => passwordRules.every((r) => r.test(password)),
    [password]
  );

  // Plan context carried over from /pricing. Validated against the plan
  // catalog — unknown values render no summary rather than a wrong one.
  const planParam = searchParams.get("plan");
  const billingParam = searchParams.get("billing");
  const selectedPlan = useMemo(() => {
    const fromUrl = parsePlanSelection(planParam, billingParam);
    if (fromUrl) return fromUrl;
    const stored = readPlanIntent();
    return stored ? parsePlanSelection(stored.priceId, stored.billing) : null;
  }, [planParam, billingParam]);


  // Preserve `?next=` for OAuth consent (MCP) or any other same-origin
  // relative return path. Reject non-relative values to avoid open redirects.
  const nextParam = searchParams.get("next");
  const safeNext = useMemo(() => {
    if (!nextParam) return null;
    if (!nextParam.startsWith("/") || nextParam.startsWith("//")) return null;
    return nextParam;
  }, [nextParam]);
  const withNext = (path: string) =>
    safeNext ? `${path}?next=${encodeURIComponent(safeNext)}` : path;
  // Single source for the confirmation-link redirect so signup and every
  // resend send people to the same place.
  const confirmRedirectUrl = () =>
    appendPlanToUrl(`${window.location.origin}${withNext("/auth")}`, readPlanIntent());

  const resendCooldown = useResendCooldown();

  // A confirmation link that is expired or already used can redirect straight
  // to /auth with the error in the hash or query (not only via the homepage
  // forwarder). Pick it up here and clear it from the address bar.
  useEffect(() => {
    if (searchParams.get("authError")) return;
    const intent = parseAuthLink(window.location.href);
    if (intent?.kind !== "error") return;
    setLinkError({ code: intent.code, description: intent.description });
    setIsLogin(true);
    window.history.replaceState(null, "", `${window.location.pathname}${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Capture incoming ?plan=&billing= from /pricing → relay through signup,
  // email verification, and onboarding so we can launch checkout afterward.
  useEffect(() => {
    captureFromUrl(searchParams);
  }, [searchParams]);

  // Strip auth tokens from the URL once Supabase has consumed them so they
  // don't linger for analytics, history, or screenshots. Non-auth params like
  // ?plan=, ?signup=, and ?authError= are left untouched unless an auth token
  // is present, in which case the whole fragment is removed.
  useEffect(() => {
    if (!session) return;
    const search = window.location.search;
    const hash = window.location.hash;
    const hasAuthToken =
      /(?:^|[?&])(access_token|refresh_token|code)=/.test(search) ||
      /(?:^|[#&])(access_token|refresh_token)=/.test(hash);
    if (hasAuthToken) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [session]);

  // While auth or org state is still resolving for a signed-in visitor,
  // show a spinner instead of rendering the auth form (avoids flash).
  // While auth or org state is still resolving for a signed-in visitor,
  // show a spinner instead of rendering the auth form (avoids flash).
  if (session && (authLoading || orgLoading || roleLoading)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  // If a same-origin `next` is present (e.g. MCP OAuth consent), always
  // honor it — including for founder admins — so the connector flow completes.
  if (session && !authLoading && !roleLoading && safeNext) {
    return <Navigate to={safeNext} replace />;
  }
  // Founder admins go straight to the admin console — they don't have
  // (and don't need) an organization of their own.
  if (session && !authLoading && !roleLoading && isAdmin) {
    return <Navigate to="/admin" replace />;
  }
  // Always hand authenticated non-admin users off to /dashboard.
  // ProtectedRoute owns the /onboarding decision.
  if (session && !authLoading && !orgLoading) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleLogin = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      // If the user came from /pricing with a plan intent, let the
      // post-login dashboard/onboarding redirect logic pick it up.
      navigate(safeNext ?? "/dashboard");
    }
  };


  const handleSignUp = async () => {
    if (!passwordValid) {
      toast.error("Please meet all password requirements.");
      return;
    }
    if (!agreedToTerms) {
      toast.error("Please agree to the Terms of Service and Privacy Policy.");
      return;
    }
    setLoading(true);
    const intent = readPlanIntent();
    trackAnonEvent("signup_started", intent ? { priceId: intent.priceId } : undefined);
    const { error, data } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, staff_role: staffRole },
        emailRedirectTo: confirmRedirectUrl(),
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      trackAnonEvent("signup_completed", {
        priceId: intent?.priceId,
        userId: data?.user?.id,
      });
      // Also mark this signup so AuthContext can log a DB-backed
      // signup_completed once the user has an authenticated session
      // (email-verify flow means no session exists here).
      try {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(
            "mw_pending_signup_completed",
            JSON.stringify({ priceId: intent?.priceId ?? null }),
          );
        }
      } catch {
        // best-effort
      }
      // Welcome email is sent server-side by the `send-welcome-email` edge
      // function on first SIGNED_IN (see AuthContext) — do not invoke
      // `send-email` here with client-supplied HTML, which would let any
      // authenticated user push arbitrary HTML through the email pipeline.
      // The signup itself just sent an email, so the resend button starts
      // in its cooldown (the auth service rejects resends inside 60s).
      resendCooldown.start();
      setShowVerifyEmail(true);
    }
  };


  const handleForgotPassword = async () => {
    if (!email) {
      toast.error("Enter your email first");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Password reset link sent to your email");
      setShowForgot(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      toast.error("Enter your email below, then resend.");
      return;
    }
    if (resendCooldown.coolingDown) return;
    setLoading(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmRedirectUrl() },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      resendCooldown.start();
      toast.success("New confirmation email sent. Check your inbox and spam folder, and use the newest link.");
      setLinkError(null);
    }
  };

  const handleGoogleSignIn = async () => {
    // Point OAuth back to /auth so the post-login redirect logic above
    // (founder_admin → /admin, otherwise → /dashboard) runs after the
    // session is hydrated. Sending OAuth directly to /dashboard caused a
    // brief "sign-in" flash for founder accounts before the session settled.
    const { error } = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}${withNext("/auth")}`,
    });
    if (error) toast.error("Google sign-in failed. Please try again.");
  };

  const signupDisabled = loading || !passwordValid || !agreedToTerms;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Helmet>
        <title>
          {showForgot
            ? "Reset Password | MeasureWise"
            : isLogin
              ? "Sign In | MeasureWise"
              : "Start Your Free Trial | MeasureWise"}
        </title>
        <meta
          name="description"
          content="Sign in or start a 14-day MeasureWise free trial: PDSA cycles, UDS measure tracking, and HRSA audit readiness for FQHC quality teams."
        />
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <h1 className="sr-only">
        {showForgot ? "Reset your MeasureWise password" : isLogin ? "Sign in to MeasureWise" : "Create your MeasureWise account"}
      </h1>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Link to="/" aria-label="Back to MeasureWise home" className="inline-flex">
              <Logo size="md" className="justify-center" />
            </Link>
          </div>
          <CardTitle className="text-xl">{BRAND.name}</CardTitle>
          <CardDescription>
            {showForgot ? "Reset your password" : "Quality operations, simplified for FQHCs"}
          </CardDescription>
          {!showForgot && !isLogin && (
            <p className="pt-2 text-sm font-medium text-primary">
              14 days free, no card to start.
            </p>
          )}
        </CardHeader>
        {!showForgot && !isLogin && selectedPlan && (
          <div className="px-6 -mt-2 mb-4">
            <div className="rounded-lg border border-primary/25 bg-primary/5 p-4 text-left">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                    Selected plan
                  </p>
                  <p className="text-sm font-semibold text-foreground mt-1">
                    {selectedPlan.plan.name} · {selectedPlan.billing === "annual" ? "Annual billing" : "Monthly billing"}
                  </p>
                  <p className="text-sm text-muted-foreground">{selectedPlan.monthlyDisplay}</p>
                </div>
                <Link
                  to="/pricing"
                  className="shrink-0 text-xs font-medium text-primary underline underline-offset-2 hover:text-primary/80"
                >
                  Change plan
                </Link>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                14-day free trial. No card required to start, {selectedPlan.billingTiming}. Cancel anytime before the trial ends.
              </p>
            </div>
          </div>
        )}

        <CardContent className="space-y-4">
          {linkError && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 space-y-3">
              <div className="flex gap-2">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-destructive" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-destructive">Link expired or already used</p>
                  <p className="text-xs text-muted-foreground">
                    {authErrorMessage(linkError.code, linkError.description)}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleResendConfirmation}
                  disabled={loading || resendCooldown.coolingDown}
                >
                  {resendCooldown.coolingDown
                    ? `Resend available in ${resendCooldown.remaining}s`
                    : "Resend confirmation email"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setShowForgot(true);
                    setLinkError(null);
                  }}
                >
                  Reset my password
                </Button>
              </div>
            </div>
          )}
          {showVerifyEmail ? (

            <div className="flex flex-col items-center text-center py-6 space-y-4">
              <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                <Check className="h-7 w-7 text-primary" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">Check your email</h3>
                <p className="text-sm text-muted-foreground max-w-xs">
                  We sent a verification link to <span className="font-medium text-foreground">{email}</span>. Click the link to activate your account.
                </p>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  Not there after a minute or two? Check your spam or junk folder for an email from MeasureWise.
                </p>
              </div>
              <div className="flex flex-col items-center gap-2" aria-live="polite">
                <Button
                  onClick={handleResendConfirmation}
                  disabled={loading || resendCooldown.coolingDown}
                >
                  {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  {resendCooldown.coolingDown
                    ? `Resend available in ${resendCooldown.remaining}s`
                    : "Resend confirmation email"}
                </Button>
              </div>
              <Button variant="outline" onClick={() => { setShowVerifyEmail(false); setIsLogin(true); }}>
                Back to Sign In
              </Button>
            </div>
          ) : showForgot ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="reset-email">Email</Label>
                <Input id="reset-email" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@clinic.org" />
              </div>
              <Button className="w-full" onClick={handleForgotPassword} disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Send Reset Link
              </Button>
              <Button variant="link" className="w-full" onClick={() => setShowForgot(false)}>
                Back to sign in
              </Button>
            </>
          ) : (
            <>
              {/* Google SSO */}
              <Button
                variant="outline"
                className="w-full"
                onClick={handleGoogleSignIn}
                disabled={loading}
              >
                <svg className="h-5 w-5 mr-2" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                Sign in with Google
              </Button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">or</span>
                </div>
              </div>

              {!isLogin && (
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full name</Label>
                  <Input
                    id="fullName"
                    name="name"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Jane Smith"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="email">Work email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@clinic.org"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pr-11"
                    aria-describedby={!isLogin ? "password-requirements" : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex h-full w-11 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {!isLogin && (
                  <div id="password-requirements">
                    <p className="sr-only">
                      Password must be at least 8 characters and include an uppercase letter, a
                      lowercase letter, and a number.
                    </p>
                    {password.length > 0 && (
                      <ul className="space-y-1 mt-2" aria-live="polite">
                        {passwordRules.map((rule) => {
                          const passed = rule.test(password);
                          return (
                            <li key={rule.label} className="flex items-center gap-2 text-xs">
                              {passed ? (
                                <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                              ) : (
                                <Circle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                              )}
                              <span className={passed ? "text-success" : "text-muted-foreground"}>
                                {rule.label}
                                <span className="sr-only">{passed ? ", met" : ", not met yet"}</span>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
              {!isLogin && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="staffRole">Your role</Label>
                    <Select value={staffRole} onValueChange={(v) => setStaffRole(v as StaffRole)}>
                      <SelectTrigger id="staffRole" aria-label="Your role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-start gap-2">
                    <Checkbox
                      id="terms"
                      checked={agreedToTerms}
                      onCheckedChange={(c) => setAgreedToTerms(c === true)}
                      className="mt-0.5"
                    />
                    <label htmlFor="terms" className="text-xs text-muted-foreground leading-relaxed">
                      I agree to the{" "}
                      <Link to="/terms" target="_blank" className="underline text-primary hover:text-primary/80">
                        Terms of Service
                      </Link>{" "}
                      and{" "}
                      <Link to="/privacy" target="_blank" className="underline text-primary hover:text-primary/80">
                        Privacy Policy
                      </Link>
                    </label>
                  </div>
                </>
              )}

              <Button
                className="w-full"
                onClick={isLogin ? handleLogin : handleSignUp}
                disabled={isLogin ? loading : signupDisabled}
              >
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {isLogin ? "Sign In" : "Create Account"}
              </Button>
              {isLogin && (
                <Button variant="link" className="w-full text-xs" onClick={() => setShowForgot(true)}>
                  Forgot password?
                </Button>
              )}
              <Button variant="ghost" className="w-full text-sm" onClick={() => setIsLogin(!isLogin)}>
                {isLogin ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
