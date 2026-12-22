import { test, expect } from '@playwright/test';
import {
  disableGuidedTour,
  enterDashboard,
  createLexiconFromSelector,
  registerWord,
  sidebarButton,
} from './helpers';

/**
 * E2E del flujo recién cableado por `4f7321a`: pool fonético → asignación
 * semántica → auditoría (`LexiconAuditPanel`). Todo es local (sin IA ni
 * credenciales): `handleGeneratePool` usa `generateWordPool` + `assignSemantics`.
 *
 * Cubre los dos bordes del flujo por la UI real:
 *  1. perfil SIN fonología → error explícito, sin panel vacío y sin éxito;
 *  2. perfil CON fonología → pool generado, auditoría abierta con filas y
 *     aprobar el lote lo encola y cierra la auditoría.
 */
test.describe('flujo pool fonético → auditoría (4f7321a)', () => {
  test('perfil sin fonología: Generar pool no anuncia éxito vacío ni abre la auditoría', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await disableGuidedTour(page);
    await enterDashboard(page);
    await createLexiconFromSelector(page, 'Loxar Pool Vacio E2E', 'Español');
    await registerWord(page, {
      significado: 'agua',
      raiz: 'mila',
      lexema: 'mila',
      categoria: 'Sustantivo',
    });

    await sidebarButton(page, 'Workbench').click();
    await page.getByRole('button', { name: /Perfil Generativo/ }).first().click();
    await page.getByRole('button', { name: /Generar pool de palabras/ }).click();

    // El generador rechaza el perfil vacío con el motivo; no se produce un
    // pool de 0 formas con tono de éxito ni se abre la auditoría vacía.
    await expect(
      page.getByText(/consonantes y vocales/),
    ).toBeVisible({ timeout: 20000 });
    await expect(page.getByText(/Pool generado: 0 palabras/)).toHaveCount(0);

    await expect(
      page.getByRole('heading', { name: /Auditoría de Pool Generado/ }),
    ).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Aprobar Todas/ })).toHaveCount(0);

    // El botón no queda bloqueado en "Generando…".
    await expect(
      page.getByRole('button', { name: /Generar pool de palabras/ }),
    ).toBeVisible({ timeout: 15000 });

    expect(
      pageErrors,
      `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
    ).toEqual([]);
  });

  test('perfil con fonología: genera el pool, abre la auditoría y aprueba el lote', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await disableGuidedTour(page);
    await enterDashboard(page);
    await createLexiconFromSelector(page, 'Loxar Pool Happy E2E', 'Español');
    await registerWord(page, {
      significado: 'agua',
      raiz: 'mila',
      lexema: 'mila',
      categoria: 'Sustantivo',
    });

    await sidebarButton(page, 'Workbench').click();
    await page.getByRole('button', { name: /Perfil Generativo/ }).first().click();

    // Perfil mínimo válido: 3 vocales, 5 consonantes y estructuras CV/CVC/VC.
    await page.locator('#vowels').fill('a, e, i, o, u');
    await page.locator('#consonants').fill('p, t, k, m, n, s');
    await page.locator('#syllableStructures').fill('CV, CVC, VC');
    await page.getByRole('button', { name: 'Guardar Perfil' }).click();

    await page.getByRole('button', { name: /Generar pool de palabras/ }).click();

    const heading = page.getByRole('heading', { name: /Auditoría de Pool Generado/ });
    await expect(heading).toBeVisible({ timeout: 20000 });

    const approve = page.getByRole('button', { name: /Aprobar Todas \(\d+\)/ });
    await expect(approve).toBeVisible({ timeout: 15000 });
    await expect(approve).not.toBeDisabled();
    const pendingMatch = (await approve.innerText()).match(/\((\d+)\)/);
    expect(pendingMatch, 'El botón debe exponer la cantidad pendiente').not.toBeNull();
    expect(Number(pendingMatch![1]), 'El pool debe generar al menos una palabra').toBeGreaterThan(0);

    // Aprobar el lote lo encola en el léxico y cierra la auditoría.
    await approve.click();
    await expect(page.getByText(/aprobadas y encoladas en el léxico/)).toBeVisible({
      timeout: 20000,
    });
    await expect(heading).toHaveCount(0);

    expect(
      pageErrors,
      `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
    ).toEqual([]);
  });
});