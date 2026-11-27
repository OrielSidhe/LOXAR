import { test, expect } from '@playwright/test';
import {
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
  createLexiconFromSelector,
  registerWord,
} from './helpers';

/**
 * E2E del checklist demo de FASE D, ítem 8 (GAUNTLET v3.14 / FASE FLU):
 * «Nuevo proyecto empieza por léxico, no por fonología».
 *
 * Verifica por la UI real que un léxico recién creado se puebla de entradas
 * SIN definir fonología ni morfología, que el módulo Gramática NO fuerza el
 * asistente de perfil (comportamiento anterior al fix FLU) y que en su lugar
 * muestra un banner no bloqueante que explica que ambos se extraen del léxico.
 * El asistente queda disponible solo como acción explícita del usuario.
 *
 * Cubre el flujo puramente local (sin IA ni credenciales): el manifiesto por
 * defecto no tiene fonología, paradigmas ni tipología significativa.
 */
test('nuevo proyecto empieza por léxico: entradas primero, asistente de gramática opcional', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'Loxar Lexicon First E2E', 'Español');

  // Eje de creación: LÉXICO primero. Se registran pares raíz → léxema sin
  // abrir Gramática ni definir un solo sonido.
  await registerWord(page, {
    significado: 'caballo',
    raiz: 'pata',
    lexema: 'pata',
    categoria: 'Sustantivo',
  });
  await registerWord(page, {
    significado: 'agua',
    raiz: 'mila',
    lexema: 'mila',
    categoria: 'Sustantivo',
  });

  // Al entrar en Gramática NO se abre el asistente (antes era modal forzado).
  await sidebarButton(page, 'Gramática').click();

  const wizard = page.getByRole('dialog', { name: 'Asistente de gramática' });
  await expect(wizard).toHaveCount(0);

  // El módulo inicial de Gramática es Sintaxis; el banner FASE FLU vive en
  // «Resumen» (overview), así que se navega explícitamente a ese módulo.
  await page.locator('nav').getByRole('button', { name: /Resumen/ }).click();
  await expect(wizard).toHaveCount(0);

  // En su lugar aparece el banner no bloqueante de FASE FLU.
  const banner = page.getByTestId('grammar-first-run-banner');
  await expect(banner).toBeVisible({ timeout: 15000 });
  await expect(banner).toContainText('Empieza por el léxico');
  await expect(banner).toContainText('se extraen del léxico');

  const openWizard = banner.getByRole('button', { name: 'Abrir asistente de gramática' });
  await expect(openWizard).toBeVisible();

  // El asistente sigue disponible, pero SOLO bajo demanda explícita.
  await openWizard.click();
  await expect(wizard).toBeVisible({ timeout: 15000 });
  await wizard.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(wizard).toHaveCount(0);
  await expect(banner).toBeVisible();

  // El léxico sigue intacto y consultable: las entradas existían antes de
  // cualquier gramática y no dependen de que el asistente se haya aplicado.
  await sidebarButton(page, 'Léxico').click();
  await expect(page.getByText('pata', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('mila', { exact: true }).first()).toBeVisible();

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
