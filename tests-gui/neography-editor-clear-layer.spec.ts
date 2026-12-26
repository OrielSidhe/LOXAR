import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E del borrado de capa en el editor de neografía: la acción ya no usa
 * `window.confirm` (no fiable en el webview de Tauri), sino un modal que
 * nombra la capa activa y el glifo. Cancelar no muta; confirmar limpia sólo
 * esa capa y conserva las demás.
 *
 * El trazo se dibuja con el ratón sobre el canvas para tener contenido real
 * que pueda verificarse en el `d` del path principal antes y después.
 */

async function openGlyphEditor(page: import('@playwright/test').Page): Promise<void> {
  await sidebarButton(page, 'Escritura').click();
  await page.getByRole('button', { name: 'Editor de Glifos', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Exportar TTF' }),
  ).toBeVisible({ timeout: 15000 });
}

test('limpiar la capa activa pide confirmación y no muta al cancelar', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Neografía Limpiar', 'Español');
  await openGlyphEditor(page);

  await page.getByRole('button', { name: 'Nuevo Glifo' }).click();
  await expect(page.getByText('Editando:')).toBeVisible({ timeout: 10000 });
  await expect(page.getByText('glifo-1', { exact: true })).toBeVisible({ timeout: 10000 });

  const canvas = page.locator('svg[viewBox="0 0 250 250"]');
  await expect(canvas).toBeVisible({ timeout: 10000 });

  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();

  // Dibuja un trazo en la capa Principal para que haya algo que borrar.
  await page.mouse.move(box!.x + box!.width * 0.3, box!.y + box!.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width * 0.55, box!.y + box!.height * 0.6, { steps: 12 });
  await page.mouse.up();

  const mainPath = canvas.locator('path[fill="#6EE7B7"]').first();
  await expect(mainPath).toHaveAttribute('d', /./, { timeout: 10000 });

  await page.getByRole('button', { name: 'Borrar capa activa' }).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Principal');
  await expect(dialog).toContainText('glifo-1');
  await expect(dialog).toContainText('Deshacer');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden();
  await expect(mainPath).toHaveAttribute('d', /./);

  // Repite y confirma: sólo la capa Principal se vacía.
  await page.getByRole('button', { name: 'Borrar capa activa' }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Limpiar capa' }).click();
  await expect(dialog).toBeHidden();
  await expect(mainPath).toHaveAttribute('d', '');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});