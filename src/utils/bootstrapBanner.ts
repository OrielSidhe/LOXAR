/**
 * bootstrapBanner.ts
 * ───────────────────
 * Predicado puro que decide si se muestra el banner de "sin archivo de
 * proyecto". Lo comparten la capa de bootstrap (que renderiza el banner) y
 * `App.tsx` (que reserva su altura para que no tape la cabecera).
 *
 * Antes la condición vivía duplicada en `AppProjectBootstrapLayer`, lo que
 * permitía que el banner se superpusiera al `<header>`: el elemento es
 * `position: fixed` y `z-[90]`, por encima de los controles de Configuración,
 * Widget y tema. Con una única fuente de verdad, el contenedor principal puede
 * desplazarse exactamente cuando el banner está visible.
 */

export interface BootstrapBannerState {
  isAppLoaded: boolean;
  showProjectBootstrap: boolean;
  bootstrapDismissed: boolean;
  projectPath: string | null;
}

/**
 * El banner aparece solo después del primer load, cuando el usuario descartó
 * el modal de selección, no hay proyecto configurado y el modal no está abierto.
 */
export const isBootstrapBannerVisible = ({
  isAppLoaded,
  showProjectBootstrap,
  bootstrapDismissed,
  projectPath,
}: BootstrapBannerState): boolean =>
  isAppLoaded && !showProjectBootstrap && bootstrapDismissed && !projectPath;
