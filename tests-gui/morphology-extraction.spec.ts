import { test, expect } from '@playwright/test';
import {
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
  createLexiconFromSelector,
  registerWord,
} from './helpers';

/**
 * E2E de la extracción morfológica del léxico (GAUNTLET v3.14 FASE MY / FASE D,
 * checklist demo ítem 7): crear léxico → registrar pares raíz → forma →
 * módulo Gramática → Morfología → "Extraer del léxico" → afirmar la evidencia
 * por regla (base → forma) junto a cada afijo editable → reintentar sin duplicar.
 *
 * Cubre el flujo puramente local (sin IA ni credenciales): la morfología NO se
 * define a mano antes de tener datos, se infiere del léxico activo y la fusión
 * por clave tipo:grafía garantiza idempotencia.
 */
test('gramática: extraer morfología del léxico con evidencia por regla y sin duplicar', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'Loxar Morphology E2E', 'Español');

  // Dos pares con el mismo sufijo -n y uno con -ka: agrupan en 2 reglas con
  // evidencia (2 y 1 pares) y ninguna supera el umbral de filtrado (3 < 6).
  await registerWord(page, {
    significado: 'caballo',
    raiz: 'pata',
    lexema: 'patan',
    categoria: 'Sustantivo',
  });
  await registerWord(page, {
    significado: 'agua',
    raiz: 'mila',
    lexema: 'milan',
    categoria: 'Sustantivo',
  });
  await registerWord(page, {
    significado: 'sol',
    raiz: 'tun',
    lexema: 'tunka',
    categoria: 'Sustantivo',
  });

  await sidebarButton(page, 'Gramática').click();

  // Un léxico nuevo puede abrir el asistente una vez; este flujo no lo valida.
  const wizard = page.getByRole('dialog', { name: 'Asistente de gramática' });
  if (await wizard.isVisible().catch(() => false)) {
    await wizard.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(wizard).toBeHidden({ timeout: 15000 });
  }

  // El sidebar de módulos de Gramática es el único <nav> de esta vista.
  await page.locator('nav').getByRole('button', { name: /Morfología/ }).click();

  const extractBtn = page.getByRole('button', { name: 'Extraer del léxico' });
  await expect(extractBtn).toBeVisible({ timeout: 15000 });
  await extractBtn.click();

  const summary = page.getByTestId('morphology-extraction-summary');
  await expect(summary).toBeVisible({ timeout: 15000 });
  await expect(summary).toContainText('Extraído de 3 entradas');
  await expect(summary).toContainText('3 pares base → forma observados');
  await expect(summary).toContainText('Reintentar no duplica');

  const evidence = page.getByTestId('morphology-affix-evidence');
  await expect(evidence).toHaveCount(2, { timeout: 15000 });

  const suffixN = evidence.filter({ hasText: 'pata → patan' });
  await expect(suffixN).toHaveCount(1);
  await expect(suffixN).toContainText('Evidencia (2):');
  await expect(suffixN).toContainText('mila → milan');

  const suffixKa = evidence.filter({ hasText: 'tun → tunka' });
  await expect(suffixKa).toHaveCount(1);
  await expect(suffixKa).toContainText('Evidencia (1):');

  // Los afijos inferidos quedan editables en el inventario real. Los dos inputs
  // comparten placeholder, así que se leen todos de una vez (evita strict mode).
  const affixForms = page.locator('input[placeholder="-ka"]');
  await expect(affixForms).toHaveCount(2);
  expect(
    await affixForms.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value)),
  ).toEqual(['-n', '-ka']);
  const affixToggles = page.getByRole('checkbox', { name: 'Activar afijo' });
  await expect(affixToggles).toHaveCount(2);

  // Segunda pasada: la fusión por tipo:grafía no debe alterar el inventario.
  await extractBtn.click();
  await expect(summary).toContainText('Extraído de 3 entradas');
  await expect(summary).toContainText('2 afijos en el inventario');
  await expect(evidence).toHaveCount(2);
  await expect(affixToggles).toHaveCount(2);
  await expect(suffixN).toContainText('pata → patan');
  await expect(suffixKa).toContainText('tun → tunka');

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
