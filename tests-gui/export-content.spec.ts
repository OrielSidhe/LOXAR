import { test, expect, type Page } from '@playwright/test';
import { disableGuidedTour, enterDashboard, sidebarButton } from './helpers';

interface ExportCall {
  filePath: string;
  content: string;
}

/**
 * E2E del ítem 2 de la checklist de FASE D (GAUNTLET v3.14): configurar la
 * carpeta de exportación en Settings y exportar TXT/MD desde la UI real sin
 * recargar, verificando el contenido completo del archivo que recibe el bridge.
 *
 * En el preview web `window.loxarBridge.exportFile` rechaza por diseño (no hay
 * sistema de archivos nativo), así que se sustituye ese único método por un
 * capturador: la app construye el contenido con su exportador real y el test
 * inspecciona exactamente lo que se escribiría en disco. El diálogo nativo de
 * selección de carpeta se evita usando el campo «Carpeta de backup» de Settings.
 */

async function configureExportFolder(page: Page, folder: string): Promise<void> {
  await sidebarButton(page, 'Configuración').click();
  const dialog = page.getByRole('dialog', { name: 'Configuración' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Backup y exportación' }).click();
  const folderInput = dialog
    .locator('label')
    .filter({ hasText: 'Carpeta de backup' })
    .locator('input');
  await folderInput.fill(folder);
  // TXT no está activo por defecto (JSON/CSV/MD): activarlo en el mismo Guardar.
  await dialog.getByRole('button', { name: 'TXT', exact: true }).click();
  await dialog.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(dialog.getByText('Guardado', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar', exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

async function installExportCapture(page: Page): Promise<void> {
  await page.evaluate(() => {
    const host = window as unknown as {
      loxarBridge: {
        exportFile: (options: { filePath: string; content: string }) => Promise<{ success: boolean }>;
      };
      __loxarExports: { filePath: string; content: string }[];
    };
    host.__loxarExports = [];
    host.loxarBridge.exportFile = async (options) => {
      host.__loxarExports.push(options);
      return { success: true };
    };
  });
}

async function exportViaDropdown(page: Page, extension: 'txt' | 'md'): Promise<ExportCall> {
  const label = extension.toUpperCase();
  await page.getByRole('button', { name: 'Exportar', exact: true }).last().click();
  await page.getByRole('menuitem').filter({ hasText: label }).click();
  await expect(page.getByText(/Léxico exportado a/).last()).toBeVisible({ timeout: 15000 });
  const calls = await page.evaluate(
    () => (window as unknown as { __loxarExports: { filePath: string; content: string }[] }).__loxarExports,
  );
  const call = calls.find((item) => item.filePath.endsWith(`.${extension}`));
  expect(call, `No se capturó la exportación ${label}`).toBeDefined();
  return call as ExportCall;
}

test('Settings aplica la carpeta al instante y TXT/MD exportan contenido completo', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await disableGuidedTour(page);
  await enterDashboard(page);

  // El backup JSON crea y persiste el léxico activo por el input real.
  await page.locator('#lexicon-import-file').setInputFiles({
    name: 'e2e-export-content.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        metadata: { conlangName: 'E2E Content', mainLanguage: 'Español' },
        entries: [
          { Raíz: 'thal', Léxema: 'thalen', Categoría: 'Sustantivo', Significado: 'estrella' },
          { Raíz: 'mira', Léxema: 'miren', Categoría: 'Verbo', Significado: 'mirar', externalID: 'mira-001' },
        ],
      }),
      'utf-8',
    ),
  });
  await expect(page.locator('#lexicon-selector')).toHaveValue('E2E Content', { timeout: 15000 });

  // Sin recargar: Guardar en Settings debe actualizar también el estado de la app.
  await configureExportFolder(page, 'C:/loxar-e2e/export');
  await installExportCapture(page);

  const txt = await exportViaDropdown(page, 'txt');
  expect(txt.filePath).toMatch(/\/e2e_content_\d{4}-\d{2}-\d{2}\.txt$/);
  expect(txt.content).toContain('Léxico: E2E Content');
  expect(txt.content).toContain('Idioma principal: Español');
  expect(txt.content).toContain('Fecha de exportación:');
  expect(txt.content).toContain('Entradas: 2');
  expect(txt.content).toContain('Raíz: thal | Léxema: thalen | Categoría: sustantivo | Significado: estrella');
  expect(txt.content).toContain('externalID: mira-001');
  expect(txt.content).not.toContain('externalID: undefined');

  const md = await exportViaDropdown(page, 'md');
  expect(md.filePath).toMatch(/\/e2e_content_\d{4}-\d{2}-\d{2}\.md$/);
  expect(md.content).toContain('# Léxico: E2E Content');
  expect(md.content).toContain('**Entradas:** 2');
  expect(md.content).toContain('## sustantivo');
  expect(md.content).toContain('## verbo');
  expect(md.content).toContain('thalen');
  expect(md.content).toContain('mira-001');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
