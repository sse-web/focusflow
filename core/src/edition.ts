/** Set at build time. Full may use the Accessibility plugins; Lite never shows them. */
export const EDITION: 'full' | 'lite' = process.env.EXPO_PUBLIC_EDITION === 'full' ? 'full' : 'lite';
export const isFull = EDITION === 'full';
