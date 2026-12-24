/**
 * Which build this is. Set at build time by the workflow (EXPO_PUBLIC_EDITION).
 * Lite: app blocking only, no accessibility service. Full: also blocks websites in supported browsers.
 */
export const EDITION: 'lite' | 'full' = process.env.EXPO_PUBLIC_EDITION === 'full' ? 'full' : 'lite';
export const isFull = EDITION === 'full';
