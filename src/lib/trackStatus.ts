export type Mapped = "delivered" | "returned" | "pending";

/** Turns a carrier's status text (French or English) into one of our statuses.
 *  Order matters: "Sortie en livraison" / "out_for_delivery" must NOT count as delivered. */
export function mapStatus(label: string): Mapped {
  const s = label.toLowerCase();
  if (/retour|return|rts/.test(s)) return "returned";
  if (/out[_ ]?for|sortie|en (cours de )?livraison|in[_ ]?transit|non[ -]livr|un-?deliver|fail|[ée]chec/.test(s)) return "pending";
  if (/livr[ée]|deliver/.test(s)) return "delivered";
  return "pending";
}
