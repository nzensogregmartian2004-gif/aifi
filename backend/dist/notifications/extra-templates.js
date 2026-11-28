"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const templates_1 = require("./templates");
const i18n_1 = require("./i18n");
/**
 * Deux modèles de notification pour les retards :
 *  - late_start    : premier jour de retard (reste à payer + majoration + perte de points) ;
 *  - late_reminder : rappels des jours suivants (reste à payer + majoration du jour).
 * {total} = reste à payer réel, remboursements déjà déduits.
 */
const FR = {
    late_start: "Retard de remboursement : le délai de grâce est terminé. Ton reste à payer est maintenant {total} FCFA (+{added} FCFA de majoration) et tu perds {points} point(s) de confiance. Rembourse au plus vite.",
    late_reminder: "Retard jour n°{days} : ton reste à payer est maintenant {total} FCFA (+{added} FCFA aujourd'hui). Chaque jour de retard ajoute {daily} FCFA sur ce qui reste à payer.",
};
const EN = {
    late_start: "Overdue repayment: the grace period is over. Your remaining amount is now {{total}} FCFA (+{{added}} FCFA late charge) and you lose {{points}} trust point(s). Repay as soon as possible.",
    late_reminder: "Late day {{days}}: your remaining amount is now {{total}} FCFA (+{{added}} FCFA today). Each late day adds {{daily}} FCFA on what you still have to repay.",
};
const PT = {
    late_start: "Reembolso em atraso: o período de tolerância terminou. O teu restante é agora {{total}} FCFA (+{{added}} FCFA de encargos) e perdes {{points}} ponto(s) de confiança. Reembolsa o mais rápido possível.",
    late_reminder: "Dia de atraso n.º {{days}}: o teu restante é agora {{total}} FCFA (+{{added}} FCFA hoje). Cada dia de atraso acrescenta {{daily}} FCFA sobre o que ainda deves.",
};
const ES = {
    late_start: "Reembolso atrasado: terminó el periodo de gracia. Tu restante es ahora {{total}} FCFA (+{{added}} FCFA de recargo) y pierdes {{points}} punto(s) de confianza. Devuelve cuanto antes.",
    late_reminder: "Día de retraso n.º {{days}}: tu restante es ahora {{total}} FCFA (+{{added}} FCFA hoy). Cada día de retraso añade {{daily}} FCFA sobre lo que aún debes.",
};
const AR = {
    late_start: "تأخر في التسديد: انتهت فترة السماح. المتبقي عليك الآن {{total}} FCFA (+{{added}} FCFA رسوم تأخير) وخسرت {{points}} نقطة ثقة. سدّد في أقرب وقت.",
    late_reminder: "يوم التأخير رقم {{days}}: المتبقي عليك الآن {{total}} FCFA (+{{added}} FCFA اليوم). كل يوم تأخير يضيف {{daily}} FCFA على ما تبقى دفعه.",
};
Object.assign(templates_1.TEMPLATES, FR);
const BY_LANG = { fr: FR, en: EN, pt: PT, es: ES, ar: AR };
for (const [lang, dict] of Object.entries(BY_LANG)) {
    const locales = i18n_1.LOCALES;
    if (!locales[lang])
        locales[lang] = {};
    Object.assign(locales[lang], dict);
}
