// Keycap name keychain (owner, 11.12): one letter per key, real switches, an
// optional icon key at the end. Price = base (up to BASE_KEYS keys) + per key.

export const MAX_LETTERS = 7;
export const BASE_KEYS = 4;
export const EXTRA_KEY_PRICE = 6;

export type KeycapIconId = "none" | "heart" | "star" | "crown" | "bolt" | "flag";

/** 24×24 paths; `none` has no key. */
export const KEYCAP_ICONS: { id: KeycapIconId; label: string; path?: string }[] = [
  { id: "heart", label: "לב", path: "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 5 6.4 5c2 0 3.6 1.1 4.6 2.6h2C14 6.1 15.6 5 17.6 5 21 5 23.1 8.4 21.6 11.8 19.5 16.4 12 21 12 21z" },
  { id: "star", label: "כוכב", path: "M12 2.5l2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 17.4l-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z" },
  { id: "crown", label: "כתר", path: "M3 18h18l1-11-5.5 4L12 4l-4.5 7L2 7z" },
  { id: "bolt", label: "ברק", path: "M13.5 2L4 13.5h7L9.5 22 20 10h-7z" },
  { id: "flag", label: "דגל", path: "M5 2.5h2v19H5zM8 3.5h12l-3 4.5 3 4.5H8z" },
  { id: "none", label: "בלי" },
];

/** Letters only: spaces do not get a key. */
export const keycapLetters = (text: string) => [...text.replace(/\s+/g, "")].slice(0, MAX_LETTERS);

export const keycapCount = (text: string, icon: KeycapIconId) => keycapLetters(text).length + (icon === "none" ? 0 : 1);

export const keycapSurcharge = (keys: number) => Math.max(0, keys - BASE_KEYS) * EXTRA_KEY_PRICE;
