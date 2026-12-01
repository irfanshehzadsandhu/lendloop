/// <reference types="vite/client" />

/**
 * Glob of Convex function modules for convex-test.
 * Excludes *.test.ts / *.test.js (multiple dots before extension).
 */
export const modules = import.meta.glob("./**/!(*.*.*)*.*s");
