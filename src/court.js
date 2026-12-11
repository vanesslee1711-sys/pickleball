export const COURT = { W: 6.1, L: 13.41, NET: 6.705, KITCHEN: 2.13, NET_H: 0.91 };
export const G = 9.8;
export const sideOf = (y) => (y > COURT.NET ? 'P' : 'A');
export const other = (side) => (side === 'P' ? 'A' : 'P');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
