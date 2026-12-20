const f = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const inr = (n: number | null | undefined) => (n === null || n === undefined || Number.isNaN(n) ? '—' : '₹' + f.format(Math.round(n)))
export const range = (lo?: number | null, hi?: number | null) => (lo == null || hi == null ? 'Not available' : lo === hi ? inr(lo) : lo === 0 ? `₹0 (free) – ${inr(hi)}` : `${inr(lo)} – ${inr(hi)}`)
