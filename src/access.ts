/** Full cannot be used until Accessibility is on, which means the Shield+ plugin is installed and switched on. */
export const accessRequired = (full: boolean, onPhone: boolean, shieldReady: boolean): boolean => full && onPhone && !shieldReady;
