// Single source of truth for turning a statement's bills + payments into a
// chronological debit/credit ledger with a running balance — shared by the
// on-screen preview and the PDF export so the two never drift apart.
export function buildStatementEntries(bills, payments, openingBalancePesewas) {
  const entries = [
    ...bills.map((bill) => ({
      date: bill.confirmedAt,
      description: `Bill — ${bill.Term?.name || 'Term fees'}`,
      debitPesewas: bill.totalPesewas,
      creditPesewas: 0,
    })),
    ...payments.map((payment) => ({
      date: payment.paidDate,
      description: `Payment — ${payment.receiptNumber}`,
      debitPesewas: 0,
      creditPesewas: payment.amountPesewas,
    })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date));

  let runningBalancePesewas = openingBalancePesewas;
  return entries.map((entry) => {
    runningBalancePesewas += entry.debitPesewas - entry.creditPesewas;
    return { ...entry, balancePesewas: runningBalancePesewas };
  });
}
