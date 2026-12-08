// All money is integer centavos (PHP). Never trust prices from the client: the server reads them from the DB.
export const toCentavos = (pesos: number) => Math.round(pesos * 100);
export const fromCentavos = (centavos: number) => centavos / 100;
export function formatPeso(centavos: number, locale = 'en-PH') {
  const pesos = centavos / 100;
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'PHP', maximumFractionDigits: Number.isInteger(pesos) ? 0 : 2 }).format(pesos);
}
/** 5% commission preview only. Nothing is charged. */
export const COMMISSION_RATE = 0.05;
export const commissionPreview = (centavos: number) => Math.round(centavos * COMMISSION_RATE);
