// TEMPLATE TEXT. Replace the placeholders below and have a lawyer review it before launch
// (Algerian law 18-07 on personal data applies).
export const APP_NAME = "Retour Check";
export const CONTACT_EMAIL = "contact@your-domain.dz";
export const UPDATED = "2026-12-22";

type Doc = { title: string; sections: [string, string][] };
export const LEGAL: Record<"terms" | "privacy", Record<"en" | "fr", Doc>> = {
  terms: {
    en: { title: "Terms of use", sections: [
      ["Purpose", `${APP_NAME} helps online sellers who ship cash-on-delivery orders in Algeria check how reliable a delivery contact has been, and log their own order outcomes.`],
      ["Who can use it", "Professional sellers aged 18 or over. You are responsible for your account and for everything done with it."],
      ["Honest reporting", "Only log real orders and real outcomes. Do not enter false returns, target a person out of spite, or try to harm a competitor's customers. Accounts that do so are removed."],
      ["Indicative information only", "A badge (New, Reliable, Caution, High Return Risk) is a statistical indication from sellers' past orders. It is not a judgement about a person. You alone decide whether to ship, call first or cancel."],
      ["No personal details shared", "Other sellers never see who reported a number, nor any name, address or order detail. Only the badge and aggregate counts are shown."],
      ["Limits", "The service is provided as is. We do not guarantee that a badge is complete or correct, and we are not liable for losses from shipping decisions."],
      ["Removal requests", `A person who believes they are wrongly flagged can write to ${CONTACT_EMAIL}. We review and, where justified, correct or remove the data.`],
      ["Changes and closing", "We may update these terms or suspend accounts that break them. You can delete your account at any time in Settings."],
    ] },
    fr: { title: "Conditions d'utilisation", sections: [
      ["Objet", `${APP_NAME} aide les vendeurs en ligne qui expédient en paiement à la livraison en Algérie à vérifier la fiabilité d'un contact de livraison et à enregistrer l'issue de leurs propres commandes.`],
      ["Qui peut l'utiliser", "Les vendeurs professionnels de 18 ans ou plus. Vous êtes responsable de votre compte et de tout ce qui en est fait."],
      ["Déclarations honnêtes", "N'enregistrez que de vraies commandes et de vrais résultats. Il est interdit de saisir de faux retours, de viser une personne par malveillance ou de nuire aux clients d'un concurrent. Les comptes concernés sont supprimés."],
      ["Information indicative", "Un badge (Nouveau, Fiable, Prudence, Risque de retour élevé) est une indication statistique tirée des commandes passées des vendeurs. Ce n'est pas un jugement sur une personne. Vous décidez seul d'expédier, d'appeler d'abord ou d'annuler."],
      ["Aucun détail personnel partagé", "Les autres vendeurs ne voient jamais qui a signalé un numéro, ni aucun nom, adresse ou détail de commande. Seuls le badge et des compteurs agrégés sont affichés."],
      ["Limites", "Le service est fourni tel quel. Nous ne garantissons pas qu'un badge soit complet ou exact et nous ne sommes pas responsables des pertes liées à vos décisions d'expédition."],
      ["Demandes de suppression", `Toute personne qui estime être signalée à tort peut écrire à ${CONTACT_EMAIL}. Nous examinons la demande et, si elle est justifiée, corrigeons ou supprimons les données.`],
      ["Modifications et clôture", "Nous pouvons modifier ces conditions ou suspendre les comptes qui ne les respectent pas. Vous pouvez supprimer votre compte à tout moment dans Réglages."],
    ] },
  },
  privacy: {
    en: { title: "Privacy policy", sections: [
      ["What we collect", "Your account email, and the orders you log: customer name, phone, social account, wilaya/commune, amounts, shipping fee, tracking code and status. If you connect a courier, your courier keys."],
      ["What is shared", "Customer identifiers are turned into salted one-way hashes. Other sellers can only get a badge and counts (for example, returns in the last 90 days). They never see your orders, your name, or who reported what."],
      ["Who sees your data", "Only you see your orders. The service runs on Supabase (database and login) and Vercel (hosting). Courier keys are encrypted and are used only to track your own parcels."],
      ["How long we keep it", "Return signals count for 90 days in the badge. Your orders stay until you delete them or delete your account."],
      ["Your rights", `You can view, edit and delete your orders in the app, and delete your account and all its data in Settings. For access, correction or objection requests, including by a customer concerned by a record, write to ${CONTACT_EMAIL}.`],
      ["Security", "Connections use HTTPS, access to rows is restricted per seller, and lookups are rate-limited to prevent scraping."],
      ["Contact", `${CONTACT_EMAIL}`],
    ] },
    fr: { title: "Politique de confidentialité", sections: [
      ["Ce que nous collectons", "L'e-mail de votre compte et les commandes que vous enregistrez : nom du client, téléphone, compte social, wilaya/commune, montants, frais de livraison, code de suivi et statut. Si vous connectez un transporteur, ses clés."],
      ["Ce qui est partagé", "Les identifiants clients sont transformés en empreintes irréversibles salées. Les autres vendeurs n'obtiennent qu'un badge et des compteurs (par exemple, retours sur 90 jours). Ils ne voient jamais vos commandes, votre nom, ni qui a signalé quoi."],
      ["Qui voit vos données", "Vous seul voyez vos commandes. Le service fonctionne sur Supabase (base de données et connexion) et Vercel (hébergement). Les clés des transporteurs sont chiffrées et servent uniquement à suivre vos propres colis."],
      ["Durée de conservation", "Les retours comptent 90 jours dans le badge. Vos commandes restent jusqu'à ce que vous les supprimiez ou supprimiez votre compte."],
      ["Vos droits", `Vous pouvez consulter, modifier et supprimer vos commandes dans l'application, et supprimer votre compte et toutes ses données dans Réglages. Pour toute demande d'accès, de rectification ou d'opposition, y compris par un client concerné par un enregistrement, écrivez à ${CONTACT_EMAIL}.`],
      ["Sécurité", "Connexions en HTTPS, accès aux lignes limité à chaque vendeur, et nombre de vérifications limité pour empêcher l'aspiration des données."],
      ["Contact", `${CONTACT_EMAIL}`],
    ] },
  },
};
