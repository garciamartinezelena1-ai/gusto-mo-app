/** Stable colour for a person's initial circle (the prototype gives every person one colour). */
const COLORS = ['#E8704A', '#7B8CF5', '#00A890', '#C0508A', '#D99A1E', '#3E8BD9', '#8A62C9', '#4C9F5B'];
export function tint(seed: string | null | undefined): string {
  const s = seed ?? '';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}
export const initial = (name: string | null | undefined) => (name?.trim()[0] ?? '?').toUpperCase();
