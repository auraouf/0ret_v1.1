"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FormEvent, ReactNode, useEffect, useState } from "react";
import { Logo, Wordmark } from "@/components/Logo";
import Splash from "@/components/Splash";
import { supabase, USE_MOCK_DATA } from "@/lib/data";
import { LangProvider, useLang } from "@/lib/i18n";

type Mode = "signin" | "signup" | "forgot";

/** Mock mode: no login. Supabase mode: sign in / sign up / forgot password / set new password. */
function AuthGate({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const path = usePathname();
  const [ready, setReady] = useState(USE_MOCK_DATA);
  const [signedIn, setSignedIn] = useState(USE_MOCK_DATA);
  const [recovery, setRecovery] = useState(false);
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [agree, setAgree] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false); const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session)).catch(() => {}).finally(() => setReady(true));
    const { data } = supabase.auth.onAuthStateChange((event, s) => { setSignedIn(!!s); if (event === "PASSWORD_RECOVERY") setRecovery(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!ready) return <Splash />;
  if (path === "/terms" || path === "/privacy") return <>{children}</>; // readable before signing up
  if (signedIn && !recovery) return <>{children}</>;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null); setUnconfirmed(false); setBusy(true);
    const auth = supabase!.auth, origin = window.location.origin;
    try {
      if (recovery) {
        if (password.length < 8) throw new Error(t("pwMin"));
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        setRecovery(false); setPassword("");
      } else if (mode === "forgot") {
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: origin });
        if (error) throw error;
        setMsg({ ok: true, text: t("resetSent") });
      } else if (mode === "signup") {
        if (password.length < 8) throw new Error(t("pwMin"));
        const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: origin } });
        if (error) throw error;
        if (!data.session) setMsg({ ok: true, text: t("checkEmail") });   // email confirmation is on
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      const text = (err as Error).message ?? String(err);   // Supabase's own message, shown as is
      setUnconfirmed(/not confirmed/i.test(text));
      setMsg({ ok: false, text });
    }
    setBusy(false);
  };
  const resend = async () => {
    const { error } = await supabase!.auth.resend({ type: "signup", email, options: { emailRedirectTo: window.location.origin } });
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: t("checkEmail") });
  };
  const go = (m: Mode) => { setMode(m); setMsg(null); setUnconfirmed(false); };

  return (
    <form onSubmit={submit} className="mx-auto mt-16 max-w-sm space-y-3 px-4">
      <div className="mb-6 flex flex-col items-center gap-3"><Logo size={60} /><Wordmark className="text-4xl" /></div>
      {!recovery && <input className="field" type="email" required autoComplete="email" placeholder={t("email")} value={email} onChange={(e) => setEmail(e.target.value)} />}
      {(recovery || mode !== "forgot") && (
        <input className="field" type="password" required autoComplete={mode === "signin" ? "current-password" : "new-password"}
          placeholder={recovery ? t("newPassword") : t("password")} value={password} onChange={(e) => setPassword(e.target.value)} />
      )}
      {!recovery && mode === "signup" && (
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>{t("agree")} <Link href="/terms" target="_blank" className="font-semibold text-brand underline">{t("termsL")}</Link> {t("andL")} <Link href="/privacy" target="_blank" className="font-semibold text-brand underline">{t("privacyL")}</Link></span>
        </label>
      )}
      <button className="btn w-full" disabled={busy || (!recovery && mode === "signup" && !agree)}>
        {recovery ? t("setPassword") : mode === "signin" ? t("signIn") : mode === "signup" ? t("signUp") : t("sendReset")}
      </button>
      {msg && <p role="alert" className={`rounded-lg px-3 py-2 text-sm font-medium ${msg.ok ? "bg-[#e6f6ef] text-[#0b6b4b]" : "bg-[#fdecec] text-[#b42318]"}`}>{msg.text}</p>}
      {unconfirmed && <button type="button" onClick={resend} className="text-sm font-semibold text-brand underline">{t("resend")}</button>}
      {!recovery && (
        <div className="flex flex-wrap justify-between gap-2 pt-1 text-sm font-semibold text-slate-600">
          {mode === "signin" ? (<>
            <button type="button" onClick={() => go("signup")} className="underline">{t("signUp")}</button>
            <button type="button" onClick={() => go("forgot")} className="underline">{t("forgot")}</button>
          </>) : <button type="button" onClick={() => go("signin")} className="underline">{mode === "forgot" ? t("backSignIn") : t("haveAccount")}</button>}
        </div>
      )}
    </form>
  );
}

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => { if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return <LangProvider><AuthGate>{children}</AuthGate></LangProvider>;
}
