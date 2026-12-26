import { test, expect } from '@playwright/test';
import {
  createLexiconFromSelector,
  disableGuidedTour,
  enterDashboard,
  registerWord,
  sidebarButton,
} from './helpers';

/**
 * E2E del borrado explícito de una entrada de léxico (a7177d9 tiene el modal
 * ConfirmDeleteEntryModal; antes de 8b3aea8 el borrado usaba window.confirm,
 * que en el webview de Tauri no es un diálogo fiable y no aparece aquí).
 *
 * Cubre: (1) el diálogo nace con el lexema de la entrada; (2) Cancelar no
 * muta; (3) Confirmar sí muta y la entrada desaparece conservando las otras;
 * (4) sin pageerror.
 *
 * Control negativo esperado: falla sobre 8b3aea8 (antes del modal), porque el
 * borrado va por window.confirm y el diálogo propio nunca se muestra.
 */

test('eliminar una entrada de léxico exige confirmación explícita con el nombre', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'Loxar E2E DELETE ENTRY', 'Español');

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

  await sidebarButton(page, 'Léxico').click();
  await expect(page.getByText('pata', { exact: true }).first()).toBeVisible({
    timeout: 15000,
  });

  // 1. El botón de acción abre el modal con el nombre de la entrada.
  await page.getByRole('button', { name: 'Eliminar entrada pata' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await expect(dialog).toContainText('pata');

  // 2. Cancelar no muta: el diálogo cierra y la entrada sigue listada.
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('pata', { exact: true }).first()).toBeVisible();

  // 3. Confirmar sí muta: la entrada desaparece y la otra queda intacta.
  await page.getByRole('button', { name: 'Eliminar entrada pata' }).click();
  await expect(dialog).toBeVisible({ timeout: 15000 });
  await dialog.getByRole('button', { name: 'Eliminar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('pata', { exact: true })).toHaveCount(0);
  await expect(page.getByText('mila', { exact: true }).first()).toBeVisible();

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});