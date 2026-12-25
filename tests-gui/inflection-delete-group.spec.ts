import { test, expect } from '@playwright/test';
import {
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
  createLexiconFromSelector,
} from './helpers';

/**
 * E2E del borrado de grupo de flexión (commit a7177d9).
 *
 * Cubre con la UI real lo que hoy sólo cubre el test unitario de 79 líneas:
 *  1. el botón "Eliminar" de un paradigma abre un diálogo propio que nombra el
 *     grupo y su confirmación explícita;
 *  2. Cancelar no muta (el grupo sigue en el árbol);
 *  3. confirmar sí muta (el grupo desaparece).
 *
 * Evita window.confirm a propósito: en el webview de Tauri no es un diálogo
 * fiable y no se puede asercar.
 */
test('morfología: eliminar grupo pide confirmación explícita; cancelar no muta y confirmar sí', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'Loxar Flexion E2E', 'Español');

  // Herramientas → Morfología y Flexión (ModalManager montaría InflectionModule).
  await sidebarButton(page, 'Herramientas').click();
  await page.getByText('Morfología', { exact: true }).first().click();

  const module = page.getByRole('dialog', { name: 'Morfología y flexión' });
  await expect(module).toBeVisible({ timeout: 15000 });

  // El perfil de arranque no trae paradigmas: tras crear uno habrá un único
  // botón "Eliminar" en el árbol, lo que hace el locator no ambiguo.
  const addName = module.locator('input[placeholder="Nombre del paradigma (ej: 1ª conjugación)"]');
  await expect(addName).toBeVisible({ timeout: 15000 });
  await addName.fill('Grupo E2E');
  await module.getByRole('button', { name: '+ Grupo' }).click();

  await expect(module.getByText('Grupo E2E', { exact: true })).toBeVisible({ timeout: 10000 });
  await expect(module.getByRole('button', { name: 'Eliminar' })).toHaveCount(1);

  // 1) Pedir borrado: diálogo propio con nombre y acción explícita.
  await module.getByRole('button', { name: 'Eliminar' }).click();
  const confirmDialog = () => page.getByRole('dialog', { name: 'Eliminar grupo "Grupo E2E"' });
  const dialog = confirmDialog();
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await expect(dialog).toContainText('Eliminar grupo "Grupo E2E"');
  await expect(dialog.getByRole('button', { name: 'Eliminar grupo' })).toBeVisible();

  // 2) Cancelar no muta: el grupo sigue listado y el diálogo se cierra.
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(dialog).toBeHidden({ timeout: 10000 });
  await expect(module.getByText('Grupo E2E', { exact: true })).toBeVisible();
  await expect(module.getByRole('button', { name: 'Eliminar' })).toHaveCount(1);

  // 3) Confirmar sí muta: el grupo desaparece y el árbol queda vacío.
  await module.getByRole('button', { name: 'Eliminar' }).click();
  const dialog2 = confirmDialog();
  await expect(dialog2).toBeVisible({ timeout: 10000 });
  await dialog2.getByRole('button', { name: 'Eliminar grupo' }).click();

  await expect(module.getByText('Grupo E2E', { exact: true })).toHaveCount(0);
  await expect(module.getByText(/No hay paradigmas/)).toBeVisible({ timeout: 10000 });

  expect(pageErrors, `pageerrors: ${pageErrors.join(' | ')}`).toEqual([]);
});