export function formatGHS(amountPesewas) {
  if (amountPesewas === null || amountPesewas === undefined) return '—';
  return `GH₵ ${(amountPesewas / 100).toLocaleString()}`;
}
