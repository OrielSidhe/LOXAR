import { test, expect } from '@playwright/test';
import {
  disableGuidedTour,
  enterDashboard,
  sidebarButton,
  createLexiconFromSelector,
  registerWord,
} from './helpers';

/**
 * E2E de la extracción fonológica del léxico (GAUNTLET v3.14 FASE FX / FASE D,
 * checklist demo ítem 6): crear léxico → registrar formas superficiales →
 * módulo Gramática → Fonología → "Extraer del léxico" → inventario editable
 * inferido → reintentar sin duplicar.
 *
 * Cubre el flujo puramente local (sin IA ni credenciales): la fonología NO se
 * define a mano antes de tener datos, se infiere del léxico activo y la fusión
 * por unión de conjuntos garantiza idempotencia.
 */
test('gramática: extraer fonología del léxico y reintentar sin duplicar', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));

  await disableGuidedTour(page);
  await enterDashboard(page);
  await createLexiconFromSelector(page, 'Loxar Phonology E2E', 'Español');

  // Tres formas con grafemas distintos aseguran evidencia no vacía.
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
  await registerWord(page, {
    significado: 'sol',
    raiz: 'tun',
    lexema: 'tun',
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
  await page.locator('nav').getByRole('button', { name: /Fonología/ }).click();

  const extractBtn = page.getByRole('button', { name: 'Extraer del léxico' });
  await expect(extractBtn).toBeVisible({ timeout: 15000 });
  await extractBtn.click();

  const summary = page.getByTestId('phonology-extraction-summary');
  await expect(summary).toBeVisible({ timeout: 15000 });
  await expect(summary).toContainText('Extraído de 3 formas');
  await expect(summary).toContainText('Reintentar no duplica');

  const consonants = page.locator('input[placeholder="p, t, k, b, d, g..."]');
  const vowels = page.locator('input[placeholder="a, e, i, o, u..."]');
  const firstConsonants = await consonants.inputValue();
  const firstVowels = await vowels.inputValue();
  expect(firstConsonants.length).toBeGreaterThan(0);
  expect(firstVowels.length).toBeGreaterThan(0);

  // Segunda pasada: la unión de conjuntos no debe alterar el inventario.
  await extractBtn.click();
  await expect(summary).toContainText('Extraído de 3 formas');
  expect(await consonants.inputValue()).toBe(firstConsonants);
  expect(await vowels.inputValue()).toBe(firstVowels);

  expect(
    pageErrors,
    `Errores no capturados en runtime: ${pageErrors.join(' | ')}`,
  ).toEqual([]);
});
