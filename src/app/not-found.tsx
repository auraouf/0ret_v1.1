import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="grid min-h-[70vh] place-items-center px-4 text-center">
      <div className="space-y-4">
        <div className="mx-auto w-fit"><Logo size={56} /></div>
        <h1 className="text-4xl font-extrabold tracking-tight">404</h1>
        <p className="text-slate-600">Page introuvable · Page not found</p>
        <Link href="/" className="btn inline-grid place-items-center">0ret</Link>
      </div>
    </div>
  );
}
