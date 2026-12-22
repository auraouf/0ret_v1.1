"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { supabase } from "@/lib/data";
import { Key, useLang } from "@/lib/i18n";

const icons: Record<string, ReactNode> = {
  "/": <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  "/add": <path d="M12 5v14M5 12h14" />,
  "/analytics": <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  "/settings": <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  "/orders": <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />,
};
const items: { href: string; key: Key }[] = [
  { href: "/", key: "check" }, { href: "/add", key: "add" }, { href: "/orders", key: "orders" }, { href: "/analytics", key: "analytics" }, { href: "/settings", key: "settings" },
];
const Icon = ({ d }: { d: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const Brand = () => (
  <div className="flex items-center gap-2.5">
    <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
    </span>
    <span className="text-lg font-extrabold tracking-tight">Retour Check</span>
  </div>
);

export default function Nav() {
  const path = usePathname();
  const { t, lang, setLang } = useLang();
  const toggle = (
    <button onClick={() => setLang(lang === "fr" ? "en" : "fr")} className="rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-bold" aria-label="Language">
      {lang === "fr" ? "EN" : "FR"}
    </button>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-[var(--line)] bg-white p-4 md:flex">
        <div className="mb-8 mt-2 px-2"><Brand /></div>
        <nav className="space-y-1">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition-colors ${path === i.href ? "bg-[#e7f4ef] text-brand" : "text-slate-600 hover:bg-slate-100"}`}>
              <Icon d={icons[i.href]} />{t(i.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 px-2">{toggle}{supabase && <button onClick={() => supabase!.auth.signOut()} className="text-sm font-semibold text-slate-500 underline">{t("signOut")}</button>}</div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--line)] bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <Brand />{toggle}
      </header>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[var(--line)] bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {items.map((i) => (
          <Link key={i.href} href={i.href} className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold ${path === i.href ? "text-brand" : "text-slate-500"}`}>
            {path === i.href && <span className="absolute inset-x-6 top-0 h-0.5 rounded-b bg-brand" />}
            <Icon d={icons[i.href]} />{t(i.key)}
          </Link>
        ))}
      </nav>
    </>
  );
}
