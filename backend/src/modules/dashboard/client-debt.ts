/**
 * Calcul du solde réellement dû par un client.
 *
 * Seuls les prêts affichés comme remboursables dans l'écran Rembourser
 * (DISBURSED et LATE) constituent une dette. ACCEPTED et DISBURSING sont exclus.
 * Un prêt LATE sans preuve reste comptabilisé, mais est signalé séparément dans les données backend.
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
  // Le total reste toujours calculable : les prêts LATE sans preuve sont
  // comptabilisés conformément au cahier des charges et signalés séparément.
  totalDebt: number;
  unverifiedLateCount: number;
  loans: ClientDebtLoan[];
}


/** Exactement les statuts remboursables dans AidRequestsScreen. */
const REPAYABLE_STATUSES = ["DISBURSED", "LATE"];

/** Construit le détail des prêts dus et leur total, sans double comptage. */
export function buildClientDebtSummary(
  requests: ReadonlyArray<ClientDebtRequest>,
  confirmedLateIds: ReadonlySet<string> = new Set()
): ClientDebtSummary {
  const unverifiedLateCount = requests.filter(
    (request) => request.status === "LATE" && !confirmedLateIds.has(request.id)
  ).length;
  const loans = requests
    .filter((request) => REPAYABLE_STATUSES.includes(request.status))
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
    totalDebt: loans.reduce((sum, loan) => sum + loan.remaining, 0),
    unverifiedLateCount,
    loans,
  };
}
