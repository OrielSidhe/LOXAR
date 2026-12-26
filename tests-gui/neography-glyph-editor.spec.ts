import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E del flujo beta de neografía: entrar al Editor de Glifos, crear un glifo
 * desde la cuadrícula y recorrer los modos Ligaduras y Preview.
 *
 * El botón «Exportar TTF» se deja fuera: en Tauri abre un diálogo nativo de
 * guardado que Playwright (modo web) no puede automatizar. Lo que sí se
 * verifica aquí es que la UI real del editor opera sin excepciones en runtime
 * y que el glifo creado queda visible en la cuadrícula.
 */

async function openGlyphEditor(page: import('@playwright/test').Page): Promise<void> {
  await sidebarButton(page, 'Escritura').click();
  await page.getByRole('button', { name: 'Editor de Glifos', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Exportar TTF' }),
  ).toBeVisible({ timeout: 15000 });
}

test('crear un glifo abre el editor y el glifo queda en la cuadrícula', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Neografía', 'Español');
  await openGlyphEditor(page);

  await expect(page.getByRole('button', { name: 'Nuevo Glifo' })).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo Glifo' }).click();

  // El editor entra en modo edición con el glifo recién creado.
  await expect(page.getByText('Editando:')).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible();

  // Volver a «Glifos» (el botón del header, no el subtab «Editor de Glifos»)
  // y comprobar que la ficha del glifo persistió en la cuadrícula.
  await page.getByRole('button', { name: 'grid_view Glifos', exact: true }).click();
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole('button', { name: 'Nuevo Glifo' })).toBeVisible();

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});

test('los modos Ligaduras y Preview renderizan sin errores', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Neografía Modos', 'Español');
  await openGlyphEditor(page);

  await page.getByRole('button', { name: 'join Ligaduras', exact: true }).click();
  await expect(page.getByText('Editor de Ligaduras')).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('Nueva Regla')).toBeVisible();

  await page.getByRole('button', { name: 'visibility Preview', exact: true }).click();
  await expect(page.getByText('Texto a transcribir')).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'grid_view Glifos', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Nuevo Glifo' })).toBeVisible();

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});

test('borrar un glifo pide confirmación explícita y no muta al cancelar', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Neografía Borrar', 'Español');
  await openGlyphEditor(page);

  await page.getByRole('button', { name: 'Nuevo Glifo' }).click();
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'grid_view Glifos', exact: true }).click();
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible({ timeout: 10000 });

  const trash = page.getByTitle('Eliminar').first();
  await trash.click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('glifo-1');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible();

  await page.getByTitle('Eliminar').first().click();
  await dialog.getByRole('button', { name: 'Eliminar glifo' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('glifo-1', { exact: true })).toHaveCount(0);

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
