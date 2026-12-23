"use client";
import { Logo } from "@/components/Logo";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-[70vh] place-items-center px-4 text-center">
      <div className="space-y-4">
        <div className="mx-auto w-fit"><Logo size={56} /></div>
        <h1 className="text-2xl font-extrabold tracking-tight">Une erreur est survenue · Something went wrong</h1>
        <button onClick={reset} className="btn">Réessayer · Try again</button>
      </div>
    </div>
  );
}
