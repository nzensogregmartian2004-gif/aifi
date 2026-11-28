/**
 * Calcul du solde réellement dû par un client.
 *
 * Seuls les prêts effectivement décaissés (DISBURSED) ou en retard (LATE)
 * constituent une dette. ACCEPTED et DISBURSING ne prouvent pas encore que les
 * fonds ont été reçus par le client.
 *
 * `amountDue` est le montant dû de référence : il contient déjà les frais de
 * service/intérêts fixés à la création et les majorations ajoutées par le job
 * de retard. `lateSurchargeAmount` est informatif et ne doit PAS être ajouté une
 * seconde fois. Les remboursements ne sont déduits qu'après leur enregistrement
 * dans Repayment (les déclarations encore en attente ne sont pas des paiements
 * confirmés).
 */

export interface ClientDebtRequest {
  id: string;
  amount: number;
  amountDue: number;
  status: string;
  dueDate?: Date | null;
  lateSurchargeAmount?: number | null;
  repayments: ReadonlyArray<{ amount: number }>;
}

export interface ClientDebtLoan {
  id: string;
  amount: number;
  amountDue: number;
  repaid: number;
  remaining: number;
  dueDate: Date | null;
  status: string;
  isLate: boolean;
  lateSurchargeAmount: number;
}

export interface ClientDebtSummary {
  // null lorsque des prêts LATE n'ont aucune preuve de décaissement :
  // afficher un total partiel comme s'il était exact serait trompeur.
  totalDebt: number | null;
  unverifiedLateCount: number;
  loans: ClientDebtLoan[];
}


/** Demandes acceptées : leur reste dû est affiché dans Remboursement, donc compté ici. */
const ACCEPTED_STATUSES = ["ACCEPTED", "DISBURSING", "DISBURSED", "LATE"];

/** Construit le détail des prêts dus et leur total, sans double comptage. */
export function buildClientDebtSummary(
  requests: ReadonlyArray<ClientDebtRequest>,
  confirmedLateIds: ReadonlySet<string> = new Set()
): ClientDebtSummary {
  const unverifiedLateCount = requests.filter(
    (request) => request.status === "LATE" && !confirmedLateIds.has(request.id)
  ).length;
  const loans = requests
    .filter((request) => ACCEPTED_STATUSES.includes(request.status) && (request.status !== "LATE" || confirmedLateIds.has(request.id)))
    .map((request): ClientDebtLoan => {
      const repaid = request.repayments.reduce((sum, repayment) => sum + repayment.amount, 0);
      return {
        id: request.id,
        amount: request.amount,
        amountDue: request.amountDue,
        repaid,
        remaining: Math.max(0, request.amountDue - repaid),
        dueDate: request.dueDate ?? null,
        status: request.status,
        isLate: request.status === "LATE",
        lateSurchargeAmount: request.lateSurchargeAmount ?? 0,
      };
    });

  return {
    totalDebt: unverifiedLateCount > 0 ? null : loans.reduce((sum, loan) => sum + loan.remaining, 0),
    unverifiedLateCount,
    loans,
  };
}
