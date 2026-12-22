"use client";
import Link from "next/link";
import { useLang } from "@/lib/i18n";
import { LEGAL, UPDATED } from "@/lib/legal";

export default function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const { lang } = useLang();
  const doc = LEGAL[kind][lang];
  return (
    <article className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <Link href="/" className="text-sm font-semibold text-brand underline">← Retour Check</Link>
      <h1 className="text-3xl font-extrabold tracking-tight">{doc.title}</h1>
      <p className="text-xs text-slate-500">{UPDATED}</p>
      {doc.sections.map(([h, p]) => (
        <section key={h}><h2 className="font-extrabold">{h}</h2><p className="mt-1 leading-relaxed text-slate-700">{p}</p></section>
      ))}
    </article>
  );
}
