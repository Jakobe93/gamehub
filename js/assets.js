// File paths for images and data. The single-file download (GameNight.html) carries them inline
// in window.__GN; the hosted site loads them from the files next to index.html.
export const asset = path => globalThis.__GN?.assets?.[path] || path;
