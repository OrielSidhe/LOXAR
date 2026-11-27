# GAUNTLET v3.14 — REPORTE FINAL EVIDENCE-BASED (FASE R)

**Emitido:** 2026-11-27 07:00 (Hora estándar central, México).
**HEAD verificado:** `f097939` (`master`, árbol limpio al arrancar).
**Publicación:** `origin/master` en `4e3f444`; 62 commits locales sin publicar.
**Veredicto:** beta funcional en local con verificación estática en verde. El cierre formal de v3.14
sigue supeditado a FASE D (demo del dueño) y a la autorización de push + CI para este tip.

---

## 1. Alcance y criterio

La spec v3.14 exige seis fases de código (EX, CMP, NAV, FX, MY, FLU), una checklist de demo
ejecutada por el dueño (FASE D) y un reporte final evidence-based (FASE R). Este documento es FASE R:
consolida la evidencia verificable de las fases cerradas y del estado beta actual. No sustituye la
demo del dueño ni inventa resultados de ejecución no realizados.

La filosofía del proyecto —léxico + gramática primero, fonología y morfología extraídas y
editables— quedó implementada y cubierta por tests; no se reporta como pendiente.

## 2. Fases entregadas

| Fase | Objetivo | Commit | Evidencia de código |
|---|---|---|---|
| 0 | Spec + auditoría de terreno | `9047973` | `docs/gauntlets/GAUNTLET_v3.14.md` |
| EX | Export real TXT + dropdown unido a Settings | `919fee1` | `src/utils/lexiconExport.ts` (json/csv/md/txt) |
| CMP | Comparación y merge de léxicos | `db9587d` | `LexiconCompareModal`, `src/utils/lexiconCompareFile.ts` |
| NAV | Paso rápido Workbench ↔ Léxico | `719a33c` | barra de herramientas del léxico |
| FX | Extracción fonológica del léxico | `094eee9` | panel de fonología editable |
| MY | Extracción morfológica con evidencia | `a5f5c3a` | `src/utils/morphologyExtraction.ts`, `GrammarAffix.evidence` |
| FLU | Léxico/gramática primero | `9921103` | asistente de gramática no bloqueante |
| QA/beta | Correcciones de flujo y cobertura | `d1f5f62`, `551bd44`, `e4aba36`, `8d41234` | CMP con léxicos sin guardar, export TXT/MD real, `exportPath` sincronizado, cierre del traductor |

Las siete fases de código están CERRADAS. Ninguna se marca como cerrada sin commit.

## 3. Verificación ejecutada en esta corrida

Comandos ejecutados sobre `f097939`, con salida real:

- `npm run typecheck` → **0 errores** (`tsc --noEmit`).
- `npm run lint` → **OK** (`✓ Escape validation passed — no illegal sequences found.`).
- `npm run build` → **OK**, `✓ built in 27.53s`. Warning no bloqueante: chunk `main` de 1.55 MB y
  `GrammarImporterModal` de 348.69 kB (lazy). No afecta la funcionalidad beta.
- `npx vitest run` → **131/131 archivos, 999/999 tests**, 66.96 s.
- `npm run audit:orphans` → **13 huérfanos** sobre 323 archivos de `src/`; baseline estable,
  todos son decisión de producto o deuda documentada (no se borraron).

**`npm run test:gui`: NO EJECUTADO EN ESTA CORRIDA.** El SOP del proyecto (§9) lo declara
resource-intensivo y opt-in; en un cron sin usuario no hay autorización para su consumo de
CPU/disco. Los specs existen y fueron verificados en corridas previas, pero este reporte no los
presenta como ejecutados hoy.

## 4. Cobertura de la checklist de demo (FASE D)

Cada ítem de la checklist tiene un spec E2E escrito y verificado en corridas anteriores con
`--workers=1`. Estado actual: **ítem 5 marcado `[x]` en la spec**; los ocho ítems tienen cobertura
automática, y la ejecución manual del dueño sigue siendo el gate de FASE D.

| Ítem de la checklist | Spec |
|---|---|
| 1. MD+TXT persiste en Settings y el dropdown muestra solo MD/TXT | `tests-gui/export-formats.spec.ts` |
| 2. Export TXT legible y completo | `tests-gui/export-content.spec.ts` |
| 3. Comparar léxicos A/B con diferencias campo a campo | `tests-gui/lexicon-compare-merge.spec.ts` |
| 4. Añadir todas las faltantes y una por descarte | `tests-gui/lexicon-compare-merge.spec.ts` |
| 5. Salto Workbench → Léxico → Workbench sin pérdida | `tests-gui/workbench-lexicon-jump.spec.ts` |
| 6. Extracción fonológica editable e idempotente | `tests-gui/phonology-extraction.spec.ts` |
| 7. Morfología extraída con evidencia por regla | `tests-gui/morphology-extraction.spec.ts` |
| 8. Nuevo proyecto empieza por léxico | `tests-gui/lexicon-first-start.spec.ts` |

## 5. Publicación y CI

- Último run verde verificado en el tip publicado: `45818130442` (success, head `4e3f444`),
  previo `45816750895` (success, head `0d6f443`).
- Los 62 commits locales —incluidas las seis fases de v3.14 y el QA/beta posterior— **no tienen
  número de run**: no se publicaron. El SOP (§2f) exige autorización para acciones con efectos
  externos, por lo que el cron no hizo push.
- Cerrar la condición "push + CI verde con número de run" requiere: autorizar `git push`,
  verificar el run filtrando por `headSha`, y confirmar `attempt` en verde.

## 6. Deuda y límites conocidos (no bloqueantes para beta)

- 13 módulos huérfanos en `src/`: features completas sin montar (decisión de producto),
  `strategyBridge`/`typologyProfile` con tests propios, y `jsonWorker` no cableable por CSP de Tauri.
- `jsonWorker` implementado pero sin uso runtime; `sqlStorage` serializa sincrónicamente.
- El flujo de auditoría de `useWorkQueue` navega a `workbench` porque nunca existió un tab `audit`.
- Tamaño del bundle principal (1.55 MB): optimizable, no bloqueante.

## 7. Veredicto

**Beta funcional: SÍ en local.** El flujo léxico → gramática → extracción → exportación está
implementado y la suite estática pasa completa (999/999). **Cierre formal de v3.14: PENDIENTE**
de (a) FASE D, que ejecuta el dueño con sus credenciales y datos reales, y (b) autorización de
push + CI sobre `f097939`. Este reporte no declara FASE D cerrada y no reporta CI verde sin número
de run.
