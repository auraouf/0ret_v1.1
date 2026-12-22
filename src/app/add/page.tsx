"use client";
import OrderForm from "@/components/OrderForm";
import { useLang } from "@/lib/i18n";

export default function AddClient() {
  const { t } = useLang();
  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 pt-8 md:pt-14">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("add")}</h1>
      <OrderForm />
    </div>
  );
}
