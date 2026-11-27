import { TEMPLATES } from "./templates";
import { LOCALES } from "./i18n";

/**
 * Deux modèles de notification ajoutés pour les retards :
 *  - late_start    : premier jour de retard (montant majoré + perte de points) ;
 *  - late_reminder : rappels des jours suivants (montant du jour, sans point perdu).
 *
 * Ils sont fusionnés ici, dans les cinq langues, sans toucher aux fichiers de
 * modèles existants. La notification en-app et le push utilisent ce texte.
 */
const FR: Record<string, string> = {
  late_start:
    "Ton prêt est en retard : le montant dû passe à {total} FCFA (+{added} FCFA) et tu perds {points} point(s) de confiance. Il augmentera ensuite de {daily} FCFA par jour de retard. Rembourse au plus vite.",
  late_reminder:
    "Retard jour n°{days} : ton montant dû passe à {total} FCFA (+{added} FCFA aujourd'hui). Rembourse au plus vite pour arrêter la majoration.",
};

const EN: Record<string, string> = {
  late_start:
    "Your loan is overdue: the amount due is now {{total}} FCFA (+{{added}} FCFA) and you lose {{points}} trust point(s). It will then increase by {{daily}} FCFA per late day. Repay as soon as possible.",
  late_reminder:
    "Late day {{days}}: your amount due is now {{total}} FCFA (+{{added}} FCFA today). Repay as soon as possible to stop the surcharge.",
};

const PT: Record<string, string> = {
  late_start:
    "O teu empréstimo está atrasado: o montante devido passa para {{total}} FCFA (+{{added}} FCFA) e perdes {{points}} ponto(s) de confiança. Depois aumenta {{daily}} FCFA por dia de atraso. Reembolsa o mais rápido possível.",
  late_reminder:
    "Dia de atraso n.º {{days}}: o teu montante devido passa para {{total}} FCFA (+{{added}} FCFA hoje). Reembolsa o mais rápido possível para parar o acréscimo.",
};

const ES: Record<string, string> = {
  late_start:
    "Tu préstamo está atrasado: el importe debido pasa a {{total}} FCFA (+{{added}} FCFA) y pierdes {{points}} punto(s) de confianza. Después aumentará {{daily}} FCFA por día de retraso. Devuelve cuanto antes.",
  late_reminder:
    "Día de retraso n.º {{days}}: tu importe debido pasa a {{total}} FCFA (+{{added}} FCFA hoy). Devuelve cuanto antes para detener el recargo.",
};

const AR: Record<string, string> = {
  late_start:
    "قرضك متأخر: أصبح المبلغ المستحق {{total}} FCFA (+{{added}} FCFA) وخسرت {{points}} نقطة ثقة. سيرتفع بعد ذلك بـ {{daily}} FCFA عن كل يوم تأخير. سدّد في أقرب وقت.",
  late_reminder:
    "يوم التأخير رقم {{days}}: أصبح مبلغك المستحق {{total}} FCFA (+{{added}} FCFA اليوم). سدّد في أقرب وقت لإيقاف الزيادة.",
};

Object.assign(TEMPLATES, FR);

const BY_LANG: Record<string, Record<string, string>> = { fr: FR, en: EN, pt: PT, es: ES, ar: AR };
for (const [lang, dict] of Object.entries(BY_LANG)) {
  const locales = LOCALES as unknown as Record<string, Record<string, string>>;
  if (!locales[lang]) locales[lang] = {};
  Object.assign(locales[lang], dict);
}