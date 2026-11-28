export const fmtNum = (n: number | null | undefined): string => (n ?? 0).toLocaleString('en-US');
export const fmtUsd = (n: number | null | undefined): string => `$${(n ?? 0).toFixed((n ?? 0) !== 0 && Math.abs(n ?? 0) < 0.01 ? 4 : 2)}`;
export const fmtDate = (value: string | Date): string => { const d = new Date(value); return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
