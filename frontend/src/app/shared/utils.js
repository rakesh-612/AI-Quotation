// ============================================================
// utils.js
// ============================================================

// FIX (L-10): the previous isEmpty() treated the literal string "null" as
// empty and called `.length` on whatever it received, so isEmpty(0) returned
// true and isEmpty({}) could throw. It was only ever used for a token check.
// A token is a non-empty string or it isn't - this says exactly that and
// nothing more.
export const hasValue = (val) => typeof val === "string" && val.trim().length > 0;

// Kept as a thin, safe alias so any remaining import doesn't break, but it no
// longer has the old foot-guns.
export const isEmpty = (val) => !hasValue(val);
