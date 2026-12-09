/**
 * App-level configuration. Everything property-specific lives in the project
 * JSON; this file only says where to find it and how the shell behaves.
 */
export const config = {
  // Project document (a future admin dashboard would serve this from an API)
  dataUrl: '/data/projects/elysian/project.json',
  // Asset `src` values in the project are relative to this base
  imageBase: '/images/',
  routing: { mode: 'hash' },
  motion: {
    deeper: 1.15, // s — zoom into a floor / room / window
    up: 0.95,
    sideways: 0.75,
    reduced: 0.25,
  },
  // Prefetch the next level's images on hover/focus intent (skipped with Save-Data)
  prefetch: { intentDelay: 120, cacheSize: 16 },
  breakpoints: { mobile: 820 },
};

export default config;

/**
 * Admin (project builder). DEMO ACCESS ONLY: this check runs in the browser and
 * is not security — a real deployment needs server-side authentication.
 */
export const adminConfig = { demoPasscode: 'elysian-admin' };
