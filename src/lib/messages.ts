import type { Delivery } from "./data";
export type MsgLang = "darija" | "fr" | "ar";
type Vars = { product: string; price: string; delivery: Delivery };

// Edit the wording here. {product}, {price} and delivery are filled from the inputs.
const where: Record<MsgLang, Record<Delivery, string>> = {
  darija: { home: "للدار", stop_desk: "لمكتب Stop-Desk" },
  fr: { home: "à domicile", stop_desk: "en Stop-Desk" },
  ar: { home: "إلى المنزل", stop_desk: "إلى مكتب التوصيل (Stop-Desk)" },
};
export const templates: Record<MsgLang, (v: Vars) => string> = {
  darija: (v) => `السلام عليكم 👋 نحب نأكد معاك الطلبية: ${v.product || "[المنتج]"} بـ ${v.price || "[السعر]"} دج، التوصيل ${where.darija[v.delivery]}. ردلي بـ "نعم" باش نبعتهالك. شكرا 🙏`,
  fr: (v) => `Bonjour 👋 Je confirme votre commande : ${v.product || "[produit]"} à ${v.price || "[prix]"} DA, livraison ${where.fr[v.delivery]}. Répondez « OUI » pour valider l'envoi. Merci !`,
  ar: (v) => `السلام عليكم، نؤكد لكم طلبكم: ${v.product || "[المنتج]"} بسعر ${v.price || "[السعر]"} دج، التوصيل ${where.ar[v.delivery]}. يرجى الرد بـ "نعم" لتأكيد الطلب. شكرًا لثقتكم.`,
};
