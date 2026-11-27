import { test, expect } from '@playwright/test';
import { disableGuidedTour, enterDashboard, sidebarButton } from './helpers';

/**
 * E2E del flujo de reimportación de un backup JSON (FASE EX / round-trip).
 *
 * Un backup es un objeto con `entries` + `metadata`: el parser lo reconoce y
 * crea un léxico nuevo sin pasar por el modal de mapeo de columnas. Cubre la
 * vía real que un usuario usa para recuperar su trabajo y comprueba que las
 * entradas normalizadas llegan a la tabla del léxico sin excepciones en runtime.
 */
const BACKUP_JSON = JSON.stringify({
  metadata: {
    conlangName: 'E2E Backup',
    mainLanguage: 'Español',
  },
  entries: [
    {
      Raíz: 'thal',
      Léxema: 'thalen',
      Categoría: 'Sustantivo',
      Significado: 'estrella',
    },
  ],
});

test('importar backup JSON crea el léxico y conserva la entrada', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);

  // La importación se dispara desde el input real de la barra de herramientas.
  await page.locator('#lexicon-import-file').setInputFiles({
    name: 'e2e-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(BACKUP_JSON, 'utf-8'),
  });

  // El backup se importa sin modal de mapeo: notificación de éxito y selector actualizado.
  await expect(page.getByText(/importado exitosamente con 1 entradas/i)).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#lexicon-selector')).toHaveValue('E2E Backup');

  // La entrada importada es consultable en la tabla del léxico.
  await sidebarButton(page, 'Léxico').click();
  const row = page.locator('tbody tr').filter({ hasText: 'thalen' });
  await expect(row).toHaveCount(1, { timeout: 15000 });
  await expect(row).toContainText('estrella');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
