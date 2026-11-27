/**
 * bootstrapBanner.test.ts — contrato del predicado que evita el solape del
 * banner de proyecto con la cabecera de la app.
 */
import { describe, it, expect } from 'vitest';
import { isBootstrapBannerVisible, type BootstrapBannerState } from '../bootstrapBanner';

const state = (overrides: Partial<BootstrapBannerState> = {}): BootstrapBannerState => ({
  isAppLoaded: true,
  showProjectBootstrap: false,
  bootstrapDismissed: true,
  projectPath: null,
  ...overrides,
});

describe('isBootstrapBannerVisible', () => {
  it('es visible cuando el usuario descartó el modal y no hay proyecto', () => {
    expect(isBootstrapBannerVisible(state())).toBe(true);
  });

  it('no es visible antes del primer load', () => {
    expect(isBootstrapBannerVisible(state({ isAppLoaded: false }))).toBe(false);
  });

  it('no es visible mientras el modal de ubicación está abierto', () => {
    expect(isBootstrapBannerVisible(state({ showProjectBootstrap: true }))).toBe(false);
  });

  it('no es visible si el usuario no descartó el modal', () => {
    expect(isBootstrapBannerVisible(state({ bootstrapDismissed: false }))).toBe(false);
  });

  it('no es visible cuando ya hay archivo de proyecto configurado', () => {
    expect(isBootstrapBannerVisible(state({ projectPath: 'C:/Users/test/Documents/loxar.loxar' }))).toBe(false);
  });

  it('trata la ruta vacía como proyecto no configurado', () => {
    expect(isBootstrapBannerVisible(state({ projectPath: '' }))).toBe(true);
  });
});
