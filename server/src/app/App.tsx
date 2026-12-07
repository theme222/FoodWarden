import { RotateCcw } from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import useSWR from "swr";
import { ConfirmationProvider } from "@/components/confirmation";
import { PageErrorBoundary } from "@/components/page-error-boundary";
import { SessionCache } from "@/components/session-cache";
import { StatusAlert } from "@/components/status-alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import {
  fetchAuthState,
  safeNextPath,
  signInDestination,
  signInDevBypass,
  signInWithGoogle,
  signOutSession,
  type SessionUser,
} from "@/features/auth/auth-client";
import { SignInPanel } from "@/features/auth/SignInPage";
import { useFridges } from "@/features/fridges/useFridges";
import { words } from "@/i18n/words";
import { subscribeSessionExpired } from "@/lib/api";
import { readStorage, writeStorage } from "@/lib/browser";
import { applyColorTheme, readStoredColorTheme } from "@/lib/theme";
import type { ColorTheme, Language } from "@/lib/types";
import { AppHeader } from "./AppHeader";

const MyAccount = lazy(() =>
  import("@/features/account/MyAccount").then((module) => ({
    default: module.MyAccount,
  })),
);
const FridgeHub = lazy(() =>
  import("@/features/fridges/FridgeHubPage").then((module) => ({
    default: module.FridgeHub,
  })),
);
const FridgePage = lazy(() =>
  import("./fridge-workspace/FridgeWorkspace").then((module) => ({
    default: module.FridgePage,
  })),
);

function SignedIn({
  user,
  language,
  colorTheme,
  nextPath,
  onLanguageChange,
  onColorThemeChange,
}: {
  user: SessionUser;
  language: Language;
  colorTheme: ColorTheme;
  nextPath: string | null;
  onLanguageChange: (next: Language) => void;
  onColorThemeChange: (next: ColorTheme) => void;
}) {
  const t = words[language];
  const live = useFridges(user.id);
  const warning = live.error ? (
    <StatusAlert
      action={
        <Button type="button" size="sm" variant="outline" onClick={live.reload}>
          <RotateCcw size={15} aria-hidden="true" />
          {language === "th" ? "ลองใหม่" : "Retry"}
        </Button>
      }
    >
      {live.data
        ? language === "th"
          ? "อัปเดตรายการตู้เย็นไม่สำเร็จ กำลังแสดงข้อมูลล่าสุดที่มี"
          : "Could not refresh fridges. Showing the last available data."
        : t.failed}
    </StatusAlert>
  ) : null;
  if (!live.data)
    return (
      warning ?? (
        <div className="grid gap-3">
          <output className="sr-only">{t.loading}</output>
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-36 w-full" />
        </div>
      )
    );
  const rootDestination =
    nextPath && nextPath !== "/api/reference" ? nextPath : "/fridges";
  return (
    <>
      {warning}
      <Suspense
        fallback={
          <div className="grid gap-3">
            <output className="sr-only">{t.loading}</output>
            <Skeleton className="h-36 w-full" />
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Navigate to={rootDestination} replace />} />
          <Route
            path="/fridges"
            element={
              <FridgeHub
                fridges={live.data}
                language={language}
                onCreated={live.reload}
              />
            }
          />
          <Route
            path="/fridges/:fridgeId/me"
            element={<Navigate to="/me" replace />}
          />
          <Route
            path="/fridges/:fridgeId/*"
            element={
              <FridgePage
                fridges={live.data}
                language={language}
                onFridgesChanged={live.reload}
              />
            }
          />
          <Route
            path="/me"
            element={
              <Suspense
                fallback={
                  <div className="mx-auto grid w-full max-w-3xl gap-3">
                    <output className="sr-only">{t.loading}</output>
                    <Skeleton className="h-9 w-40" />
                    <Skeleton className="h-44 w-full" />
                  </div>
                }
              >
                <MyAccount
                  language={language}
                  colorTheme={colorTheme}
                  onLanguageChange={onLanguageChange}
                  onColorThemeChange={onColorThemeChange}
                />
              </Suspense>
            }
          />
          <Route path="*" element={<Navigate to="/fridges" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export function App() {
  const location = useLocation();
  const [language, setLanguage] = useState<Language>(() =>
    readStorage("foodwarden_locale") === "en" ? "en" : "th",
  );
  const [colorTheme, setColorTheme] =
    useState<ColorTheme>(readStoredColorTheme);
  const auth = useSWR("foodwarden-auth", () => fetchAuthState(), {
    revalidateOnFocus: false,
    dedupingInterval: 30_000,
    errorRetryCount: 2,
  });
  const user = auth.data?.user ?? (auth.data || auth.error ? null : undefined);
  const config = auth.data?.config ?? null;
  const [failed, setFailed] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const t = words[language];
  const th = language === "th";
  const nextPath =
    location.pathname === "/"
      ? safeNextPath(new URLSearchParams(location.search).get("next"))
      : null;
  const redirectingToWorkerDoc = Boolean(user && nextPath === "/api/reference");

  useEffect(() => {
    document.documentElement.lang = language;
    writeStorage("foodwarden_locale", language);
  }, [language]);

  const revalidatingAuthRef = useRef(false);
  const handleSessionExpired = useEffectEvent(() => {
    if (!user || revalidatingAuthRef.current) return;
    revalidatingAuthRef.current = true;
    void Promise.resolve(auth.mutate())
      .catch(() => {})
      .finally(() => {
        revalidatingAuthRef.current = false;
      });
  });

  useEffect(() => subscribeSessionExpired(() => handleSessionExpired()), []);

  useEffect(() => {
    applyColorTheme(colorTheme);
  }, [colorTheme]);

  useEffect(() => {
    if (redirectingToWorkerDoc) {
      window.location.assign("/api/reference");
    }
  }, [redirectingToWorkerDoc]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.hash]);

  const refreshAuth = async () => {
    await auth.mutate();
    setFailed(false);
  };

  async function loginGoogle() {
    if (signingIn) return;
    setSigningIn(true);
    setFailed(false);
    try {
      await signInWithGoogle(signInDestination(location));
    } catch {
      setFailed(true);
      setSigningIn(false);
    }
  }

  async function loginDev() {
    if (signingIn) return;
    setSigningIn(true);
    setFailed(false);
    try {
      await signInDevBypass();
      await refreshAuth();
    } catch {
      setFailed(true);
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    try {
      await signOutSession();
      await auth.mutate(
        (state) => (state ? { ...state, user: null } : undefined),
        { revalidate: false },
      );
    } catch {
      setFailed(true);
    }
  }

  return (
    <ConfirmationProvider language={language}>
      <div className="flex min-h-svh min-w-[320px] flex-col">
        <a className="skip-to-content" href="#main-content">
          {th ? "ข้ามไปยังเนื้อหาหลัก" : "Skip to main content"}
        </a>
        <AppHeader
          user={user}
          language={language}
          onLanguageChange={() => setLanguage(language === "th" ? "en" : "th")}
          onSignOut={handleSignOut}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col gap-5 px-4 pt-5 pb-6 outline-none has-[[data-slot=simulator-workspace]]:max-w-7xl max-md:has-[nav[data-slot=bottom-nav]]:pb-nav-safe sm:px-6 md:pb-10"
        >
          <PageErrorBoundary resetKey={location.pathname} language={language}>
            {(failed || auth.error) && (
              <StatusAlert
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void refreshAuth().catch(() => setFailed(true))
                    }
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    {th ? "ลองใหม่" : "Retry"}
                  </Button>
                }
              >
                {t.failed}
              </StatusAlert>
            )}
            {auth.error && !auth.data ? null : user === undefined ||
              redirectingToWorkerDoc ? (
              <div className="grid gap-3">
                <output className="sr-only">{t.loading}</output>
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-44 w-full" />
              </div>
            ) : user ? (
              <SessionCache key={user.id}>
                <SignedIn
                  user={user}
                  language={language}
                  colorTheme={colorTheme}
                  nextPath={nextPath}
                  onLanguageChange={setLanguage}
                  onColorThemeChange={setColorTheme}
                />
              </SessionCache>
            ) : (
              <SignInPanel
                config={config}
                language={language}
                signingIn={signingIn}
                onGoogle={loginGoogle}
                onDev={loginDev}
              />
            )}
          </PageErrorBoundary>
        </main>
        <Toaster />
      </div>
    </ConfirmationProvider>
  );
}
