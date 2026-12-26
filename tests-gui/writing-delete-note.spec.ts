import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
} from './helpers';

/**
 * E2E del borrado de notas en el módulo Escritura (subpestaña Corpus).
 *
 * Regresión de seguridad: antes de este commit el botón papelera llamaba a
 * `window.confirm("¿Borrar esta nota?")`. En el webview de Tauri eso no es un
 * diálogo fiable y en Chromium headless se descarta solo (devuelve false),
 * así que la nota nunca se podía borrar de forma intencional ni cancelable.
 * Ahora se pide un modal propio que nombra la nota: Cancelar no muta y
 * «Borrar nota» sí.
 *
 * Selector de la fila: el ítem del corpus es un `div.group` con el título y un
 * único botón (la papelera); la papelera es `opacity-0` hasta el hover, así que
 * se hace hover antes de clicar.
 */
async function openWritingTab(page: import('@playwright/test').Page): Promise<void> {
  await sidebarButton(page, 'Escritura').click();
  await expect(page.getByRole('button', { name: 'Corpus', exact: true }).first()).toBeVisible({ timeout: 15000 });
}

async function createNote(page: import('@playwright/test').Page, title: string): Promise<void> {
  await page.getByTitle('Nueva Nota').click();
  const titleInput = page.getByPlaceholder('Título de la nota...');
  await expect(titleInput).toBeVisible({ timeout: 10000 });
  await titleInput.fill(title);
  await page.getByRole('button', { name: 'Guardar', exact: true }).click();
  await expect(page.getByText(title, { exact: true }).first()).toBeVisible({ timeout: 10000 });
}

async function openDeleteDialog(page: import('@playwright/test').Page, title: string) {
  const row = page.locator('div.group').filter({ hasText: title }).first();
  await row.hover();
  await row.getByRole('button').click();
  const dialog = page.getByRole('dialog', { name: 'Borrar nota' });
  await expect(dialog).toBeVisible({ timeout: 10000 });
  return dialog;
}

test('cancelar el borrado de nota no muta el corpus', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Escritura Cancelar', 'Español');
  await openWritingTab(page);
  await createNote(page, 'Nota que sobrevive');

  const dialog = await openDeleteDialog(page, 'Nota que sobrevive');
  expect(dialog).toContainText('Se borrará la nota "Nota que sobrevive"');

  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByRole('dialog', { name: 'Borrar nota' })).toBeHidden();

  await expect(page.getByText('Nota que sobrevive', { exact: true }).first()).toBeVisible();
  expect(pageErrors, `Errores no capturados: ${pageErrors.join(' | ')}`).toEqual([]);
});

test('confirmar el borrado de nota la elimina del corpus', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'E2E Escritura Confirmar', 'Español');
  await openWritingTab(page);
  await createNote(page, 'Nota que desaparece');

  const dialog = await openDeleteDialog(page, 'Nota que desaparece');
  await dialog.getByRole('button', { name: 'Borrar nota', exact: true }).click();

  await expect(page.getByRole('dialog', { name: 'Borrar nota' })).toBeHidden();
  await expect(page.getByText('Nota que desaparece', { exact: true })).toHaveCount(0);
  expect(pageErrors, `Errores no capturados: ${pageErrors.join(' | ')}`).toEqual([]);
});