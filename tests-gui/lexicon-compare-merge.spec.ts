import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  registerWord,
  sidebarButton,
} from './helpers';

/**
 * E2E de la comparación y fusión de léxicos (GAUNTLET v3.14 FASE CMP / FASE D,
 * checklist demo ítems 3 y 4) por la UI real: crear dos léxicos con una
 * entrada común (con significado distinto → diferencia campo a campo) y dos
 * faltantes, abrir Herramientas del Léxico desde la cabecera, comparar, añadir
 * una entrada por selección y el resto con «Añadir todas las faltantes».
 *
 * Antes de este spec el modal `lexicon_tools` no tenía ningún punto de entrada
 * en la UI: FASE CMP estaba implementada pero inalcanzable.
 */
test('comparar y fusionar léxicos: diferencias, una por descarte y todas las faltantes', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);

  const baseName = 'Loxar Compare Base';
  const otherName = 'Loxar Compare Source';

  await createLexiconFromSelector(page, baseName, 'Español');
  await registerWord(page, {
    significado: 'caballo',
    raiz: 'pata',
    lexema: 'pata',
    categoria: 'Sustantivo',
  });

  await createLexiconFromSelector(page, otherName, 'Español');
  await registerWord(page, {
    significado: 'corcel',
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
  await registerWord(page, {
    significado: 'sol',
    raiz: 'tun',
    lexema: 'tun',
    categoria: 'Sustantivo',
  });

  // Volver al léxico base: la comparación siempre parte del activo. El cambio
  // de léxico con cambios sin guardar ya no usa window.confirm (no fiable en
  // el webview de Tauri): abre ConfirmDiscardChangesModal y sólo cambia al
  // confirmar, así que el spec acepta el modal en lugar de un diálogo nativo.
  const discardDialog = page.getByRole('dialog', { name: /Perder cambios sin guardar/ });
  await page.locator('#lexicon-selector').selectOption({ label: baseName });
  await expect(discardDialog).toBeVisible({ timeout: 10000 });
  await discardDialog.getByRole('button', { name: 'Cambiar igualmente', exact: true }).click();
  await expect(page.locator('#lexicon-selector')).toHaveValue(baseName, { timeout: 10000 });

  // Punto de entrada recién cableado en la cabecera (antes FASE CMP era inalcanzable).
  await page.getByRole('button', { name: 'Herramientas del léxico' }).click();
  await expect(page.getByText('Herramientas del Léxico', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Comparar y fusionar léxicos/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Comparar y fusionar léxicos' }),
  ).toBeVisible({ timeout: 15000 });

  await page.getByLabel('Léxico a comparar').selectOption({ label: otherName });
  await page.getByRole('button', { name: 'Comparar', exact: true }).click();

  await expect(page.getByText('Faltantes en la base (2)')).toBeVisible({ timeout: 15000 });
  await expect(page.getByText('Diferencias campo a campo (1)')).toBeVisible();
  const diff = page.locator('li').filter({ hasText: 'pata (sustantivo)' }).last();
  await expect(diff).toContainText('caballo');
  await expect(diff).toContainText('corcel');

  // Ítem 4: añadir una entrada por descarte (selección explícita).
  await page.getByRole('checkbox', { name: /Seleccionar mila \(sustantivo\)/ }).check();
  await page.getByRole('button', { name: /Añadir seleccionadas \(1\)/ }).click();
  await expect(page.getByText('1 entrada(s) añadidas al léxico activo.')).toBeVisible({
    timeout: 15000,
  });
  await expect(page.getByText('Faltantes en la base (1)')).toBeVisible();

  // Ítem 4: añadir el resto con «todas las faltantes».
  await page.getByRole('button', { name: /Añadir todas las faltantes/ }).click();
  await expect(page.getByText('1 entrada(s) añadidas al léxico activo.').last()).toBeVisible();
  await expect(page.getByText('Faltantes en la base (2)')).toHaveCount(0);

  await page.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // Las fusiones quedan en el léxico activo y son visibles en la tabla.
  await sidebarButton(page, 'Léxico').click();
  const rowMila = page.locator('tbody tr').filter({ hasText: 'mila' });
  const rowTun = page.locator('tbody tr').filter({ hasText: 'tun' });
  await expect(rowMila).toHaveCount(1, { timeout: 15000 });
  await expect(rowTun).toHaveCount(1, { timeout: 15000 });

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
