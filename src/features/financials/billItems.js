// Single source of truth for how a bill's line items are laid out for
// display (on-screen preview and PDF both call this) — arrears always gets
// its own row, even when the student has none, so it's never ambiguous
// whether arrears were checked. The sibling discount, unlike arrears, only
// gets a row when one actually applies — most bills have none, and a
// permanent "0.00" row would just be noise.
// A bill carries at most one of DISCOUNT/INDIVIDUAL_DISCOUNT at a time (the
// individual discount overrides the sibling one) — either shows as a single
// row, labeled by which kind actually applied.
const DISCOUNT_SOURCES = ['DISCOUNT', 'INDIVIDUAL_DISCOUNT'];
const DISCOUNT_LABELS = { DISCOUNT: 'Sibling discount', INDIVIDUAL_DISCOUNT: 'Individual discount' };

export function buildDisplayItems(bill) {
  const items = bill.items || [];
  const arrearsItem = items.find((item) => item.source === 'ARREARS');
  const discountItem = items.find((item) => DISCOUNT_SOURCES.includes(item.source));

  const rows = items
    .filter((item) => item.source !== 'ARREARS' && !DISCOUNT_SOURCES.includes(item.source))
    .map((item) => ({
      label: item.FeeType?.name || 'Other',
      type: item.source === 'SPECIAL' ? 'Special' : 'Standard',
      amountPesewas: item.amountPesewas,
      isArrears: false,
    }));

  if (discountItem) {
    rows.push({
      label: DISCOUNT_LABELS[discountItem.source],
      type: 'Discount',
      amountPesewas: discountItem.amountPesewas,
      isArrears: false,
      isDiscount: true,
    });
  }

  rows.push({
    label: 'Arrears (balance brought forward)',
    type: 'Arrears',
    amountPesewas: arrearsItem ? arrearsItem.amountPesewas : 0,
    isArrears: true,
  });

  return rows;
}
