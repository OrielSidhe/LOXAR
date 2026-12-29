import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E de eliminación de la fuente de previa: antes usaba `window.confirm`
 * (no fiable en el webview de Tauri); ahora abre un modal que nombra la fuente
 * y sólo elimina al confirmar. Cancelar conserva la fuente cargada.
 *
 * La fuente se inyecta por el input real de archivo con un contenido dummy:
 * basta con que la app lo acepte como data URL para mostrar el estado
 * «Font cargada y persistente»; no se valida la renderización del tipo de
 * fuente, que no depende de este flujo.
 */

async function openGlyphEditor(page: import('@playwright/test').Page): Promise<void> {
  await sidebarButton(page, 'Escritura').click();
  await page.getByRole('button', { name: 'Editor de Glifos', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Exportar TTF' }),
  ).toBeVisible({ timeout: 15000 });
}

test('eliminar la fuente de previa pide confirmación y no muta al cancelar', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Neografía Fuente', 'Español');
  await openGlyphEditor(page);

  await page.getByRole('button', { name: 'visibility Preview', exact: true }).click();
  await expect(page.getByText('Texto a transcribir')).toBeVisible({ timeout: 10000 });

  await page.locator('input[type=file][accept=".ttf,.otf"]').setInputFiles({
    name: 'font.ttf',
    mimeType: 'font/ttf',
    buffer: Buffer.from('dummy-font-for-e2e'),
  });
  await expect(page.getByText('Font cargada y persistente')).toBeVisible({ timeout: 10000 });

  await page.getByRole('button', { name: 'Eliminar fuente de previa' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('fuente de previa');
  await expect(dialog).toContainText('.ttf');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Font cargada y persistente')).toBeVisible();

  await page.getByRole('button', { name: 'Eliminar fuente de previa' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Eliminar fuente' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Cargar fuente para prueba')).toBeVisible({ timeout: 10000 });

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});