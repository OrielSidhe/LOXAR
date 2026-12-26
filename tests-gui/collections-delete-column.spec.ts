import { test, expect, type Page } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E del borrado destructivo de una columna de colección.
 *
 * Cubre el hueco documentado desde el 2026-12-23 04:05: `CollectionsPanel` tiene
 * 11 tests unitarios del modal (pide confirmación nombrando columna y celdas,
 * cancelar no muta, confirmar pasa el id) pero ningún spec de GUI ejecuta el
 * cableado real (header → botón eliminar → modal → tabla).
 *
 * Escenario: léxico con 3 entradas importadas por CSV + colección «Números»
 * (plantilla con 6 columnas) → añadir las 3 entradas a la tabla → eliminar la
 * columna «4» por su botón de header.
 */

const CSV = [
  'Léxema,Significado,Categoría,Raíz',
  'thalen,estrella,Sustantivo,thal',
  'kori,piedra,Sustantivo,kor',
  'mira,agua,Sustantivo,mir',
].join('\n');

async function seedCollection(page: Page): Promise<void> {
  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Collections', 'Español');

  await page.locator('#lexicon-import-file').setInputFiles({
    name: 'e2e-collections.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(CSV, 'utf-8'),
  });

  await expect(
    page.getByRole('heading', { name: 'Mapea las Columnas de tus Datos' }),
  ).toBeVisible({ timeout: 15000 });

  // Cabecera canónica 'Léxema' ya se mapea sola; el resto va explícito.
  const selectFor = (header: string) =>
    page.locator(`span[title="${header}"] + select`);
  await expect(selectFor('Léxema')).toHaveValue('Léxema');
  await selectFor('Significado').selectOption('Significado');
  await selectFor('Categoría').selectOption('Categoría');
  await selectFor('Raíz').selectOption('Raíz');
  await page.getByRole('button', { name: 'Confirmar Mapeo' }).click();

  await expect(page.getByText(/3 entradas importadas/i)).toBeVisible({
    timeout: 15000,
  });

  await sidebarButton(page, 'Colecciones').click();
  await page.getByRole('button', { name: /🔢 Números/ }).click();
  await expect(page.getByText('Tabla vacía', { exact: false })).toBeVisible({
    timeout: 15000,
  });

  // Añadir las 3 entradas una a una en el modo de selección: se busca la palabra,
  // se hace clic en la TARJETA del resultado (no en el contenedor de la cuadrícula)
  // y se sale del modo con el X de esquina.
  for (const word of ['thalen', 'kori', 'mira']) {
    await page.getByRole('button', { name: /Agregar Palabras/ }).click();
    const search = page.locator(
      'input[placeholder="Buscar palabra base para la fila..."]',
    );
    await search.fill(word);
    const overlay = search.locator(
      'xpath=ancestor::div[contains(@class,"absolute")][1]',
    );
    const card = overlay
      .locator('div.grid > div')
      .filter({ hasText: word })
      .first();
    await expect(card).toBeVisible({ timeout: 10000 });
    await card.click();
    await page.locator('button >> svg.w-8').click();
    await expect(
      page.getByRole('button', { name: /Agregar Palabras/ }),
    ).toBeVisible({ timeout: 10000 });
  }

  await expect(page.locator('#paradigm-table tbody tr')).toHaveCount(3, {
    timeout: 15000,
  });
  await expect(
    page.locator('th').filter({ has: page.locator('input[value="4"]') }),
  ).toBeVisible({ timeout: 15000 });
}

test('cancelar el borrado de columna no muta la colección', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await seedCollection(page);

  const column4 = page.locator('th').filter({
    has: page.locator('input[value="4"]'),
  });
  await column4.hover();
  await column4.getByTitle('Eliminar columna').click();

  const dialog = page.getByRole('dialog', { name: 'Eliminar columna' });
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await expect(dialog).toContainText('«4»');
  await expect(dialog).toContainText('3 celdas personalizadas');
  // La lista nombra las 3 entradas afectadas.
  await expect(dialog).toContainText('thalen');
  await expect(dialog).toContainText('kori');
  await expect(dialog).toContainText('mira');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toBeHidden({ timeout: 10000 });

  // Cancelar no muta: la columna sigue en la tabla y el conteo sigue en 6.
  await expect(
    page.locator('th').filter({ has: page.locator('input[value="4"]') }),
  ).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#paradigm-table thead th')).toHaveCount(8, {
    timeout: 10000,
  });
  await expect(page.locator('#paradigm-table tbody tr')).toHaveCount(3, {
    timeout: 10000,
  });

  expect(pageErrors, `Errores no capturados: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('confirmar elimina la columna y conserva las filas', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await seedCollection(page);

  const column4 = page.locator('th').filter({
    has: page.locator('input[value="4"]'),
  });
  await column4.hover();
  await column4.getByTitle('Eliminar columna').click();

  const dialog = page.getByRole('dialog', { name: 'Eliminar columna' });
  await expect(dialog).toBeVisible({ timeout: 10000 });

  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toBeHidden({ timeout: 10000 });

  // La columna desaparece de la tabla y quedan las otras 5; las 3 filas siguen.
  await expect(
    page.locator('th').filter({ has: page.locator('input[value="4"]') }),
  ).toHaveCount(0, { timeout: 10000 });
  await expect(
    page.locator('th').filter({ has: page.locator('input[value="10"]') }),
  ).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#paradigm-table thead th')).toHaveCount(7, {
    timeout: 10000,
  });
  await expect(page.locator('#paradigm-table tbody tr')).toHaveCount(3, {
    timeout: 10000,
  });

  expect(pageErrors, `Errores no capturados: ${pageErrors.join(' | ')}`).toEqual([]);
});