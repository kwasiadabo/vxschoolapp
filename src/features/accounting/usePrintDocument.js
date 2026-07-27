import { useEffect } from 'react';

// Reuses the same "printing-document" mechanism as financials' report
// pages (see index.css's @media print block) — reveals .report-print-area
// and hides the rest of the app chrome for the duration of the print job.
export function printReport() {
  document.body.classList.add('printing-document');
  window.print();
}

export function useClearPrintClassAfterPrint() {
  useEffect(() => {
    const clearPrintClass = () => document.body.classList.remove('printing-document');
    window.addEventListener('afterprint', clearPrintClass);
    return () => window.removeEventListener('afterprint', clearPrintClass);
  }, []);
}
