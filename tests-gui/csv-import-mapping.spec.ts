import { test, expect, type Page } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E del flujo beta de importación CSV con mapeo de cabeceras.
 *
 * El parser exige al menos una cabecera canónica para aceptar la fila como
 * entrada; las columnas restantes NO se asignan solas y deben mapearse en el
 * modal. El segundo caso cubre la heurística de alias (`meaning`/`pos`/`root`),
 * que precarga el mapeo sin intervención.
 */

async function importCsv(page: Page, fileName: string, content: string): Promise<void> {
  await page.locator('#lexicon-import-file').setInputFiles({
    name: fileName,
    mimeType: 'text/csv',
    buffer: Buffer.from(content, 'utf-8'),
  });
}

function selectForHeader(page: Page, header: string) {
  return page.locator(`span[title="${header}"] + select`);
}

test('CSV con cabeceras genéricas: mapeo manual y entrada persistida', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E CSV Mapping', 'Español');

  await importCsv(page, 'e2e-generic.csv', 'Léxema,col_b,col_c,col_d\nthalen,estrella,Sustantivo,thal\n');

  await expect(
    page.getByRole('heading', { name: 'Mapea las Columnas de tus Datos' }),
  ).toBeVisible({ timeout: 15000 });

  await expect(selectForHeader(page, 'Léxema')).toHaveValue('Léxema');
  for (const header of ['col_b', 'col_c', 'col_d']) {
    await expect(selectForHeader(page, header)).toHaveValue('extra');
  }

  await selectForHeader(page, 'col_b').selectOption('Significado');
  await selectForHeader(page, 'col_c').selectOption('Categoría');
  await selectForHeader(page, 'col_d').selectOption('Raíz');
  await page.getByRole('button', { name: 'Confirmar Mapeo' }).click();

  await expect(page.getByText(/1 entradas importadas/i)).toBeVisible({ timeout: 15000 });
  await sidebarButton(page, 'Léxico').click();
  const row = page.locator('tbody tr').filter({ hasText: 'thalen' });
  await expect(row).toHaveCount(1, { timeout: 15000 });
  await expect(row).toContainText('estrella');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});

test('CSV con alias estándar: el mapeo se precarga y se confirma sin cambios', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E CSV Aliases', 'Español');

  await importCsv(page, 'e2e-aliases.csv', 'Léxema,meaning,pos,root\nnalen,luna,Sustantivo,nal\n');

  await expect(
    page.getByRole('heading', { name: 'Mapea las Columnas de tus Datos' }),
  ).toBeVisible({ timeout: 15000 });

  await expect(selectForHeader(page, 'Léxema')).toHaveValue('Léxema');
  await expect(selectForHeader(page, 'meaning')).toHaveValue('Significado');
  await expect(selectForHeader(page, 'pos')).toHaveValue('Categoría');
  await expect(selectForHeader(page, 'root')).toHaveValue('Raíz');
  await page.getByRole('button', { name: 'Confirmar Mapeo' }).click();

  await expect(page.getByText(/1 entradas importadas/i)).toBeVisible({ timeout: 15000 });
  await sidebarButton(page, 'Léxico').click();
  const row = page.locator('tbody tr').filter({ hasText: 'nalen' });
  await expect(row).toHaveCount(1, { timeout: 15000 });
  await expect(row).toContainText('luna');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
