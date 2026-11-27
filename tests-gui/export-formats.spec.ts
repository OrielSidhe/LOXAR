import { test, expect, type Page } from '@playwright/test';
import { disableGuidedTour, dismissProjectBootstrap, enterDashboard, sidebarButton } from './helpers';

/**
 * E2E del checklist demo de FASE D, ítems 1 y 2 (GAUNTLET v3.14 / FASE EX):
 * activar MD+TXT en Settings, persistir tras cerrar/reabrir (y recargar), y
 * confirmar que el dropdown «Exportar» ofrece exactamente esos dos formatos.
 *
 * El contenido real del TXT (cabecera con léxico/idioma/fecha, entradas y
 * exclusión de campos vacíos) se valida en `src/utils/__tests__/lexiconExport.test.ts`.
 * En el preview web `window.loxarBridge.exportFile` rechaza por diseño, así que
 * la punta a punta verifica el cableado y el degradation limpio a notificación,
 * sin lanzar `pageerror`.
 */

async function openExportSettings(page: Page): Promise<void> {
  // El banner de ubicación de proyecto (z-90) tapa la cabecera: usar la entrada
  // de Configuración de la barra lateral es estable en ambos estados.
  await sidebarButton(page, 'Configuración').click();
  const dialog = page.getByRole('dialog', { name: 'Configuración' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Backup y exportación' }).click();
}

async function expectOnlyMdAndTxt(page: Page): Promise<void> {
  // El trigger del Dropdown es un div role=button que envuelve al botón real:
  // .last() ancla el clic en el botón interno sin ambiguity de strict mode.
  await page.getByRole('button', { name: 'Exportar', exact: true }).last().click();
  const menu = page.getByRole('menu');
  const items = menu.getByRole('menuitem');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0)).toContainText('MD');
  await expect(items.nth(1)).toContainText('TXT');
  await expect(menu.getByText(/JSON/)).toHaveCount(0);
  await expect(menu.getByText(/CSV/)).toHaveCount(0);
}

test('export MD+TXT persiste en Settings y el dropdown ofrece solo esos formatos', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);

  // Exportar está deshabilitado sin léxico activo. Importar un backup JSON por
  // el input real crea y persiste el léxico en localStorage en un solo paso,
  // de modo que la recarga al final del test conserva el léxico activo.
  await page.locator('#lexicon-import-file').setInputFiles({
    name: 'e2e-export-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      metadata: { conlangName: 'E2E Export', mainLanguage: 'Español' },
      entries: [{ Raíz: 'thal', Léxema: 'thalen', Categoría: 'Sustantivo', Significado: 'estrella' }],
    }), 'utf-8'),
  });
  await expect(page.locator('#lexicon-selector')).toHaveValue('E2E Export', { timeout: 15000 });

  await openExportSettings(page);
  const dialog = page.getByRole('dialog', { name: 'Configuración' });
  const format = (name: string) => dialog.getByRole('button', { name, exact: true });

  // Defaults: JSON/CSV/MD. Se apagan JSON y CSV y se enciende TXT.
  await format('JSON').click();
  await format('CSV').click();
  await format('TXT').click();
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(dialog.getByText('Guardado', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await dismissProjectBootstrap(page);

  await expectOnlyMdAndTxt(page);

  // La exportación TXT se cancela limpiamente en el preview web: no hay
  // carpeta de exportación y el bridge nativo no está disponible.
  await page.getByRole('menuitem').filter({ hasText: 'TXT' }).click();
  await expect(
    page.getByText('Establece una carpeta de exportación primero.'),
  ).toBeVisible({ timeout: 15000 });

  // Cerrar y reabrir Settings conserva la selección (ítem 1 de la checklist).
  await openExportSettings(page);
  const reopened = page.getByRole('dialog', { name: 'Configuración' });
  await expect(reopened.getByRole('button', { name: 'MD', exact: true })).toHaveClass(/border-accent/);
  await expect(reopened.getByRole('button', { name: 'TXT', exact: true })).toHaveClass(/border-accent/);
  await expect(reopened.getByRole('button', { name: 'JSON', exact: true })).not.toHaveClass(/border-accent/);
  await expect(reopened.getByRole('button', { name: 'CSV', exact: true })).not.toHaveClass(/border-accent/);
  await reopened.getByRole('button', { name: 'Cerrar', exact: true }).click();

  // Persistencia real tras recargar la página: el dropdown sigue con MD/TXT.
  await page.reload();
  const continueBtn = page.getByRole('button', { name: /Continuar al Dashboard/i });
  if (await continueBtn.isVisible().catch(() => false)) {
    await continueBtn.click();
    await expect(continueBtn).toBeHidden({ timeout: 30000 });
  }
  await dismissProjectBootstrap(page);
  await expectOnlyMdAndTxt(page);

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
