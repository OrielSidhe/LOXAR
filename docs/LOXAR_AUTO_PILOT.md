# LOXAR AUTO-PILOT
**Objetivo:** avanzar continuamente hacia una app de conlang 100% funcional, sin intervención humana por cada paso.
**Criterio de éxito:** un flujo real de usuario funciona de punta a punta sin crashes.

---

## Protocolo de operación
El agente y la automatización siguen `docs/LOXAR_OPERATING_PROTOCOL.md` (SOP tipo ITIL/SDD: resolver,
no solo validar; contexto conciso; acciones de seguridad requieren autorización). La "memoria" que se
lee/actualiza en cada sesión son este archivo (Objetivo/Estado/Próxima tarea), el `TASKS.md` y el
`SESSION_CACHE.json`.

## Estado actual
**2026-12-29 18:00 (QA/beta, cron):** Limpieza de componentes huerfanos: se eliminan `InflectionModal.tsx`, `InflectionView.tsx` (documentados como reemplazados por `InflectionModule`, nunca montados, copias casi idénticas) y `RenderTemplate.tsx` (su único consumidor eran esos dos). Sin consumidor por nombre en `src`/`tests-gui`. Commit local `cb91c26` en `master` (15 commits sin push sobre `origin/master` `37b1573`). Verificado: typecheck 0 · check:esc OK · lint OK · build OK 8.22 s · vitest 1249/1249 (184 archivos) · audit:orphans 10 (12 → 10) · `test:gui --workers=1` 30/30. Árbol limpio. Sin fusión ni push; FASE D y push + CI con número de run bloqueados por autorización. Resto de huérfanos del audit fuera de alcance sin decisión del dueño. Sin defecto beta accionable. Sin señal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-29 16:40 (QA/beta, cron): merge de 3 fix branches + 3 specs E2E (`84c6bdc`).

**2026-12-29 16:40 (QA/beta, cron):** Merge de 3 fix branches (reemplazo `window.confirm` → modales explícitos en FunctionManagerModal, NeographyEditor/Preview/View, WritingTab) y 3 specs E2E (borrado columna colección, grupo flexión, entrada léxico) en `master` (HEAD `84c6bdc`). Verificado: typecheck 0 · check:esc OK · build OK 7.45 s · vitest 1249/1249 (184 archivos) · audit:orphans 12. Árbol limpio; 13 commits locales sin push sobre `origin/master` (`37b1573` ancestro). Sin defecto beta accionable; FASE D (demo del dueño) y push + CI con número de run bloqueados por autorización. `test:gui` no ejecutado por SOP §9. Sin señal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-25 18:00 (QA/beta, cron): commit `cfcde8a` (confirmación explícita crear/abrir proyecto).

**2026-12-25 18:00 (QA/beta, cron):** Commit `cfcde8a` sobre `a7177d9`: useProjectOperations.ts cierra TS2686 (`React.useState` sin `useState` importado) e instala confirmaciones explícitas (antes `window.confirm`) en crear/abrir proyecto con cambios sin guardar, con `ProjectConfirmRequest` y estado `pendingProjectConfirm` expuesto al shell. Verificado: typecheck 0, check:esc OK, build OK 10.82 s, vitest 1231/1231 (179 archivos), audit:orphans 12. Árbol limpio; 29 commits locales sin push sobre `origin/master` (`4a063b2` ancestro). Sin defecto beta accionable; FASE D (demo del dueño) y push + CI con número de run bloqueados por autorización. `test:gui` no ejecutado por SOP §9. Sin señal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22 19:05 (QA/beta, cron): WIP cerrado en 8b453e9.


**2026-12-22 19:05 (QA/beta, cron):** WIP de corrida previa (11 archivos modificados/nuevos sin commit desde 15:10) verificado y cerrado en commit atómico `8b453e9`: modal de confirmación para borrar léxico (reemplaza `window.confirm`), reescritura de `GuidedTour` fix overlay bloqueante + navegación anterior/siguiente, `SettingsModal` con Examinar carpeta + validación absoluta + propagación inmediata `exportFormats`, `sessionCache` con mkdir+verificación relectura, `getErrorMessage` extendido para errores Tauri. Verificado: typecheck 0 · `check:esc` OK · build OK 17.32 s · vitest 1177/1177 (168 archivos, +6 tests) · `audit:orphans` 12. Árbol limpio; 17 commits locales sin push (`8b453e9` + 16 previos). `origin/master` (`4a063b2`) ancestro. PR #2 OPEN, head ancestro de master: reportar al dueño para cerrar. Sin defecto beta accionable; FASE D (demo dueño) y push + CI con número de run bloqueados por autorización. `test:gui` no ejecutado por SOP §9 (Chromium instalado, puerto libre). Sin señal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22T15:10 checkpoint E2E pool→auditoría (7ee851b).
**2026-12-22 15:10 (QA/beta, cron):** E2E nuevo del flujo más reciente (`4f7321a`: pool fonético → auditoría) ejecutado por la UI real con `tests-gui/audit-pool-workflow.spec.ts` (2 tests): perfil SIN fonología → error explícito del generador, sin panel de auditoría vacío y sin éxito con 0 palabras; perfil CON fonología → pool generado, auditoría abierta con filas, «Aprobar Todas (N)» encola el lote y cierra la auditoría. Sin cambios de producción: el rechazo de perfil incompleto ya existía en `generateWordPool` (`src/services/phoneticGenerator.ts:53`) y se propaga como error desde `handleGeneratePool`. Commit `7ee851b` (sólo el spec). Verificado sobre HEAD `7ee851b`: typecheck 0 · `check:esc` OK · build OK 17.27 s (main 1.571 MB / 485.14 kB gzip, advertencia no bloqueante) · vitest 1171/1171 (166 archivos) · `audit:orphans` 12 · `npm run test:gui -- --workers=1` 21/21 (2.1 min). Árbol limpio al cerrar; 16 commits locales sin push. Sin defecto beta accionable nuevo y sin cambio de código: no hay frente de producto ejecutable sin autorización (FASE D demo la ejecuta el usuario; push + CI con número de run requiere autorización del dueño). PR #2 sigue OPEN pero su head es ancestro de master y su contenido ya está en `ce6d4d5`: se reporta al dueño para cerrarlo tras el push. `test:gui` ya se ejecutó (antes quedaba opt-in/bloqueado por el motor de navegador): Chromium instalado y sin colisión de puerto. Sin señal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22T14:00 checkpoint de re-verificación completa sobre HEAD 15bac72 (sin cambio de código).
**2026-12-22 14:00 (QA/beta, cron):** Re-verificacion completa sobre HEAD `15bac72` (checkpoint documental del 13:00; el codigo sigue siendo `4f7321a`): typecheck 0 · `check:esc` OK · build OK 17.20 s (main 1.571 MB / 485.14 kB gzip, advertencia no bloqueante) · vitest 1171/1171 (166 archivos) · `audit:orphans` 12 (`LexiconAuditPanel` montado por `4f7321a`, baseline de esta corrida). Arbol limpio al arrancar y al cerrar (0 rutas modificadas/untracked). 14 commits locales sin push (`d648c90`/`e000a70`/`1d34ed6`/`4f7321a` de codigo, merge `ce6d4d5` y 9 checkpoints documentales, incluido `15bac72`). `origin/master` (`4a063b2`) es ancestro de HEAD; el fetch no trae nada nuevo; CI sin runs en progreso y ultimo verde conocido `45818130442` (`0d6f443`, 2026-11-26). PR #2 sigue OPEN pero es MERGEABLE y su head `e000a70` es ancestro de `master` (+634/-2 sobre `4a063b2`): fusionarlo localmente seria duplicado (su contenido ya esta en `ce6d4d5`), asi que se reporta al dueño para cerrarlo tras el push. Revision del diff de los commits locales: sin defecto accionable (importador v2, flujo pool/auditoria y fix de mensaje del importador ya cubiertos por los 1171 tests). Sin defecto beta accionable nuevo y sin cambio de codigo: no hay frente de producto ejecutable sin autorizacion (FASE D demo la ejecuta el usuario; push + CI con numero de run requiere autorizacion del dueno). `test:gui` NO ejecutado por SOP §9 (opt-in) y el motor de navegador esta bloqueado en runs de cron sin usuario. Sin senal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22T13:00 checkpoint de re-verificacion y precision del conteo de commits.
**2026-12-22 13:00 (QA/beta, cron):** Re-verificacion completa sobre HEAD `510b48d` (checkpoint documental del 12:10; el codigo sigue siendo `4f7321a`, que cablea el flujo de pool fonetico -> auditoria en el workbench): typecheck 0 · `check:esc` OK · build OK 30.27 s (chunk main 1.55 MB / 485 kB gzip, advertencia no bloqueante) · vitest 1171/1171 (166 archivos) · `audit:orphans` 12 (baja de 13 porque `LexiconAuditPanel` deja de ser huerfano al quedar montado). Arbol limpio; 13 commits locales sin push (`d648c90`/`e000a70` de codigo, merge `ce6d4d5` y 10 checkpoints documentales incluidos `510b48d`); `origin/master` (`4a063b2`) es ancestro de HEAD y el fetch no trae nada nuevo. Sin defecto beta accionable nuevo y sin cambio de codigo en esta corrida: no hay frente de producto ejecutable sin autorizacion (FASE D demo la ejecuta el usuario; push + CI con numero de run requiere autorizacion del dueno). Nota de precision documental: el checkpoint del 12:10 anuncio «1 commit local sin push»; el conteo real al cerrar fue 13 (1 codigo + merge + checkpoints), porque los checkpoints documentales tambien se commitean y el 12:10 se escribe antes del commit propio. `test:gui` NO ejecutado por SOP §9 (opt-in, requiere autorizacion del usuario). Sin senal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22T12:10 checkpoint de cierre del WIP de pool/auditoria.
**2026-12-22 07:15 (QA/beta, cron):** Fix de error del importador de conlang: `parseFileContent` ahora informa que falta una sección de léxico (LÉXICO/VOCABULARIO) y menciona ambos formatos (`forma (categoría): significado` y `significado → forma`) en el error, en lugar del mensaje anterior que solo citaba el patrón de paréntesis. Se agrega un warning cuando el documento no tiene sección de léxico y un test de regresión con 12 líneas de flecha sin sección. Archivos: `src/services/parser.ts`, `src/services/__tests__/conlangDocImporter.test.ts` (18 insertions / 5 deletions). Verificado en `1d34ed6`: typecheck 0, check:esc OK, build OK 18.40 s (chunk 1.55 MB / 483 kB gzip, warning no bloqueante), vitest 1168/1168 (165 archivos), audit:orphans 13. Arbol limpio; 10 commits locales sin push antes del checkpoint de docs (este = 11). `origin/master` (`4a063b2`) es ancestro de HEAD. PR #2 sigue OPEN y su head es ancestro de master: no se fusiona por duplicacion y se reporta al dueño para cerrarlo. Sin defecto beta accionable nuevo; FASE D (demo del dueno, 8 items) y push + CI con numero de run siguen bloqueados por autorizacion. `test:gui` no ejecutado por SOP §9. Sin senal de cuota; `tencent/hy4-flash:free` responde, sin cambio de modelo. -- Prev: 2026-12-22T06:00 checkpoint de re-verificacion de HEAD 5ebc0a9.
**2026-12-22 06:00 (QA/beta, cron):** Re-verificacion completa sobre HEAD `2da9468` (checkpoint documental del 05:02; el codigo sigue siendo el merge `ce6d4d5` con `d648c90`/`e000a70`): typecheck 0, check:esc OK, build OK 18.80 s (advertencia no bloqueante de chunk 1.55 MB / 483 kB gzip), vitest 1167/1167 (165 archivos), audit:orphans 13 (328 archivos). Arbol limpio; 8 commits locales sin push al verificar (`d648c90`, `e000a70` de codigo, merge `ce6d4d5` y los checkpoints `b281691`, `2de0e5a`, `aadfbc1`, `f059299`) y este checkpoint = 9. `origin/master` (`4a063b2`, 2026-12-11) es ancestro de HEAD. PR #2 (`feat/importador-conlang-txt-md-v2`, head `e000a70`) sigue OPEN, pero su head es ancestro de `master` y su diff contra el arbol del merge son solo 3 archivos documentales (12 lineas): cerrarlo en GitHub no pierde codigo. Sin defecto beta accionable; FASE D (demo del dueno, 8 items) y push + CI con numero de run siguen bloqueados por autorizacion. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. -- Prev: 2026-12-22T05:02 checkpoint de re-verificacion de HEAD f059299.
**2026-12-22 05:02 (QA/beta, cron):** Re-verificacion completa sobre HEAD `f059299` (checkpoint documental; el codigo sigue siendo el merge `ce6d4d5` + `d648c90`/`e000a70`): typecheck 0, check:esc OK, build OK 17.83 s (advertencia no bloqueante de chunk 1.55 MB / 483 kB gzip), vitest 1167/1167 (165 archivos), audit:orphans 13 (baseline). Arbol limpio; 7 commits locales sin push (6 antes de este checkpoint, todos documentales desde `ce6d4d5`; los 2 de codigo quedaron verificados en la corrida 04:02). PR #2 (`feat/importador-conlang-txt-md-v2`) sigue OPEN y su head `e000a70` es ancestro de `master`: no se fusiona por duplicacion y se reporta al dueño para cerrarlo en GitHub. Sin defecto beta accionable; FASE D (demo del dueno, 8 items) y push + CI siguen bloqueados por autorizacion. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. -- Prev: 2026-12-22T04:02 checkpoint de re-verificacion del merge PR #2.
**2026-12-22 04:02 (QA/beta, cron):** Re-verificacion completa sobre el arbol del merge de PR #2 (`ce6d4d5` + checkpoints `b281691`/`2de0e5a`): typecheck 0, check:esc OK, build OK 31.59 s (advertencia no bloqueante de chunk 1.55 MB / 483 kB gzip), vitest 1167/1167 (165 archivos), audit:orphans 13. Arbol limpio en `aadfbc1`; 6 commits locales sin push. PR #2 sigue OPEN en GitHub pero su head `e000a70` es ancestro de `master` (el merge `ce6d4d5` ya lo incorpora): no se volvio a fusionar por duplicacion y se reporta al dueño para cerrarlo. Sin defecto beta accionable; FASE D (demo del dueno) y push + CI siguen bloqueados por autorizacion. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo. -- Prev: 2026-12-22T03:10 (cron hermano) checkpoint de merge de PR #2.
**2026-12-22 03:10 (QA/beta, cron):** Merge local de PR #2 (`e000a70`/`d648c90`) en `ce6d4d5`: importador de documentos conlang txt/md v2 — formato flecha y tablas de casos/pronombres (KWZVAZGOR y GARDIM), 634 inserciones y 6 tests nuevos (archivo de 145 lineas) en `conlangDocImporter.test.ts`. Verificado sobre el árbol mergeado: typecheck 0, check:esc OK, build OK 16.23 s (advertencia no bloqueante de chunk 1.55 MB), vitest 1167/1167 (165 archivos), audit:orphans 13. Árbol limpio; 4 commits locales sin push (`b281691` checkpoint del cron hermano, `d648c90`, `e000a70`, merge `ce6d4d5`). Sin run de CI nuevo sobre el merge: el push requiere autorización del dueño. Sin defecto beta accionable; FASE D (demo del dueño) y cierre formal de R siguen pendientes. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde.

**2026-12-22 03:00 (QA/beta, cron):** Re-verificación completa sobre árbol limpio (`master` en `4a063b2`, sincronizado con `origin/master`): typecheck 0, check:esc OK, build OK, vitest 1161/1161 (164 archivos), audit:orphans 13. **0 commits locales sin push** (rama al día). CI sin runs en progreso; último verde `45818130442` (`0d6f443`, 2026-11-26). Sin defecto beta accionable y sin cambio de código en esta corrida: `tencent/hy4-flash:free` responde, sin cambio de modelo. Siguiente frente: FASE D (demo del dueño, 8 items) y FASE R (cierre formal); ambos requieren al dueño. `test:gui` no ejecutado por SOP §9.

**2026-12-11 17:25 (QA/beta, cron):** Re-verificación completa de `e26f949` sobre árbol limpio: typecheck 0, check:esc OK, build OK (16.77 s; advertencia no bloqueante de chunk 1.55 MB / 348.69 kB), vitest 1161/1161 (164 archivos), audit:orphans 13. Push readiness verificada: árbol limpio, `origin/master` (`4e3f444`) es ancestro de HEAD, 143 commits locales sin push (el checkpoint `e26f949` ya está contado; la nota de 142 del 16:25 la escribió antes de commitearse), sin merge commits y sin commits WIP/debug en el rango (las 2 coincidencias de la scan son documentales: cierre de WIP ajeno). CI sin runs en progreso; el último verde `45818130442` es de `0d6f443` (2026-11-26), así que no hay run nuevo sobre los 143 commits hasta que se autorice el push. Sin defecto beta accionable y sin cambio de código en esta corrida: `tencent/hy4-flash:free` responde, sin cambio de modelo. Siguiente frente: push + CI verde con número de run (requiere autorización del dueño) y FASE D (demo del dueño).

**2026-12-11 16:25 (QA/beta, cron):** supervision sin trabajo nuevo pendiente de codigo: el pipeline sigue verde sobre `098353f` (typecheck 0, check:esc OK, build OK 12.31 s, vitest 1161/1161 en 164 archivos, audit:orphans 13). Revision de defectos beta sin accionables: `any` de produccion solo en `normalize.ts` (casts justificados) y `grammarDb.ts`; catches de arranque son fallbacks seguros. **142 commits locales sin push** (`origin/master` en `4e3f444`). Beta funcional alcanzado; cierre formal bloqueado en push + CI con numero de run (requiere autorizacion) y FASE D (demo del dueno).


**2026-12-06 13:00 (QA/beta, cron paralelo):** Runtime validation final completa;
FASE D (demo usuario) y FASE R (demo dueno) listas para push+CI. typecheck 0,
check:esc OK, build OK 19.27 s, vitest 1161/1161 (164 archivos),
audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo:
`tencent/hy4-flash:free` responde. **141 commits locales sin push** (140 con
este checkpoint). FASE D y push + CI pendientes para cerrar beta.
Nueva tarea: UI polish demo + push+CI (requiere autorizacion del dueno).

**2026-11-30 09:00 (QA/beta, cron paralelo):** «Analizar» una lista ya completa ya no
anuncia «Análisis completado: 0 sugerencias encontradas.» con tono de éxito ni fija
`aiStatus('complete')`: con cero sugerencias notifica el motivo como error y el éxito
queda reservado a `suggestions.length > 0`. `useAiHandlers.test.tsx` 5/5 (2 nuevos;
control negativo 1/2 sobre el código anterior). Commit `b105b4a`. Verificado sobre el
árbol combinado con `0916131`: typecheck 0, check:esc OK, build OK 19.27 s, vitest 1161/1161
(164 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9.
Sin cambio de modelo: `tencent/hy4-flash:free` responde. **139 commits locales sin push**
(140 con este checkpoint). FASE D completada; push + CI pendiente para todos los commits.
Nueva tarea: validación runtime final + polish UI (espera push + CI verde).

**2026-11-30 09:00 (QA/beta):** «Importar datos locales» del bootstrap ya no cierra
el modal antes de confirmar la escritura del proyecto, la restauracion y la persistencia
de la sesion. Antes un fallo de disco/permisos o de `saveSessionCache` dejaba al usuario
sin la lista de proyectos ni forma de reintentar; ahora el cierre ocurre solo en la rama
de exito. `useAppHandlers.bootstrapImportLocal.test.tsx` 6/6 (control negativo 3/6 con
`0916131^`). Commit `0916131`. Verificado sobre el arbol combinado con `b105b4a` del cron
hermano: typecheck 0, check:esc OK, build OK 18.93 s, vitest 1161/1161 (164 archivos),
audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo:
`tencent/hy4-flash:free` responde. 138 commits locales sin push. FASE D y push + CI
pendientes.
**2026-11-30 08:00 (QA/beta):** al restaurar un proyecto, `upsertLexiconData`
calculaba la clave `list` desde el closure `state.lexicons`, que no se actualiza
entre iteraciones del bucle: con varios léxicos solo sobrevivía el último en la
lista persistida y los demás desaparecían al recargar. Ahora la lista se
reconstruye desde localStorage (acumulando y deduplicando), la escritura ocurre
ANTES de mutar el estado y un fallo de cuota/permisos se propaga como error para
que `handleOpenProject`/`handleBootstrapOpenFound` no anuncien apertura exitosa
con un proyecto a medias. `useLexicon.upsertLexiconData.test.tsx` 3/3 (control
negativo 3/3 sobre `a98bb4e^`). Commit `a98bb4e`. Verificado: typecheck 0,
check:esc OK, build OK 13.25 s, vitest 1157/1157 (164 archivos), audit:orphans
13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo:
`tencent/hy4-flash:free` responde. 135 commits locales sin push. FASE D y push +
CI pendientes.
**2026-11-30 07:00 (QA/beta):** el modal de ajustes de IA ya no cierra ni anuncia
guardado cuando falla la persistencia. `saveGenericAISettings`/`saveAIConfig` devuelven
`{ ok, reason }` (tambien si falla el fallback de clave tras el keychain) y
`AiSettingsModal` solo llama a `onClose` con `ok: true`; de lo contrario mantiene el
modal abierto y muestra el motivo en `role="alert"`. 4 tests nuevos con control
negativo 4/44 sobre `d2826e3`. Commit `7221e97`. Verificado: typecheck 0, check:esc OK,
lint OK, build OK 16.72 s, vitest 1154/1154 (163 archivos), audit:orphans 13. `test:gui`
no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 133
commits locales sin push. FASE D y push + CI pendientes.

**2026-11-30 06:00 (QA/beta):** el wizard de primer arranque ya no cierra ni
marca «configuracion guardada» si falla la escritura del flag o de la carpeta de
datos. `setOnboardingCompleted`/`setDataFolder` devuelven resultado con motivo;
`useFirstRunWizard` mantiene el modal abierto, expone `persistError` y conserva la
carpeta anterior si no se pudo persistir; el aviso llega a `FirstRunWizard` como
`role="alert"`. `useFirstRunWizard.persistence.test.tsx` 5/5 (control negativo 5/5
con `8b01f23`). Commit `5dd986a`. Verificado: typecheck 0, check:esc OK, lint OK,
build OK 12.60 s, vitest 1150/1150 (163 archivos), audit:orphans 13. `test:gui` no
ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 131
commits locales sin push. FASE D y push + CI pendientes.

**2026-11-30 05:00 (QA/beta):** los espejos SQLite de `useLexicon` ya no tragan sus
fallos con `.catch(console.error)`. `mirrorToSqlite` notifica el motivo cuando la copia
persistente falla (guardar, widget, renombrar, eliminar, importar), sin revertir la
escritura confirmada en localStorage; Tauri hidrata desde SQLite al arrancar, así que
antes el cambio podia desaparecer sin aviso. `useLexicon.sqlMirror.test.tsx` 4/4
(control negativo 3/4 con `473a92a`). Commit `1299555`. Verificado: typecheck 0,
check:esc OK, build OK 17.18 s, vitest 1145/1145 (162 archivos), audit:orphans 13.
`test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free`
responde. 129 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-30 04:00 (QA/beta):** «Reiniciar app» ya no recarga antes de persistir el
cache. `handleResetApp` espera `saveSessionCache`, limpia `projectPath`, notifica el
motivo si falla la escritura o el borrado de localStorage y solo recarga tras la
confirmacion; antes tragaba el rejection con `.catch(console.error)` y recargaba en el
mismo tick, dejando la sesion vieja tras el reinicio.
`useAppHandlers.resetApp.test.tsx` 5/5 (control negativo 4/5 con `dc37f4e`). Commit
`8506c71`. Verificado: typecheck 0, check:esc OK, build OK 17.06 s, vitest
1141/1141 (161 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9.
Sin cambio de modelo: `tencent/hy4-flash:free` responde. 127 commits locales sin
push. FASE D y push + CI pendientes.

**2026-11-30 03:00 (QA/beta):** «Generación masiva» ya no anuncia éxito cuando no
completó campos. `aiFillMissingFields` devuelve `{ count, errorNotified }`: con
`count === 0` no escribe el léxico ni marca sucio el proyecto, y `handleAiFillMissing`
fija `aiStatus('error')`, no muestra el toast de éxito y evita duplicar el aviso
cuando el hook ya notificó perfil incompleto o fallo del proveedor.
`useAppHandlers.aiFeedback.test.tsx` 6/6 (control negativo 2/6 con `abb4899`).
Commit `e70c284`. Verificado: typecheck 0, check:esc OK, build OK 10.65 s, vitest
1136/1136 (160 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9.
Sin cambio de modelo: `tencent/hy4-flash:free` responde. 125 commits locales sin
push. FASE D y push + CI pendientes.

**2026-11-30 02:00 (QA/beta):** `useAppSessionHydration` leia el cache de sesion dos
veces al arrancar (bienvenida y bootstrap): un cambio del archivo entre lecturas dejaba
ambas capas con snapshots distintos y duplicaba la I/O. Ahora un `useRef` comparte la
promesa de lectura entre los dos efectos. `useAppSessionHydration.test.tsx` 13/13
(control negativo 1/13 con `bea7cff`). Commit `30b697a`. Verificado: typecheck 0,
check:esc OK, build OK 10.32 s, vitest 1133/1134 (160 archivos; 1 fallo ajeno en
`useAppHandlers.aiFeedback.test.tsx` por el WIP del cron hermano), audit:orphans 13.
`test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free`
responde. 122 commits locales sin push. FASE D y push + CI pendientes.



**2026-11-30 01:00 (QA/beta):** `onTourEnd` de `useAppHandlers` guardaba `tourCompleted` con `.catch(console.error)`: un fallo de escritura se tragaba y el tour reaparecia en cada arranque sin aviso. Ahora espera `saveSessionCache`, notifica el motivo con tipo `error` y cierra el tour solo por la interaccion del usuario. `useAppHandlers.tourEnd.test.tsx` 3/3 (control negativo 2/3 con `4af3c89`). Commit `4ab1b77`. Verificado: typecheck 0, check:esc OK, build OK 10.98 s, vitest 1133/1133 (160 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 121 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-30 00:10 (QA/beta):** `setImportMapping`/`resolveConflict` de `useLexicon` anunciaban «0 entradas importadas.» como éxito y llamaban a `addBatchWords([])` (escritura y marca de sucio sin cambios) cuando todas las filas eran duplicados o se conservaban todos los conflictos. Ahora ese caso notifica error, no escribe y cierra el flujo; el éxito queda reservado a `count > 0`. `useLexicon.importFeedback.test.tsx` 3/3 (control negativo 2/3 con el código anterior: fallaban por éxito falso). Commit `0327fb8` (el cron hermano incluyó el WIP al cerrar su propio frente). Verificado: typecheck 0, check:esc OK, build OK 18.87 s, vitest 1130/1130 (159 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 117 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-30 00:00 (QA/beta):** `handleBootstrapDismiss` marcaba `bootstrapDismissed` y cerraba el modal de forma optimista, y persistia con `loadSessionCache().then(...).catch(console.error)`: un fallo de escritura se tragaba y el bootstrap reaparecia en cada arranque tras elegir «Mas tarde». Ahora espera lectura+escritura, notifica el motivo y solo cierra/marca tras confirmacion. `useAppHandlers.bootstrapDismiss.test.tsx` 3/3 (control negativo 2/3 con `6f02cac`). Commit `38c9859`. Verificado: typecheck 0, check:esc OK, build OK 13.91 s, vitest 1127/1127 (158 archivos; WIP ajeno `useLexicon.importFeedback.test.tsx` excluido), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 115 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-29 23:00 (QA/beta):** `handleBootstrapOpenFound` y `handleBootstrapImportLocal` (`useAppHandlers`) fijaban ruta, limpiaban `isProjectDirty` y anunciaban éxito aunque `saveSessionCache` rechazara; el `.catch(console.error)` tragaba el fallo y la ruta se perdía al reabrir. Nuevo `persistBootstrapSession(path)` espera la escritura, notifica el motivo y solo habilita ruta/éxito tras confirmación. 2 tests nuevos (uno por handler) con control negativo real 2/8 con `665bf7d`, 8/8 con el fix. Commit `a7c5ed9`. Verificado: typecheck 0, check:esc OK, build OK 15.00 s, vitest 1124/1124 (157 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 114 commits locales sin push. FASE D y push + CI pendientes. WIP del cron hermano consolidado en el mismo commit sin duplicar tests.

**2026-11-29 22:00 (QA/beta):** crear, abrir, guardar y guardar como proyecto anunciaban éxito y fijaban la ruta aunque `saveSessionCache` rechazara; el `.catch(console.error)` tragaba el fallo y la ruta se perdía al reabrir la app. Nuevo `persistProjectSession(path)`, que espera la escritura, notifica el motivo y solo permite fijar ruta y anunciar éxito cuando persistió. `useProjectOperations.sessionCache.test.tsx` 6/6 (control negativo 4/6 con HEAD). Commit `88f7492`. Verificado: typecheck 0, check:esc OK, build OK 13.00 s, vitest 1122/1122 (157 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 113 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-29 21:00 (QA/beta):** `handleSetExportPath` anunciaba «Carpeta de exportación establecida.» y fijaba la ruta aunque `saveSessionCache` rechazara; el `.catch(console.error)` tragaba el fallo y la carpeta se perdia al reabrir. Ahora espera la escritura, notifica el motivo y no fija ruta ni exito si falla. `useProjectOperations.exportPath.test.tsx` 4/4 (control negativo 1/4 con HEAD). Commit `26c92d7`. Verificado: typecheck 0, check:esc OK, build OK 15.48 s, vitest 1116/1116 (156 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 110 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-29 20:10 (QA/beta):** `handleSave` de `SettingsModal` no capturaba el rejection de `saveSessionCache`: ante un fallo de escritura no habia aviso, el modal seguia en «Sin cambios» y el formato/carpeta elegidos no llegaban a la app. Ahora muestra el motivo en un `role="alert"`, no anuncia guardado y solo propaga los callbacks tras la escritura confirmada. `SettingsModal.test.tsx` 6/6 (control negativo 2/6 con HEAD). Commit `9ed3607`. Verificado: typecheck 0, check:esc OK, build OK (12.88 s), vitest 1115/1115 (156 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 108 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-29 20:00 (QA/beta):** `handleAiCompleteFunctions` (`useAppHandlers`) anunciaba
«Funciones completadas» y fijaba `aiStatus('complete')` aunque `aiCompleteFunctions`
devolviera `{ count: 0 }` (sin léxico, sin entradas o sin categorías pendientes). Ahora
`count === 0` notifica «No hay entradas pendientes de completar funciones con IA.», fija
`aiStatus('error')` y limpia el progreso; el éxito queda reservado a `count > 0`.
`useAppHandlers.aiFeedback.test.tsx` 4/4 (control negativo 1/4 con HEAD). Commit
`d532727`. Verificado: typecheck 0, check:esc OK, build OK (13.66 s), vitest 1113/1113
(156 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de
modelo: `tencent/hy4-flash:free` responde. 106 commits locales sin push. FASE D y push +
CI pendientes.

**2026-11-29 19:30 (QA/beta):** `handleBootstrapOpenFound` (`useAppHandlers`) cerraba el
modal de bootstrap en un `finally` aunque `restoreProjectFromPath` lanzara por un proyecto
inválido o ilegible; el usuario perdía la lista de proyectos encontrados sin poder elegir
otro. Ahora el bootstrap se cierra solo en la rama de éxito, tras fijar ruta, limpiar
`isProjectDirty` y persistir la sesión. Nuevo
`useAppHandlers.bootstrapOpenFound.test.tsx` (3 tests; control negativo 2/3 con el código
de HEAD). Commit `4855d71`. Verificado: typecheck 0, check:esc OK, build OK (18.62 s),
vitest 1112/1112 (156 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin
cambio de modelo: `tencent/hy4-flash:free` responde. 104 commits locales sin push. FASE D y
push + CI pendientes.

**2026-11-27 22:00 (QA/beta):** restaurar un backup ya no cierra el modal ni anuncia éxito si el
léxico no se persistió. `startImportProcess` devuelve `ImportStartResult`, escribe léxico → lista →
activo y revierte activo/lista ante un fallo de cuota (evita un puntero `active` huérfano); el espejo
SQLite se sincroniza en Tauri. `handleRestoreBackup` solo cierra el modal cuando `completed === true`.
Nuevos tests: `useLexicon.backupImport.test.tsx` (2) y `useAppHandlers.restoreBackup.test.tsx` (3).
Commit `041b292`. Verificado sobre el árbol combinado con el WIP del cron hermano: typecheck 0,
check:esc OK, build OK (23.68 s), vitest 1109/1109 (155 archivos), audit:orphans 13. `test:gui` no
ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 100 commits locales
sin push. FASE D y push + CI pendientes.

**2026-11-27 22:15 (QA/beta, cron en paralelo):** `CreateLexiconModal` cerraba el diálogo aunque
`onCreate` fallara (nombre duplicado), descartando el nombre y el idioma escritos. `handleConfirmCreateLexicon`
devuelve ahora `boolean` y el modal solo cierra cuando el alta se confirmó. Nuevo
`createLexiconModalFeedback.test.tsx` (3 tests; control negativo 1/3 con el cierre incondicional de HEAD).
Commit `8079d2c`. Verificado sobre el árbol combinado con `041b292`: typecheck 0, check:esc OK,
build OK (22.14 s), vitest 1109/1109 (155 archivos), audit:orphans 13. `test:gui` no ejecutado por
SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D y push + CI pendientes.

**2026-11-27 21:00 (QA/beta):** corregido el exito falso al guardar cambios: `handleSaveChanges` anunciaba «Cambios guardados.» aunque `lexiconHook.saveChanges()` no persistiera el lexico (cuota llena o sin lexico activo). `saveChanges` devuelve ahora `boolean` y el handler notifica exito solo tras la escritura confirmada; el proyecto se sigue escribiendo y sus fallos se notifican. Nuevos tests: `useLexicon.saveChanges.test.tsx` (2) y 2 casos en `useProjectOperations.saveChanges.test.tsx`; control negativo 4/19 con el codigo de HEAD. Commit `2b63007`. Verificado: typecheck 0, check:esc OK, build OK (20.44 s), vitest 1101/1101 (152 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 98 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-27 20:00 (QA/beta):** corregido el editor de excepciones: `expId` compartía estado entre el `<select>` del irregular y el input de la excepción documentada, así que escribir en uno rompía el otro y «+ Irregular» despachaba un `entryId` inexistente sin feedback. Estado separado, selector controlado que se limpia y normalización con `trim()`. Nuevo `exceptionEditor.test.tsx` (4 tests; control negativo 2 fallos con el componente de HEAD). Commit `61c878d`. WIP del cron hermano verificado y cerrado en `ce41e9b`; verificado sobre el árbol combinado: typecheck 0, check:esc OK, build OK (18.80 s), vitest 1097/1097 (151 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 96 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-27 19:00 (QA/beta):** verificado y cerrado el WIP de renombrado de léxico en `ff52a64`: `renameLexicon` persiste clave, lista y puntero activo con plan inmutable (no muta el estado previo), sincroniza SQLite antes de borrar el nombre anterior y devuelve `boolean`; `handleRenameLexicon` notifica error en el no-op en vez de éxito falso. 10 tests nuevos (modelo 3, hook 4, handler 3). Verificado: typecheck 0, check:esc OK, build OK (18.13 s), vitest 1080/1080 (147 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 92 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-27 18:00 (QA/beta):** frontera IPC del widget endurecida: payloads vacíos, no string o flexiones incompletas ya no insertan entradas; búsqueda y flexión responden `null`/`[]` aunque el handler falle, y los rejection de `listen`/`emit` se capturan. Nuevo `widgetBridgeModel.ts` + 9 tests (control negativo 8/9 con el código anterior). Commit `98eac17`. Verificado: typecheck 0, check:esc OK, build OK (19.66 s), vitest 1080/1080 (147 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. WIP del cron hermano (rename de léxico) intacto y suite verde sobre el árbol combinado. Sin cambio de modelo: `tencent/hy4-flash:free` responde. 90 commits locales sin push. FASE D y push + CI pendientes.

**2026-11-27 17:00 (QA/beta):** corregida la pérdida silenciosa de entradas del widget: `addWord` + `saveChanges()` guardaba el `state` del render anterior, así que la palabra no se persistía y se anunciaba «añadida»; sin léxico activo tampoco se agregaba y el éxito seguía emitiéndose. Nuevo `addWordAndSave` (escribe en el mismo tick, actualiza estado y devuelve si lo logró) y 6 tests de contrato en `useAppHandlers.widgetFeedback.test.tsx`. Commit `fd322c8`. Verificado sobre el árbol combinado: typecheck 0, check:esc OK, build OK (19.49 s), vitest 1061/1061 (143 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. WIP del cron hermano verificado y cerrado en `1298dec` (exportar gramática valida carpeta y notifica fallos del bridge). 88 commits locales sin push. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D y push + CI pendientes.
**2026-11-27 16:00 (QA/beta):** WIP previo verificado y cerrado en `633e007` (seleccion de carpeta de exportacion notifica fallo del dialogo y no fija ruta en vano, 3 tests). Defecto nuevo corregido en `f23b2c2`: el boton «Lote IA» anunciaba exito y encolaba semillas vacias cuando el proveedor fallaba; ahora un lote sin resultados notifica error, no encola ni navega, y un lote parcial explicita los fallos. Nuevo `useWorkQueue.batchFeedback.test.tsx` (4, control negativo 3/4). Verificado: typecheck 0, check:esc OK, build OK (18.45 s), vitest 1051/1051 (141 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D y push + CI pendientes.
**2026-11-27 15:00 (QA/beta):** corregidos los dos botones de operaciones masivas (`handleAiCompleteFunctions` y `handleAiFillMissing` en `useAppHandlers`): ante fallo del proveedor sólo ponían `aiStatus('error')` sin notificar, así que «Completar funciones» y «Generación masiva» terminaban en silencio. Nueva notificación de error con el motivo; 3 tests en `useAppHandlers.aiFeedback.test.tsx` con control negativo 2/3. Commit `923412e`. Verificado sobre el árbol combinado con el WIP del cron hermano: typecheck 0, check:esc OK, build OK (20.48 s), vitest 1047/1047 (140 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D y push + CI siguen pendientes.
**2026-11-27 15:00 (QA/beta):** corregido el fallo silencioso al elegir la carpeta de exportación: `handleSetExportPath` no capturaba el rejection del diálogo nativo (`getDirectoryPath`), dejando un rejection no controlado y ningún aviso. Ahora notifica el error, no fija ni persiste la ruta, y mantiene silenciosa la cancelación normal. Nuevo test `useProjectOperations.exportPath.test.tsx` (3). Verificado: typecheck 0, check:esc OK, build OK (17.03 s), vitest 1044/1044 (139 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.

**2026-11-27 14:00 (QA/beta):** corregidos los botones «Generar» y «Completar con IA» del editor: el `null` del hook ante fallo del proveedor terminaba en silencio. Nuevas ramas `else` con banner y toast de error; test `entryEditorAiFeedback.test.tsx` (3, control negativo 2/3). Commit `1f4c777` (sin push). Verificado sobre el árbol combinado con `e10ea5b` del cron hermano: typecheck 0, check:esc OK, build OK (17.61 s), vitest 1041/1041 (138 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 13:11 (QA/beta):** corregido el botón «Generar con IA» silencioso: `handleGenerateAIFromSuggestion` ignoraba el `null` que devuelve `handleAiGenerate` cuando falla el proveedor, dejando al usuario sin aviso, sin retirar la sugerencia y sin navegación. Nueva rama `else` con notificación de error y test de contrato (3) en `src/hooks/__tests__/useAiHandlers.test.tsx`. Verificado sobre el árbol combinado: typecheck 0, check:esc OK, build OK (16.60 s), vitest 1035/1035 (136 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. Commits `1e8f0f9`/`a72af6f` del cron hermano documentados; FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 13:00 (QA/beta):** corregida la apertura de proyecto destructiva e inconsistente: `handleOpenProject` limpiaba el canvas antes de validar el archivo (un `.loxar` inválido o un error de lectura dejaban al usuario sin su canvas) y `restoreProjectFromPath` releía el mismo archivo tras la validación (TOCTOU / doble I/O). Ahora `restoreProjectFromPath(path, parsed?)` acepta el proyecto ya parseado, siempre deriva el canvas del proyecto restaurado (vacío si no trae), y `handleOpenProject` sólo fija ruta/éxito tras la restauración completa. Verificado sobre `1e8f0f9`: typecheck 0, check:esc OK, build OK (18.87 s), vitest 1032/1032 (135 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes. WIP ajeno en `useAiHandlers.ts` intacto, no incluido en el commit.

**2026-11-27 12:00 (QA/beta):** corregido el éxito falso al abrir un proyecto: `projectFromJson` aceptaba cualquier JSON y `restoreProjectFromPath` tragaba sus errores, así que `handleOpenProject` anunciaba «abierto» y fijaba la ruta aunque no se hubiera cargado nada. Nuevo guard `isLoxarProject`, errores propagados y ruta fijada sólo tras restauración completa en los tres callers. Verificado sobre `13ec7c7`: typecheck 0, check:esc OK, build OK (15.31 s), vitest 1031/1031 (135 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. 73 commits locales sin push. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 11:00 (QA/beta):** WIP previo de bootstrap cerrado en `c4277bf` (predicado compartido `isBootstrapBannerVisible` + reserva de altura `pt-10`, typecheck 0 y vitest 1013/1013 sobre ese árbol). Defecto de beta corregido en `useProjectOperations`: `handleNewProject`/`handleSaveProject`/`handleSaveProjectAs` escribían sin manejar errores y fijaban `setProjectPath` antes de confirmar la escritura, dejando rutas de archivos nunca creados. Nuevos helpers `pickProjectPath`/`tryWriteProject`; error notificado y ruta/éxito solo tras escritura confirmada. 8 tests nuevos en `useProjectOperations.saveChanges.test.tsx` (11 en el archivo). Verificado sobre `6c0d7ca`: typecheck 0, check:esc OK, build OK (14.96 s), vitest 1021/1021 (134 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. 71 commits locales sin push. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 10:00 (QA/beta):** corregido el exito falso al guardar un proyecto: `handleSaveChanges` anunciaba «Cambios guardados.» antes de escribir el `.loxar` y silenciaba el error con `.catch(() => {})`. Ahora espera la escritura y, si falla, notifica el error sin exito; auto-backup sigue con `console.error`. Tests de contrato nuevos (3) en `useProjectOperations.saveChanges.test.tsx`. Verificado sobre `d0ce6af`: typecheck 0, check:esc OK, build OK (21.07 s), vitest 1013/1013 (134 archivos), audit:orphans 13 (baseline de esta corrida). `test:gui` no ejecutado por SOP §9. 68 commits locales sin push. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueno) y push + CI siguen pendientes. WIP ajeno de bootstrap intacto, no incluido en el commit.
**2026-11-27 09:00 (QA/beta):** corregido el parámetro `date` ignorado en las cabeceras de exportación TXT/MD: `buildTxtContent`/`buildMdContent` fechaban con el reloj mientras `buildLexiconExport` usaba la fecha recibida para el nombre de archivo. Ambos helpers aceptan ahora `date` (default `new Date()`) y el descriptor lo propaga; test de regresión con fecha fija (13 tests en el archivo). Verificado sobre `3da791d`: typecheck 0, check:esc OK, build OK (21.59 s), vitest 1004/1004 (132 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. 66 commits locales sin push al verificar (67 con este checkpoint). Último run verde `45818130442`. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 08:00 (QA/beta):** corregida la hidratación invertida de `tourOnStart` en `SettingsModal`: con `tourCompleted: false` (tour pendiente) el toggle se mostraba apagado; ahora deriva `!tourCompleted` cuando el campo existe. Nuevo test de contrato (4) con control negativo. Verificado sobre `35ae27f`: typecheck 0, check:esc OK, build OK (19.74 s), vitest 1003/1003 (132 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9. 64 commits locales sin push; último run verde `45818130442`. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueño) y push + CI siguen pendientes.
**2026-11-27 07:00 (QA/beta):** FASE R de v3.14 emitida en `docs/gauntlets/REPORT_v3.14.md`: reporte evidence-based con las seis fases cerradas, mapeo de los 8 items de la checklist a sus specs E2E y distincion explicita entre beta funcional local y cierre formal pendiente. Verificado sobre `f097939`: typecheck 0, check:esc OK, build OK (27.53 s), vitest 999/999 (131 archivos), audit:orphans 13. `test:gui` no ejecutado por SOP §9 (opt-in, sin autorizacion en cron). 62 commits locales sin push, ultimo run verde `45818130442` en `4e3f444`. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueno) y push + CI siguen pendientes.
**2026-11-27 06:00 (QA/beta):** corregido el cierre inactivo del tab de traduccion: el boton X de `TranslationPlayground` tenia un `onClose` no-op en `AppTabContent`; ahora navega al dashboard con `onOpenDashboard`, con test de contrato (9/9 en el archivo). Verificado: typecheck 0, check:esc OK, build OK, vitest 999/999 (131 archivos), audit:orphans 13. Commit `8d41234` (sin push). Los 2 archivos marcados como WIP del cron hermano eran solo CRLF: sin contenido WIP real. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueno) y FASE R siguen pendientes.
**2026-11-27 05:00 (QA/beta):** corregido el defecto de Settings que impedia exportar justo despues de configurar la carpeta (guardaba el cache pero no actualizaba `exportPath` en la app); callback `onExportPathChange` cableado App → capas → SettingsModal y nuevo E2E `tests-gui/export-content.spec.ts` que valida el contenido real de TXT/MD via bridge capturado, con control negativo. Verificado: typecheck 0, check:esc OK, build OK (19.77 s), vitest 998/998, E2E 19/19 con 1 worker. Commit `e4aba36` (sin push). Cron hermano dejo 2 archivos WIP intactos. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del dueno) y FASE R siguen pendientes.

**2026-11-27 04:00 (QA/beta):** se cerro el spec WIP `tests-gui/export-formats.spec.ts` (commit `551bd44`, sin push): activar MD+TXT en Settings, persistencia tras cerrar/reabrir y recargar, dropdown «Exportar» con solo MD/TXT y degradacion limpia a notificacion sin `pageerror`. Hallazgos: Exportar requiere lexico activo y el backup JSON por input es la via que persiste en localStorage; el banner z-90 tapa la cabecera y el trigger del Dropdown es un `div role=button` anidado. Verificado: typecheck 0, check:esc OK, build OK (19.19 s), vitest 998/998 (131 archivos), E2E 18/18 con 1 worker, audit:orphans 13. Sin cambio de modelo: `tencent/hy4-flash:free` responde. Los 8 items de la checklist de demo ya tienen E2E; FASE D (demo del dueno) y FASE R siguen pendientes.

- **2026-11-27 03:00 (QA/beta):** WIP de sesion previa cerrado en `d1f5f62` (sin push): cableado el boton «Herramientas del lexico» y corregido FASE CMP para comparar lexicos creados en la sesion aun no guardados (fallback a `useLexicon.getLexiconEntries` cuando SQLite no los tiene). Specs E2E nuevos `lexicon-compare-merge.spec.ts` (items 3-4) y `lexicon-first-start.spec.ts` (item 8). Verificado: typecheck 0, check:esc OK, build OK (21.20 s), vitest 998/998 (131 archivos), ambos E2E 1/1 con 1 worker, audit:orphans 13. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D/R pendientes; unico frente E2E restante: export MD/TXT (items 1-2).
- **2026-11-27 01:00 (QA/beta):** nuevo E2E `tests-gui/morphology-extraction.spec.ts` (1 test): crear léxico → 3 pares raíz→forma → Gramática/Morfología → «Extraer del léxico» → evidencia por regla (2 afijos: `-n` con 2 pares y `-ka` con 1) en la UI real → reintento idempotente → 0 `pageerror`. Sin cambios de aplicación. Commit `4aa7c3a` (sin push). Verificado: typecheck 0, check:esc OK, build OK (38.74 s), vitest 997/997 (131 archivos), E2E 1/1 con 1 worker (31.7 s), audit:orphans 13. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del usuario) y FASE R siguen pendientes; frente siguiente: E2E de arranque por léxico (ítem 8) o export MD/TXT (ítem 1).
- **2026-11-27 00:00 (QA/beta):** se cerro el spec E2E `tests-gui/phonology-extraction.spec.ts` (1 test, trabajo WIP de sesion previa) que cubre el checklist de demo FASE D item 6: extraccion fonologica del lexico por la UI real, resumen «Extraido de 3 formas», reintento idempotente y 0 `pageerror`. Sin cambios de codigo: la feature ya existia. Verificado: typecheck 0, vitest 997/997 (131 archivos), E2E 1/1 con 1 worker (31.1 s), check:esc OK, audit:orphans 13. Commit `7bada28`, sin push. Sin cambio de modelo: `tencent/hy4-flash:free` responde. FASE D (demo del usuario) y FASE R siguen pendientes; proximo frente: E2E de extraccion morfologica (item 7) o arranque por lexico (item 8).
- **2026-11-26 23:00 (QA/beta):** nuevo E2E `tests-gui/neography-glyph-editor.spec.ts` (2 tests): creación de un glifo desde la cuadrícula, persistencia en la vista «Glifos» y render de «Ligaduras»/«Preview» sin `pageerror`; suite GUI completa 14/14 con 1 worker (incluye el spec WIP de un cron hermano). Commit `2de784f` (sin push). Hallazgo: los botones del header de neografía llevan el icono material en su nombre accesible (`grid_view Glifos`, `join Ligaduras`, `visibility Preview`). Verificado: typecheck 0, lint OK, build OK (17.79 s), vitest 997/997 (131 archivos), audit:orphans 13. FASE D (demo) y R pendientes.
- **2026-11-26 22:00 (QA/beta):** nuevo E2E `tests-gui/csv-import-mapping.spec.ts` (2 tests): mapeo manual de columnas genéricas y heurística de alias en la importación CSV; suite GUI completa 11/11 con 1 worker. Commit `ce1f6f2` (sin push). Verificado: typecheck 0, lint OK, build OK (24.14 s), vitest 997/997 (131 archivos), audit:orphans 13. FASE D (demo) y R pendientes.

- **2026-11-26 21:00 (QA/beta):** nuevo E2E `tests-gui/backup-import.spec.ts` (1 test): la reimportación de un backup JSON por el input real crea el léxico, preserva la entrada y no lanza `pageerror`; suite GUI completa 9/9 con 1 worker. Cron paralelo cerró `751b92a` (hint accionable en timeout de `discoverModels`). Commit `9b0d85e` (sin push). Verificado: typecheck 0, lint OK, build OK (13.70 s), vitest 997/997 (131 archivos), audit:orphans 13. FASE D (demo) y R pendientes.
- **2026-11-26 20:00 (QA/beta):** 3 tests de integración nuevos en `AiSettingsModal.test.tsx` para FASE D sin credenciales: descubrimiento de modelos (éxito y error 401) y «Probar sin guardar» con 429 inducido (hint, `extraBody`, reasoning Nous, providers intactos). Commit `b0c0f14` (sin push). Verificado: typecheck 0, lint OK, build OK (15.00 s), vitest 994/994 (131 archivos), audit:orphans 13. FASE D (demo) y R pendientes.
- **2026-11-26 19:00 (CLN/P1):** `NeographyImageTracer.tsx` 1 `as any` → 0 y `types/imagetracerjs.d.ts` 2 índices `any` → 0. Declaración ambient corregida a la API real de `imagetracerjs@1.2.6` (`imageToSVG(url, callback, options)`) con opciones y resultado tipados; modelo puro `imageTracerModel.ts` (`extractSvgPaths`) con 4 tests. Commit `80cefc8` (sin push). Verificado: typecheck 0, lint OK, build OK (18.84 s), vitest 991/991 (131 archivos), audit:orphans 13. FASE D (demo) y R pendientes.
- **2026-11-26 18:00 (CLN/P1):** `LexiconAuditPanel.tsx` 1 `as any` → 0; modelo puro `lexiconAuditPanelModel.ts` (catálogo único de 15 categorías, colores exhaustivos, guard de frontera y fallback a la categoría previa) y 4 tests. Commit `dcd4171` (sin push). Verificado: typecheck 0, lint OK, build OK (14.11 s), vitest 987/987 (130 archivos), audit:orphans 13. FASE D (demo) y R pendientes.
- **2026-11-26 17:00 (CLN/P1):** `NeographyText.tsx` 1 `as any` → 0; modelo puro `neographyTextModel.ts` con `resolveTextLayout` (`ttb` → `writing-mode: vertical-rl` en vez de un `direction` inválido) y 8 tests. Commit `18ecd14` (sin push). Verificado: typecheck 0, lint OK, build OK (13.28 s), vitest 983/983 (129 archivos, árbol combinado con `736beca`). FASE D (demo) y R pendientes.
- **2026-11-26 17:00 (CLN/P1):** `ImportMappingModal.tsx` 1 `as any` → 0 con el modelo puro `src/utils/importMappingModel.ts` (`isImportMappingValue`, `parseImportMappingValue` con fallback `extra` y `buildInitialMapping` extraída sin cambiar alias ni comportamiento) y 6 tests. Commit `736beca` (sin push). Verificado: typecheck 0, lint OK, build OK (17.90 s), vitest 983/983 (129 archivos, árbol combinado con el WIP ajeno de `NeographyText`), 0 anotaciones `any` en los archivos tocados. FASE D (demo) y R pendientes.
- **2026-11-26 16:00 (CLN/P1):** `GraphCanvas.tsx` 2 `any` → 0 con guard de frontera `isDeletableEdgeData` en `graphCanvasModel.ts` y 4 tests. Commit `b1e0908` (sin push). Verificado: typecheck 0, lint OK, build OK (18.07 s), vitest 969/969 (127 archivos, árbol combinado con `360ab8e`), tests de grafo 19/19. FASE D y R pendientes.
- **2026-11-26 15:10 (CLN/P1):** `GrammarImporterModal.tsx` 3 `any` → 0; modelo puro `grammarImporterModel.ts` con conversión declarativa → flexible tipada y 6 tests. Commit `9a2a41a` (sin push). Verificado: typecheck 0, lint OK, build OK (13.54 s), vitest 963/963 (125 archivos), test:gui 8/8 con 1 worker, audit:orphans 13. FASE D (demo) y R siguen pendientes.
- **2026-11-26 15:05 (CLN/P1):** `ToolsDashboard.tsx` 1 `any` → 0 (`ToolCardProps` con `ReactNode` y tipos canónicos) + test de contrato (3). Commit `707a16a` (sin push). Verificado: test puntual 3/3, typecheck 0, lint OK, build OK (13.28 s); suite 962/963 con 1 fallo ajeno (`grammarImporterModel`, WIP de un cron paralelo en `master`, no stageado ni commiteado por esta corrida). FASE D (demo) y R siguen pendientes.
- **2026-11-26 14:10 (CLN/P1):** `GrammarTabModals.tsx` 2 `any` → 0 en props puente (`FlexibleGrammar` / `GrammarManifest`) con test de cableado (3). Commit `168a96b` (sin push). Verificado: typecheck 0, lint OK, build OK (8.47 s), vitest 954/954 (123 archivos), test:gui 8/8 con 1 worker, audit:orphans 13. FASE D (demo) y R siguen pendientes.
- **2026-11-26 14:00 (CLN/P1):** `src/components/neography/NeographyEditor.tsx` 3 `any` → 0 — modelo puro `neographyEditorModel.ts` (path keys exhaustivos, snapshots inmutables de historia) y 7 tests. Commit local pendiente de push. Verificado: typecheck 0, lint OK, build OK (9.16 s), vitest 951/951 (122 archivos), audit:orphans 13. 24 commits locales sin publicar; FASE D (demo) y R siguen pendientes. `SyntaxFlowline.tsx` era un falso positivo documentado: sus 4 `any` son una variable local, no anotaciones.
- **2026-11-26 13:00 (CLN/P1):** `RuleEditor.tsx` 3 `any` → 0 — modelo puro `src/utils/ruleEditorModel.ts` (guard `isSlotKind`, lectura/escritura por variante de `SlotRealization`, cambio de kind conservando el texto, `updateRealizationInParadigms` inmutable) y 5 tests. Commit `137648f` (sin push). Verificado: typecheck 0, lint OK, build OK (12.24 s), vitest 944/944 (121 archivos), test:gui 8/8 con 1 worker, audit:orphans 13. 23 commits locales sin publicar; FASE D (demo) y R siguen pendientes.
- **2026-11-26 12:00 (CLN/P1):** `GenerativeProfileEditor.tsx` 0 `any` — `catch` con `unknown` y `<select>` validado por `parseAffixType` en `src/utils/affixTypeModel.ts` (4 tests). Commit `5f2028f` (sin push). Verificado: typecheck 0, lint OK, build OK, vitest 939/939 (120 archivos), audit:orphans 13. 20 commits locales sin publicar; FASE D (demo) y R siguen pendientes.
- **2026-11-26 11:05 (CLN/P1):** `src/types.ts` 0 `any` — `LexiconExtraData = Record<string, unknown>` en `extraData` de `LexiconEntry`/`LexiconFormSubmitData` y del bridge, `searchLexiconDirect: Promise<LexiconEntry[]>`; guard `getExtraStringArray` en `ftsSearch`/`interlinearGlossService` + 4 tests. Commit `6a07c64` (sin push). Verificado: typecheck 0, lint OK, build OK, vitest 935/935 (119 archivos) sobre el árbol combinado con `fb60929`. 17 commits locales sin publicar; FASE D (demo) y R siguen pendientes.
- Repo limpio; build/typecheck/lint verdes; vitest 927/927 (117 archivos) y `npm run test:gui`
  (6 specs / 8 tests): 8/8 en 2.4 min con 1 worker (en paralelo sigue
  sensible a la contencion del chunk lazy del importador)
- Gauntlet v3.13: FASE U, E, M, G y T cerradas; push `86f3e42..d6e653d` verificado, CI `45808270226` success (attempt 1, head `d6e653d`). FASE D (demo del usuario) y R final pendientes.
- Últimos bloques: `137648f` (CLN/P1 13:00: `RuleEditor` 3 `any` → 0 con modelo puro `ruleEditorModel.ts`, 5 tests; vitest 944/944, GUI 8/8), `6829d4e` (CLN/P1 10:00: `ModalManager` 4 `any` → 0 en props puente con `LexiconCompletionStats`, `ReturnType<typeof generateLanguageSample>` y `ComponentProps<>` de los modales de importación; test de cableado 3; vitest 927/927), `4677224` (CLN/P1 10:00: `GrammarStrategiesPanel` 1 `as any` → 0 con `AffixPosition`/`parseAffixPosition` y 2 tests; typecheck 0, lint OK, build OK, vitest 924/924), `78b16d2` (CLN/P1: `AiMapperModal` 3 `any` → 0 y payload de IA validado), `436dc9b` (CLN/P1: `InflectionModal` 6 `any` → 0), `fb83923` (CLN/P1: `GrammarPragmaticPanel` 9 `any` → 0), `eeda187` (CLN/P1: bridge de Tauri sin `any`), `d6e653d` (Dropdown cierra al elegir opción, teclado y 0 `any`), `11ae2c9` (FASE T: probar sin guardar + hints), `3429a8d` y `6b54cb3` (CLN/P1).
- CI fijada a Node 24.15.0 (`d1a8e8e`): verificado en local contra el fallo previo de Node 20 (`undici@8.12.3` en 3 suites jsdom); typecheck/lint/build y vitest 865/865 en verde.
- Gauntlet v3.14: fases EX/CMP/NAV/FX/MY/FLU cerradas y publicadas; pendientes D (demo del
  usuario) y R (reporte final). Push al día: 7 commits locales sin publicar (sin push automático; última CI verificada `45816750895` success en `0d6f443`).
- `tauri:build` funcionando (Vite + Tauri 2.11.1 alineados)
- Git inicializado y con commits; último commit de código `a3c3efc` (pathUtils 9 `any` → 0 + 6 tests); antes `e0ac5ec` (runtimeValidation 1 `any` → 0), `7446e54` (EntryEditorForm 0 `any` + test de contrato); antes `a3230ad` (export MD agrupado por categoría, v3.14 D2, ya en `origin/master`), `ab925ad` (errores de IA acotados en Ollama: cuerpo truncado a 2000 caracteres y timeout en `testConnection`, criterio X1 de v3.9 extendido al adaptador Ollama); antes `9719ff8` de `audioService` y `aiProviderRegistry` (0 `any` reales en `services/`), `82da775` de `prompts`, `eecee83` de `geminiService`, `8fb648f` de `ftsSearch`, `5ec1da7` de `jsonWorker`, `0b380e9` de `sessionCache`, `f2021da` de `normalize` y `b2ecfca` de `sqlStorage` + transacciones SQLite
  explícitas, P1 God Component); todas publicadas en `origin/master`, sin commits locales sin
  push. CI verde en el tip: run `45816750895` attempt 1 `success` (head `0d6f443`).
- P1-2f fue revertido: `useProjectShell` se descartó porque generaba dependencias circulares con
  `App.tsx`; se mantienen los hooks ya estables (`useAppHandlers`, `useAiHandlers`,
  `useProjectOperations`, `useWorkQueue`, `useWidgetBridge`)
- Avance P1 actual: se extrajeron `ToastContainer`, `OfflineBanner`, `AmbientLights`,
  `ProjectBootstrapBanner`, `AppToolbar`, `AppBatchToolbar` y `TabButton` de `App.tsx`,
  además de `SignificadoTagsInput`, `EntryDuplicateWarning`, `EntryEditorAiActions`,
  `EntryEditorCompleteModeNav`, `EntryEditorHeader`, `EntryEditorAiBanner`, `EntryEditorIpaToggle`
  y `EntryEditorForm` de `EntryEditor`, `ParadigmCell` de `CollectionsManager`, helpers de preview a
  `src/utils/grammarPreview.ts`, `GrammarOverview`, `GrammarPhonologyPanel`, `GrammarTypologyPanel`,
  `GrammarNotesPanel`, `GrammarStrategiesPanel`, `GrammarMorphologyPanel`, `GrammarRolesPanel`,
  `GrammarSyntaxPanel`, `GrammarModuleSidebar`, `GrammarTabHeader` y `GrammarTabModals` de `GrammarTab`,
  y `WorkbenchTab` y `ToolsTab` de `App.tsx` con tipos de handlers alineados,
  `AiMapperModal` de `SyntaxCanvas.tsx`, soporte Unicode corregido en importación,
  error de Suspense en modales lazy resuelto, exportación de gramática movida a `useAppHandlers`,
  y pantalla inicial rediseñada como `LanguageHomeCanvas` tipo canvas Stitch con nodo central
  de lenguaje y módulos satélite navegables.
  También se extrajeron `AppWelcomeSection`, `AppToastLayer`, `AppOfflineBannerLayer`,
  `AppSettingsModalLayer`, `AppProjectBootstrapLayer`, `CollectionsSidebar`, `CollectionsPanel`,
  `CollectionsDraftsReview`, `SyntaxNodeRenderer` y `SyntaxBreakdownPanel` de `SyntaxCanvas.tsx`
  reduciendo el tamaño de los componentes gigantes.
- `LanguageHomeCanvas` ahora muestra métricas reales por módulo y el logo LOXAR quedó con la X completa sobre la O para presentación en CV/GitHub.
- Persistencia: SQLite con transacciones, backup `.bak`, `schemaVersion`, FTS5 real desde UI y Web Worker
- Traducción real: `InterlinearGlossViewer` integrado en UI
- Traducción offline: motor local en `TranslationPlayground` con matching + realización morfológica
- Gramática avanzada: motor M1-M8 implementado, tests pasando, `GrammarImporterModal` y `SyntaxCanvas` cableados a `inductFromText`
- Sound change avanzado: reglas condicionales por entorno, lote al léxico, historial undo/redo y presets
- Robustez: `ErrorBoundary` en `App.tsx` para recuperación de crashes
- Estado de sesión unificado: `sessionCache` cableado a `App.tsx` con persistencia de tab/exportPath/tourCompleted
- Herramientas UI: `InterlinearGlossViewer`, `SoundChangeWorkbench`, `NeographyText` integrados en `App.tsx`
- CI/CD: GitHub Actions workflow para Windows
- Experiencia de marca: jingle renovado, icono LOX, temas Midnight/Cyber/Amber/Forest, microinteracciones UI, SettingsModal flotante y navegación Harness/Canvas con VerticalSidebar + ModulePanel
- Gauntlet v3.12 Fase J cerrada (commit `ee2a505`): J1 botón "Configurar IA" en el importador, J2
  cancelar real del análisis, J3 `ImportJobBanner` en pantalla principal, J4 tests (banner RTL +
  store). Corregido el doble montaje de `AiSettingsModal`. Validaciones: typecheck 0, lint OK,
  build OK, vitest 369/369. Pendiente: push + CI y demo runtime por el usuario.
- Deuda P1 (2026-11-13): auditoría de huérfanos sobre `src/` (24 archivos sin importador) y borrado de
  6 (`NeographyModal`, `GrammarManagerModal` y 4 stubs de 0 bytes). Quedan 17 huérfanos no borrados
  por requerir decisión de producto. `jsonWorker.ts` está implementado pero nunca importado: el
  punto D2 está falsamente marcado como hecho y `sqlStorage.ts:149` serializa síncrono.
- Bootstrap de proyecto (B0, 2026-11-18): `AppProjectBootstrapLayer` ya no está muerto. `App.tsx`
  hidrata `projectPath`/`sessionCacheData`/`hasLocalData` al montar y eleva `isAppLoaded` tras ese
  load; el descarte del modal persiste en `sessionCache`. `showHomePanel` sigue declarado sin uso.
- Canvas de sintaxis (B1, 2026-11-18): el subtab `canvas` del módulo de sintaxis ahora monta
  `SyntaxCanvas` (antes declarado y sin render, con el componente huérfano). Persiste en el
  manifiesto vía `onUpdateManifest`. Huérfanos: 20.
- Métricas vivas (2026-11-18): corregido el bug de `NaN` en el dashboard. `getGrammarMetrics`
  (`src/utils/grammarMetrics.ts`) deriva rules/categories/strategies/roles/sonidos/árboles del
  manifiesto canónico; `App.tsx` y el resumen pragmático lo consumen. Tests 378/378.
- Dashboard extraído (2026-11-18): el tab `dashboard` salió de `App.tsx` a
  `src/components/DashboardTab.tsx`, con el enrutado módulo → tab centralizado y la lista de
  sub-módulos de gramática sin duplicar. `App.tsx`: 973 → 947 líneas.
- Modelo de SyntaxFlowline extraído (2026-11-18): la lógica de dominio de `SyntaxFlowline.tsx`
  (tipos, constantes, `buildBlocksFromManifest`, `extractMorphologicalProperties`,
  `getMorphoOptions`, persistencia en `localStorage`, `shuffle`, `handleDropOutside`) pasó a
  `src/utils/syntaxFlowlineModel.ts`; el `.tsx` quedó como orquestador de estado UI y render
  (992 → 630 líneas) y re-exporta los helpers que los tests importan desde el componente.
- Modelo de CollectionsManager extraído (2026-11-18): la lógica de dominio de
  `CollectionsManager.tsx` (tipos, storage de colecciones, operaciones de colección, normalización
  de búsqueda y export/import Excel) pasó a `src/utils/collectionsManagerModel.ts`; el `.tsx` quedó
  como orquestador de estado UI y render (623 → 354 líneas). `CollectionsPanel.tsx` y
  `CollectionsSidebar.tsx` importan `Collection`/`CollectionColumn` del modelo (antes duplicados).
  Tests nuevos: `collectionsManagerModel.test.ts` (16). Validaciones: typecheck 0, lint OK, build OK,
  vitest 394/394 (47 archivos), audit:orphans 20.
- Modelo de GrammarTab extraído (2026-11-19): la lógica de dominio de `GrammarTab.tsx` (tipos
  `GrammarModule`/`SyntaxSubTab`, detección de primer arranque, progreso del manifiesto, factories de
  rol/estrategia/afijo, derivación de afijos del léxico, realización de la cláusula de preview,
  fusión de gramática flexible, config de preview y sello de guardado) pasó a
  `src/utils/grammarTabModel.ts`; el `.tsx` quedó como orquestador de estado UI + render
  (484 → 350 líneas) y se eliminó la duplicación del array de participantes entre el preview y el
  `useEffect` que siembra el AST editable. Tests nuevos: `grammarTabModel.test.ts` (18).
  Validaciones: typecheck 0, lint OK, build OK, vitest 412/412 (48 archivos), audit:orphans 20.
- Modelo de SyntaxCanvas extraído (2026-11-19): la lógica de dominio de `SyntaxCanvas.tsx`
  (árbol de nodos, conexiones, cámara/zoom, mapeo de coordenadas y bezier de flechas) pasó a
  `src/utils/syntaxCanvasModel.ts`; el `.tsx` quedó como orquestador de estado UI + render
  (484 → 459 líneas) y re-exporta los símbolos públicos. Tests nuevos:
  `syntaxCanvasModel.test.ts` (18). Validaciones: typecheck 0, lint OK, build OK,
  vitest 430/430 (49 archivos), audit:orphans 20.
- Corrección de preview (2026-11-19): `getDefaultPreviewEntries` (`src/utils/grammarPreview.ts`)
  excluía del objeto `byId(preview?.objectEntryId)` — siempre `undefined` cuando el preview no fija
  entradas — en vez del sujeto ya resuelto, así que el objeto de la cláusula de preview repetía al
  sujeto. Ahora `subject` y `verb` se resuelven una sola vez, el objeto excluye ambos y cae a la
  primera entrada libre. Tests nuevos: `grammarPreview.test.ts` (15). Validaciones: typecheck 0,
  lint OK, build OK, vitest 445/445 (50 archivos), audit:orphans 20.
- Schema de preview (2026-11-19): `GrammarManifestSchema` (`src/services/normalize.ts:92`) ahora
  declara `subjectEntryId`/`verbEntryId`/`objectEntryId` (`z.string().optional()`); antes Zod los
  descartaba en cada recarga y el preview caía en resolución automática. Tests nuevos:
  `normalizePreview.test.ts` (4). Validaciones: typecheck 0, lint OK, build OK, vitest 449/449
  (51 archivos), audit:orphans 20.
- Modelo de EntryEditor extraído (2026-11-19): la lógica de dominio de `EntryEditor.tsx`
  (completion de entrada, descripción de modos, detección de duplicados por significado/raíz/léxema,
  resolución de categoría nueva, mapeo tolerante de la respuesta de IA, datos base de la entrada con
  inferencia de raíz, toggle de modos, estado inicial del formulario y habilitación de botones) pasó a
  `src/utils/entryEditorModel.ts`; el `.tsx` quedó como orquestador de estado UI + render
  (494 → 396 líneas). Se eliminaron los props muertos `findDuplicateSignificados`/`onDuplicateFound`
  (de `EntryEditor`, `WorkbenchTab` y `App.tsx`) y el estado muerto `duplicateEntries`. Tests nuevos:
  `entryEditorModel.test.ts` (25). Validaciones: typecheck 0, lint OK, build OK, vitest 474/474
  (52 archivos), audit:orphans 20.
- Modelo de LexiconTable extraído (2026-11-19): la lógica de dominio de `LexiconTable.tsx`
  (normalización de texto, detección de entradas incompletas, color determinista por categoría,
  categorías únicas, filtrado por categoría/vista/búsqueda con intersección FTS, paginación,
  formato de afijos y aplicación de cambios del formulario en línea) pasó a
  `src/utils/lexiconTableModel.ts`; el `.tsx` quedó como orquestador de estado UI + render
  (693 → 603 líneas) y re-exporta los símbolos del modelo. Se eliminó el cast
  `as keyof Omit<LexiconEntry, ...>` a favor de ramas tipadas en `applyEditFormChange`.
  Tests nuevos: `lexiconTableModel.test.ts` (20). Validaciones: typecheck 0, lint OK, build OK,
  vitest 494/494 (53 archivos), audit:orphans 20. Cierra el P1 de God Components: no queda ningún
  componente grande pendiente de extracción.
- Limpieza de huérfanos (2026-11-19): borrados 7 archivos triviales sin importador y sin uso
  (`icons/HelpIcon`, `icons/LineIcon`, `icons/Header`, `ProgressModal`, `data/commonWords`,
  `data/swadeshList`, `utils/drawingUtils`); verificados con `audit:orphans` + grep de imports
  relativos y dinámicos. `audit:orphans` bajó de 20 a 13. Quedan 13: 10 features/componentes
  completos nunca montados (decisión de producto), `strategyBridge`/`typologyProfile` (con tests
  propios), `jsonWorker` (implementado, no cableable por CSP de Tauri) y `TabButton` (muerto tras la
  extracción a `App.tsx`). Validaciones: typecheck 0, lint OK, build OK, vitest 494/494.
- Validación runtime web (2026-11-19): smoke con `npm run dev` + navegador real. Hallazgo: el jingle
  lanzaba `RangeError` (tiempo negativo) con el `AudioContext` suspendido; corregido en `1f418e3`
  con test de regresión. Smoke re-ejecutado en verde (0 errores de consola).
- Notificaciones del importador (2026-11-20): `GrammarTabModals` dejaba un `showNotification` no-op
  y el importador tragaba todos sus toasts; ahora recibe la del `App` (`d10e3e6`). Nuevo E2E
  `tests-gui/grammar-import.spec.ts` (parser offline → SOV → guardar) y helper compartido
  `createLexiconFromSelector` (`8c4fc07`). `npm run test:gui` 6/6.
- Sound change persistente (2026-11-20): el botón "Aplicar al léxico" corría el lote sobre un
  snapshot interno y lo descartaba (`onApplyBatch` opcional, nunca cableado). Ahora
  `handleApplySoundChangeBatch` (`useAppHandlers.ts`) persiste las entradas vía
  `updateActiveLexicon` y el workbench exige la prop. Nuevo E2E
  `tests-gui/sound-change.spec.ts`. `npm run test:gui` 7/7.
- Higiene y puerta de calidad (2026-11-20): eliminado el estado muerto `showHomePanel` de `App.tsx`
  y el import sin uso `type Page` de `tests-gui/flow.spec.ts` (`be22301`); el CI ahora corre
  `npm run lint` además de typecheck/vitest/build (`a03e57a`).
- Smoke runtime web (2026-11-20): `npm run dev` + navegador real, 0 `error`/`unhandledrejection`;
  la bienvenida renderiza completa tras la recarga.
- God Component (2026-11-20): `App.tsx` 925 → 906 líneas al extraer `buildDashboardStats`
  (`src/utils/dashboardStats.ts`) con el tipo `DashboardStats` compartido con `LanguageHomeCanvas`;
  tests propios (4). `audit:orphans` se mantiene en 13.
- Switch de tabs (2026-11-21): `App.tsx` 865 → 790 líneas al extraer el bloque JSX de tabs
  (`src/components/AppTabContent.tsx`, 489 líneas) con `AppTabContentProps` tipado y los ocho
  hijos en el mismo orden de render; `table`/`workbench` siguen siempre montados (FASE NAV) y
  `ToolsTab.lexicon` cae a un lexico vacio sin `lexiconData`. Tests propios (8, hijos mockeados).
  `audit:orphans` 13 (baseline).
- Bienvenida + wizard (2026-11-21): `App.tsx` 762 → 756 líneas al extraer el bloque de bienvenida y
  el `FirstRunWizard` (`src/components/AppWelcomeLayer.tsx`) con `AppWelcomeLayerProps` tipado; la
  decision de "Siguiente" salio a `src/utils/welcomeLayerModel.ts` (`shouldCompleteWizardStep`) y
  `AppWelcomeSection` dejo de aceptar `any[]` (`TourStep[]` exportado desde `src/data/tourSteps.ts`).
  Tests propios (5 + 2). `audit:orphans` 13 (baseline).

---

## Cola de ejecución (modo auto)
Cada elemento tiene criterio de aceptación binario: hecho o no hecho.

### Bloque A: Cimientos (COMPLETADO)
- [x] A1. Inicializar git + commit inicial + tag `v0.1.0`
- [x] A2. Implementar `schemaVersion` en `LexiconData`
- [x] A3. Crear `src/services/schemaMigrations.ts` con pipeline de migraciones
- [x] A4. Implementar backup `.bak` automático pre-escritura en `sqlStorage.ts`
- [x] A5. Cerrar runtime `tauri:dev` confirmado por el usuario

### Bloque B: Traducción real (COMPLETADO)
- [x] B1. `src/services/interlinearGlossService.ts` (segmentación morfémica + glosas Leipzig)
- [x] B2. `src/components/InterlinearGlossViewer.tsx`
- [x] B3. Mejorar `TranslationPlayground.tsx` con pipeline grounded + confianza

### Bloque C: Gramática avanzada (COMPLETADO)
- [x] C1. `src/services/soundChanger.ts`
- [x] C2. `src/components/SoundChangeWorkbench.tsx`
- [x] C3. `src/components/NeographyText.tsx` (render dinámico de glifos)

### Bloque D: Performance y escala (COMPLETADO; D2 pendiente)
- [x] D1. FTS5 en SQLite para búsqueda full-text
- [ ] D2. Web Worker para `JSON.stringify` de léxicos grandes — NO cableado: `jsonWorker.ts`
  está implementado pero `new Worker(blobURL)` queda fuera del CSP de Tauri (`script-src 'self'`);
  `sqlStorage.ts` serializa síncrono. Requiere decidir alternativa (worker en archivo estático o
  relajar el CSP) antes de marcarlo como hecho.
- [x] D3. Transacciones SQLite + escritura atómica en Rust

### Bloque E: Release (COMPLETADO)
- [x] E1. `tauri build` + installer
- [x] E2. Documentación de usuario final
- [x] E3. CI/CD básico

### Bloque F: Validación runtime + pulido (COMPLETADO)
- [x] F1. Validar en runtime `npm run tauri:dev` que FTS5 search, InterlinearGlossViewer y SoundChangeWorkbench funcionan sin crashes
- [x] F2. Añadir feedback visual de búsqueda FTS5 (loading/empty/result count) en `LexiconTable`
- [x] F3. Añadir ejemplo precargado en `InterlinearGlossViewer` para demostración inmediata
- [x] F4. Añadir ejemplo precargado en `SoundChangeWorkbench` para demostración inmediata
- [x] F5. Verificar que `GrammarImporterModal` muestra `ImportValidationReport` correctamente tras importar gramática de ejemplo

### Bloque G: Estabilidad y QA (COMPLETADO)
- [x] G1. Ejecutar suite completa de tests y reportar cobertura actual
  - Resultado: suite actual confiable = `src/services/grammar/__tests__` (16 files, 83 passed).
  - Hallazgo: `src/data/__tests__/taxonomy.test.ts`, `src/components/__tests__/IPAKeyboard.test.ts`, `src/hooks/__tests__/useUndoRedo.test.ts`, `src/services/__tests__/sessionCache.test.ts`, `src/services/__tests__/typologyProfile.test.ts`, `src/validation/__tests__/runtimeValidation.test.ts`, `src/services/phonology/__tests__/linter.test.ts` no son compatibles con Vitest en su forma actual (`No test suite found`, alias `/@/` y formato runner legacy). No bloquear avance; repararlos es una tarea separada.
- [x] G2. Correr `npm run lint` + `npm run typecheck` + `npm run build` y corregir regresiones
  - `npm run lint`: OK
  - `npm run typecheck`: 0 errores
  - `npm run build`: OK
- [x] G3. Probar flujo completo end-to-end: crear lexicón → agregar palabras → buscar por FTS5 → glosar interlineal → aplicar sound change → guardar
  - Estado: módulos implementados e integrados en UI; falta validación visual por el usuario en `npm run tauri dev`.

### Bloque H: Usabilidad y pulido final (COMPLETADO)
- [x] H1. Añadir botón "Volver al ejemplo" en `InterlinearGlossViewer` y `SoundChangeWorkbench`
- [x] H2. Añadir tooltips informativos en tool cards de `ToolsDashboard`
- [x] H3. Mejorar empty states en `InterlinearGlossViewer` y `SoundChangeWorkbench`
- [x] H4. Añadir favicon y título dinámico de ventana según lexicón activo

### Bloque I: Performance y optimización (COMPLETADO)
- [x] I2. Lazy loading de modales y componentes pesados (`GrammarImporterModal`, `ToolsDashboard`)
- [x] I3. Optimizar `LexiconTable` para léxicos grandes (virtualización si aplica)

### Bloque J: Tests legacy y calidad (COMPLETADO)
- [x] J1. Reparar suite legacy de tests para Vitest (taxonomy, sessionCache, IPAKeyboard, useUndoRedo, linter, runtimeValidation, typologyProfile)
- [x] J2. Añadir `build.rollupOptions.output.manualChunks` para reducir tamaño del bundle principal
- [x] J3. Mejorar tooltips y accesibilidad en componentes de tabla y modales

### Bloque K: Pulido final y cierre de ciclo (COMPLETADO)
- [x] K1. Revisar consistencia de tooltips en modales y formularios
- [x] K2. Añadir accesibilidad básica en vistas de herramientas (glosado/sound change)
- [x] K3. Preparar release candidate final y resumen de estado

---

## Reglas de ejecución
1. No pedir aprobación para bloques A-D sin riesgo de pérdida de datos
2. Cada tarea terminada = commit + criterio de aceptación verificado
3. Si un bloque requiere decisión de producto, pausar y reportar; si no, seguir
4. No hacer investigación sin implementación paralela
5. El usuario NO debe tener que preguntar "cómo vas"; el estado se reporta solo por cambios concretos

---

## Próxima tarea activa
**[x] QA — beta funcional verificado en supervision cron (beta, 2026-12-11).** Pipeline verde sobre `098353f`: typecheck 0, check:esc OK, build OK, vitest 1161/1161 (164 archivos), audit:orphans 13. Sin defectos beta accionables nuevos. Merge local de PR #2 (importador conlang txt/md v2) en `ce6d4d5`, verificado con typecheck 0, build OK y vitest 1167/1167 (165 archivos). **Siguiente frente (bloqueo de autorizacion):** push + CI verde con numero de run sobre los commits locales (incluye `ce6d4d5`) y FASE D (demo del dueno); ambos requieren al dueno.

**[x] Runtime Validation Final & UI Polish (beta, 2026-12-06, commit `f80053e`).** Verificado todo el pipeline: typecheck 0, check:esc OK, build OK, vitest 1161/1161 (164 archivos), audit:orphans 13. FASE D (demo del usuario) y FASE R (cierre formal) quedan a la espera de la demo del dueño y de autorizar push + CI sobre `master`.
Complete FASE D demo user + FASE R demo owner; ensure all local commits pass CI green with run number.
Push + CI verde requieren autorización del dueño (`tencent/hy4-flash:free` no cuota).
**[x] QA — restauración de proyectos sin pérdida de léxicos ni éxito falso (beta, 2026-11-30, commit `a98bb4e`).** `upsertLexiconData` acumula la lista desde localStorage, deduplica y persiste antes de mutar el estado; un fallo se propaga para que la apertura no anuncie éxito con un proyecto a medias. 3 tests nuevos, control negativo 3/3. Verificado: typecheck 0, check:esc OK, build OK, vitest 1157/1157. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — guardado de IA sin exito falso (beta, 2026-11-30, commit `7221e97`).** `saveGenericAISettings`/`saveAIConfig` devuelven `{ ok, reason }` y `AiSettingsModal` solo cierra con `ok: true`; el motivo aparece en `role="alert"`. 4 tests nuevos, control negativo 4/44. Verificado: typecheck 0, check:esc OK, lint OK, build OK, vitest 1154/1154. **Siguiente frente:** FASE D (demo del dueno) y push + CI con numero de run; ambos requieren autorizacion.
**[x] QA — bootstrap sin éxito falso en el cache de sesión (beta, 2026-11-29, commit `a7c5ed9`).** `persistBootstrapSession` espera `saveSessionCache` en abrir un proyecto encontrado e importar datos locales; la ruta, el dirt y el toast de éxito solo se fijan tras la escritura confirmada. 2 tests nuevos con control negativo 2/8. Verificado: typecheck 0, check:esc OK, build OK, vitest 1124/1124. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — operaciones de proyecto sin éxito falso en el cache de sesión (beta, 2026-11-29, commit `88f7492`).** `persistProjectSession` espera `saveSessionCache` en crear/abrir/guardar/guardar como; la ruta y el toast de éxito solo se fijan tras la escritura confirmada. 6 tests con control negativo 4/6. Verificado: typecheck 0, check:esc OK, build OK, vitest 1122/1122. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — editor de excepciones sin estado compartido (beta, 2026-11-27, commit `61c878d`).** El irregular ya no despacha un `entryId` sobrescrito por la descripción documentada; el selector se limpia y no duplica. 4 tests con control negativo. Verificado: typecheck 0, check:esc OK, build OK, vitest 1097/1097. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — renombrado de léxico persistido y sin éxito falso (beta, 2026-11-27, commit `ff52a64`).** Plan inmutable en `lexiconRenameModel.ts`, localStorage y espejo SQLite coherentes, `boolean` de resultado y feedback honesto en el handler; 10 tests nuevos. Verificado: typecheck 0, check:esc OK, build OK, vitest 1080/1080. **Siguiente frente:** cerrar el WIP del cron hermano y mantener la suite verde; FASE D (demo del dueño) y push + CI con número de run requieren autorización.
**[x] QA — feedback ante fallo de IA en operaciones masivas (beta, 2026-11-27, commit `923412e`).** `handleAiCompleteFunctions` y `handleAiFillMissing` notifican el motivo del fallo en vez de terminar en silencio; 3 tests con control negativo. Verificado: typecheck 0, check:esc OK, build OK, vitest 1047/1047 sobre el árbol combinado. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — selección de carpeta de exportación con feedback ante fallo (beta, 2026-11-27).** `handleSetExportPath` captura el rejection del diálogo nativo, notifica el error y no fija/persiste la ruta; la cancelación sigue silenciosa. 3 tests en `useProjectOperations.exportPath.test.tsx`. Verificado: typecheck 0, check:esc OK, build OK, vitest 1044/1044. **Siguiente frente:** mantener la suite verde y cerrar defectos visibles en la demo; FASE D (demo del dueño) y push + CI requieren autorización.

**[x] QA — feedback visible ante fallo de IA en el editor (beta, 2026-11-27, commit `1f4c777`).** `handleAiGenerate` y `handleAiComplete` muestran banner y toast de error cuando el proveedor devuelve `null`; 3 tests con control negativo. Verificado: typecheck 0, check:esc OK, build OK, vitest 1041/1041. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.

**[x] QA — apertura de proyecto sin ruta anticipada ni éxito falso (beta, 2026-11-27, commit `13ec7c7`).** `isLoxarProject` valida la forma mínima del `.loxar`; `restoreProjectFromPath` propaga errores y los tres callers fijan la ruta y anuncian éxito sólo tras una restauración completa. 10 tests nuevos. Verificado: typecheck 0, check:esc OK, build OK, vitest 1031/1031. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.

**[x] QA — guardar/crear proyecto sin ruta anticipada ni éxito falso (beta, 2026-11-27, commit `6c0d7ca`).** `pickProjectPath`/`tryWriteProject` cubren diálogo y escritura fallidos en Nuevo/Guardar/Guardar como; 8 tests nuevos. Verificado: typecheck 0, check:esc OK, build OK, vitest 1021/1021. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run; ambos requieren autorización.
**[x] QA — guardado de proyecto sin exito falso (beta, 2026-11-27, commit `d0ce6af`).** `handleSaveChanges` espera la escritura del `.loxar` y notifica el error en vez de anunciar Cambios guardados.; 3 tests de contrato nuevos. Verificado: typecheck 0, check:esc OK, build OK, vitest 1013/1013. **Siguiente frente:** FASE D (demo del dueno) y push + CI con numero de run; ambos requieren autorizacion.
**[x] QA — fecha determinista en exportación TXT/MD (beta, 2026-11-27, commit `3da791d`).** `buildTxtContent`/`buildMdContent` aceptan `date` y `buildLexiconExport` propaga la misma fecha al nombre y a la cabecera; antes la cabecera usaba el reloj. Test de regresión con fecha fija. Verificado: typecheck 0, check:esc OK, build OK, vitest 1004/1004, audit:orphans 13; `test:gui` no ejecutado por SOP §9. **Siguiente frente:** FASE D (demo del dueño) y push + CI con número de run, ambos requieren autorización.
**[x] QA — cierre del traductor cableado al dashboard (beta, 2026-11-27, commit `8d41234`).** El boton X visible ya no es un no-op; vuelve al panel con `onOpenDashboard` y un test dispara el click real. Verificado: typecheck 0, check:esc OK, build OK, vitest 999/999. **Siguiente frente:** FASE D (demo del dueno) y FASE R; push + CI requieren autorizacion.

**[x] QA — carpeta de exportacion efectiva al instante y contenido TXT/MD verificado (beta, 2026-11-27, commit `e4aba36`).** Settings propaga la carpeta al estado de la app al Guardar; el bridge capturado confirma cabecera, entradas, `externalID` y agrupacion MD por categoria. Control negativo verificado. Verificado: typecheck 0, check:esc OK, build OK, vitest 998/998, E2E 19/19 con 1 worker. **Siguiente frente:** FASE D (demo del dueno) y FASE R; push + CI requieren autorizacion.

**[x] QA — cobertura E2E completa de la checklist de demo (beta, 2026-11-27, commit `551bd44`).** Spec `tests-gui/export-formats.spec.ts` (1 test) cubre los items 1-2 (MD+TXT en Settings, persistencia tras recarga y dropdown con solo esos formatos). Con esto los 8 items tienen cobertura automatica. Verificado: typecheck 0, check:esc OK, build OK, vitest 998/998, E2E 18/18 con 1 worker. **Siguiente frente:** FASE D (demo del dueno) y FASE R (reporte evidence-based); push + CI requieren autorizacion.

**[x] QA — FASE CMP alcanzable y lexicos de sesion comparables (beta, 2026-11-27, commit `d1f5f62`).** Punto de entrada cableado en la cabecera y fallback de carga a las entradas en estado cuando el almacen no tiene el lexico; specs E2E de comparacion/merge (items 3-4) y arranque por lexico (item 8). Verificado: typecheck 0, check:esc OK, build OK, vitest 998/998, E2E 1/1 + 1/1 con 1 worker. **Siguiente frente:** E2E de export MD/TXT (items 1-2), ultimo tramo sin cobertura de la checklist de demo.
**[x] QA — extracción morfológica E2E (beta, 2026-11-27, commit `4aa7c3a`).** Spec nuevo `tests-gui/morphology-extraction.spec.ts` (1 test): crear léxico → registrar 3 pares raíz→forma → Gramática/Morfología → «Extraer del léxico» → resumen `Extraído de 3 entradas` y `Reintentar no duplica` → 2 afijos editables con evidencia por regla (`pata → patan`, `mila → milan`, `tun → tunka`) → 0 `pageerror`. Verificado: typecheck 0, check:esc OK, build OK, vitest 997/997 (131 archivos), E2E 1/1 con 1 worker (31.7 s). FASE D y R siguen pendientes; arranque por léxico (ítem 8) cubierto en `d1f5f62`; frente actual: export MD/TXT (ítems 1-2).

**[x] QA — extraccion fonologica E2E (beta, 2026-11-27, commit `7bada28`).** Spec nuevo `tests-gui/phonology-extraction.spec.ts` (1 test): crear lexico → registrar 3 formas → Gramatica/Fonologia → «Extraer del lexico» → resumen `Extraido de 3 formas` y `Reintentar no duplica` → inventario editable e idempotente → 0 `pageerror`. Verificado: typecheck 0, vitest 997/997 (131 archivos), E2E 1/1 con 1 worker (31.1 s). FASE D y R siguen pendientes; siguiente frente E2E: extraccion morfologica (item 7) o arranque por lexico (item 8).


**[x] QA — cobertura E2E de importación CSV con mapeo (beta, 2026-11-26, commit `ce1f6f2`).** 2 tests nuevos en `tests-gui/csv-import-mapping.spec.ts`: mapeo manual de `col_b/col_c/col_d` a Significado/Categoría/Raíz con `Léxema` como señal canónica, y pre-asignación por alias (`meaning`/`pos`/`root`). Verificado: typecheck 0, lint OK, build OK, vitest 997/997 (131 archivos), GUI 11/11 con 1 worker.


**[x] QA — integración de proveedores (beta, 2026-11-26, commit `b0c0f14`).** 3 tests nuevos en `AiSettingsModal.test.tsx`: «Obtener modelos» con éxito y con HTTP 401, y «Probar sin guardar» con HTTP 429 inducido; se verifica el hint, el `extraBody`, la política de reasoning de Nous y que los proveedores persistidos no se mutan. Typecheck 0, lint OK, build OK, vitest 994/994 (131 archivos).

**[x] CLN — `NeographyText` sin `any` (P1, 2026-11-26, commit `18ecd14`).** 1 `as any` → 0: `resolveTextLayout` en `src/utils/neographyTextModel.ts` convierte `ltr`/`rtl`/`ttb` en estilos CSS válidos (el valor `ttb` ahora es escritura vertical real). 8 tests. Typecheck 0, lint OK, build OK, vitest 983/983 (129 archivos).

**[x] CLN — `NeographyImageTracer` sin `any` (P1, 2026-11-26, commit `80cefc8`).** 1 `as any` + 2 índices `any` → 0: la declaración ambient de `imagetracerjs@1.2.6` se corrigió a la API real `imageToSVG(url, callback, options)` con opciones tipadas y resultado de tracedata; la extracción de rutas pasó al modelo puro `imageTracerModel.ts` (`extractSvgPaths`) con 4 tests. Typecheck 0, lint OK, build OK, vitest 991/991 (131 archivos), audit:orphans 13.

**[ ] CLN — sin frente `any` accionable en producción.** `normalize.ts` conserva 2 casts justificados en `.default()` (no retirar) y `SyntaxFlowline.tsx` es falso positivo (variable local llamada `any`); el resto son `any` en tests. Frente de producto: FASE D (demo del usuario), FASE R y push de los commits locales (requiere autorización del dueño).

**[x] CLN — `GrammarTabModals` sin `any` (P1, 2026-11-26, commit `168a96b`).** 2 `any` → 0: callbacks de gramática flexible y manifiesto tipados con los tipos canónicos; 3 tests de cableado. Typecheck 0, lint OK, build OK, vitest 954/954 (123 archivos), GUI 8/8.

**[x] CLN — `AiMapperModal` sin `any` (P1, 2026-11-26, commit `78b16d2`).** 3 `any` → 0: dos `catch` con `unknown` + `getErrorMessage` y payload de IA como `unknown`. Nuevo `src/utils/aiMapperModel.ts` valida nodos/conexiones en la frontera, normaliza geometría no finita, catálogos e ids ausentes, y conserva campos opcionales; 4 tests. Typecheck 0, lint OK, build OK, vitest 922/922 (115 archivos), audit:orphans 13.

**[x] CLN — bridge del `widget` sin `any` (P1, 2026-11-26, commit `1ec1ab9`).** 4 `any` → 0 en `src/widget.tsx`: `WidgetLexiconData`/`WidgetInflectionRequest`, unión `WidgetOutgoingChannel`, `on<K>` con `WidgetIncomingPayloadMap` y `listen<K>` tipado; `LexiconData` reutiliza la forma canónica. Typecheck 0, lint OK, build OK, vitest 922/922 (115 archivos).

**[x] CLN — `NeographyView.tsx` sin `any` (P1, 2026-11-26, commit `fb60929`).** 2 `any` → 0: la migración de glifos heredados salió al módulo puro `neographyMigration.ts` (`LegacyGlyph`/`migrateLegacyGlyph`, `svgPath` → `svgPathMain`, defaults `''`/250) y el `catch` usa `unknown` + `getErrorMessage`. 4 tests nuevos. Typecheck 0, lint OK, build OK, vitest 935/935 (119 archivos), audit:orphans 13. Nota: `GrammarStrategiesPanel.tsx` ya se cerró en `4677224`; esta entrada sustituye la deuda obsoleta.

**[x] CLN — `GenerativeProfileEditor.tsx` sin `any` (P1, 2026-11-26, commit `5f2028f`).** 2 `any` → 0: `catch` con `unknown` y mensaje acotado a `Error`, y `parseAffixType` en el módulo puro `src/utils/affixTypeModel.ts` para el `<select>` de afijos (4 tests). Typecheck 0, lint OK, build OK, vitest 939/939 (120 archivos), audit:orphans 13.

**[ ] CLN — `RuleEditor.tsx` (P1, siguiente frente verificado por grep).** 5 `any`: `e.target.value as any` para `kind` en `:37`, tres casts de `s.realization` en `:41`/`:42` y el objeto `r`. Extraer guard/parser puro con tipos derivados del manifiesto antes de tocar el componente. Después quedan `SyntaxFlowline.tsx` (4) y `NeographyEditor.tsx` (3); `normalize.ts` (2 `z.any()`) es frontera Zod aparte. FASE D (demo del usuario) y FASE R siguen pendientes; commits locales sin push (requiere autorización del dueño).

**[x] CLN — `InflectionModal` sin `any` (P1, 2026-11-26, commit `436dc9b`).** 6 `any` → 0 con tipos derivados de `InflectionRule` para el draft y parsers acotados para los `<select>`. Typecheck 0, lint OK, build OK, vitest 918/918 (114 archivos).

**[x] CLN — `GrammarPragmaticPanel` sin `any` (P1, 2026-11-26, commit `fb83923`).** 9 `any` → 0: catálogos y bloques tipados, slots genéricos, `BuildParticipant`/`BuildLexeme` para `buildClauseAST`, nodos/conexiones del canvas tipados y `saveClauseType` sin `as any`. Typecheck 0, lint OK, build OK, vitest 918/918 (114 archivos).

**[x] v3.13 T — probar conexión sin guardar + hints accionables (2026-11-26, commit `11ae2c9`).** Nuevo `src/services/connectionTestHints.ts`: `classifyConnectionError` cubre 400 con missing tag (añade tags en extraBody), 401/403 (key inválida), 404 (usa «Obtener modelos»), 429 (cuota/rate limit) y timeout/AbortError (sube `requestTimeoutMs`); `resolveTestReasoning` fuerza `medium` en OpenRouter free y `off` en Nous, también por nombre; `buildTestProviderConfig` devuelve una copia desacoplada del formulario, sin tocar `providers`. `AiSettingsModal.tsx` añade «Probar sin guardar» dentro del formulario (`:500`) y aplica los hints tanto a esa prueba como a la del proveedor activo. Tests nuevos: `connectionTestHints.test.ts` (21). Validaciones: typecheck 0, lint OK, build OK, vitest 918/918 (114 archivos), audit:orphans 13. CI verde: run `45808270226` `success` (head `d6e653d`, incluye `11ae2c9`); siguiente bloque: FASE D (demo runtime, la ejecuta el usuario).

**[x] v3.13 M+G — model discovery y geminiAdapter a REST (2026-11-26, commits `4443f88`, `7701fc8`).** FASE M añade `GET {base}/v1beta/models` con timeout/abort, normalización de respuestas OpenAI/Gemini, botón «Obtener modelos» con `datalist` en el formulario y preset Google AI Studio (3 modelos). FASE G elimina `require('@google/genai')`: el adaptador usa fetch REST, mapea `system`/`assistant` a `systemInstruction`/`model`, mergea `extraBody` en el body y acota errores HTTP; los tests de fábrica se sustituyeron por `fetch` mockeado. Validaciones: typecheck 0, lint OK, build OK, vitest 895/895 (112 archivos), audit:orphans 13. Push + CI pendientes.

**[x] CLN — tipado estricto de `InflectionView` y `ToolsTab` (P1, 2026-11-26, commits `3429a8d`, `6b54cb3`).** `InflectionView` pasa de 7 `any` a 0 con uniones derivadas del dominio (proceso paralelo); `ToolsTab` pasa de 5 `any` a 0 usando `React.ComponentProps` de sus hijos y un test de contrato (2 tests). Validaciones sobre el arbol combinado: typecheck 0, lint OK, build OK, vitest 875/875 (110 archivos), GUI 8/8 con 1 worker, audit:orphans 13 (baseline). No se hizo push por diseno del skill.


**[x] EX + CLN — export MD por categoría y tipado estricto de `EntryEditorForm` (2026-11-26,
commits `a3230ad`, `7446e54`).** `a3230ad` (proceso paralelo) agrupa el export MD por
categoría según v3.14 D2. `7446e54` elimina los 6 `any` de props de `EntryEditorForm` en favor
de `LexiconEntry[]`, `GenerationMode[]`, `GenerationModeOption[]` y el callback tipado;
test de contrato nuevo (2 tests). Validaciones sobre el árbol combinado: typecheck 0,
lint OK, build OK, vitest 867/867 (108 archivos), audit:orphans 13 (baseline).
CI del push paralelo en curso (run `45765573476`); `7446e54` queda local sin push.

**[x] CI — Node 24.15.0 fijado (2026-11-25, commit `d1a8e8e`).** El fallo rojo de CI era de entorno: `jsdom@30.1.3` exige Node `^22.22.2 || ^24.15.0 || >=26.0.0` y `undici@8.12.3` declara `>=22.19.0`, pero el workflow usaba Node 20. Reproducido con Node 20.20.2 (3 suites jsdom caen en `undici/.../decompress.js:78`) y verificado con Node 24.15.0: typecheck 0, lint OK, build OK, vitest 865/865 (107 archivos). Se declara además `engines.node >=24.15.0`. Sin cambios en tests ni código de aplicación.

**[x] CLN — errores de IA acotados en Ollama (GAUNTLET v3.9 X1, 2026-11-25, commit `ab925ad`).** Nuevo `truncateErrorBody` en `base.ts` (2000 caracteres + marcador) reutilizado por `openAIAdapter` y `ollamaAdapter`; `testConnection` de Ollama pasa a usar `AbortController` con `requestTimeoutMs` y limpia el temporizador en `finally`. Tests: `aiProviders.test.ts` (+4). Validaciones: typecheck 0, lint OK, build OK, vitest 865/865 (107 archivos), audit:orphans 13 (baseline).

**[x] CLN — tipado estricto de `audioService` y `aiProviderRegistry` (P1, 2026-11-25, commit `9719ff8`).** Los dos `any` reales restantes de `services/` pasan a 0: `LegacyAudioWindow` tipa el prefijo `webkitAudioContext` sin perder el fallback, y `unsupportedEndpointStyle(style: never)` conserva el valor inválido del mensaje de error mientras mantiene exhaustivo el switch. Tests: `audioService.test.ts` (+1, fallback legacy) y `aiProviderRegistry.test.ts` (+1, diagnóstico con estilo manipulado). Validaciones: typecheck 0, lint OK, build OK, vitest 861/861 (107 archivos), audit:orphans 13 (baseline).

**[x] CLN — tipado estricto de `prompts` (P1, 2026-11-25, commit `82da775`).** El único `any` de `src/services/prompts.ts` pasa a `EntryEditorFormPayload`, el tipo canónico que ya consumían `completeEntry`, `useAiHandlers` y `EntryEditor`. Sin cambio de comportamiento. Tests nuevos: `prompts.test.ts` (6): serialización del payload y del perfil, modo por defecto, afijos derivacionales, muestra etimológica, combinación de modos y esquema de raíz/léxema. Validaciones: typecheck 0, lint OK, build OK, vitest 859/859 (107 archivos), audit:orphans 13 (baseline).

**[x] CLN — tipado estricto de `geminiService` (P1, 2026-11-24, commit `eecee83`).** Los 2 `any` del archivo pasan a 0: `callAi(fallbackResult: unknown)` conserva la serialización del fallback y el lector tolerante de raíz/léxema sale al módulo puro `src/utils/aiResponseModel.ts` (`getNormalizedProp`, guard de registro y normalización accent-insensitive; mismo comportamiento para arreglos y valores falsy). Tests nuevos: `aiResponseModel.test.ts` (5). Validaciones: typecheck 0, lint OK, build OK, vitest 853/853 (106 archivos), audit:orphans 13 (baseline).

**[x] CLN — tipado estricto de `ftsSearch` (P1, 2026-11-24, commit `8fb648f`).** Las 2 anotaciones `any` de `src/services/ftsSearch.ts` pasan a 0: importación dinámica de `@tauri-apps/plugin-sql` con inferencia de tipos, fila `FtsRow` tipada en `db.select<FtsRow[]>()` y guard `isTauri` reutilizado desde `sqlStorage.ts` en lugar del chequeo inline de `window.__TAURI_INTERNALS__`. Sin cambios en el parseo ni en el fallback a búsqueda en memoria. Tests: `ftsSearch.test.ts` (4). Validaciones: typecheck 0, lint OK, build OK, vitest 848/848 (105 archivos), audit:orphans 13.


**[x] CLN — tipado estricto de `jsonWorker` (P1, 2026-11-24, commit `5ec1da7`).** Se cerró el
trabajo a medias del árbol: 4 `any` → 0, callbacks del worker tipados (`MessageEvent`, `ErrorEvent`),
guard de `id` y genérico por defecto `unknown`. Fix funcional: `space` se reenvía al worker, antes
ignorado (salida distinta frente al fallback nativo). Tests: `jsonWorker.test.ts` (3). Validaciones:
typecheck 0, lint OK, build OK, vitest 844/844 (104 archivos), audit:orphans 13.

**[x] CLN — tipado estricto de `sessionCache` (P1, 2026-11-23, commit `0b380e9`).** Los dos
`catch (e: any)` pasan a `catch (e: unknown)` y usan `getErrorMessage` de `entryEditorModel.ts`
para clasificar `not found`/`forbidden` al leer y `forbidden`/`permission` al escribir; el error se
rethrow si no aplica el fallback. Cubre también errores lanzados como string. Tests nuevos: 3 en
`sessionCache.test.ts`. Validaciones: typecheck 0, lint OK, build OK, vitest 841/841 (103 archivos),
audit:orphans 13. Próximo frente: `jsonWorker` (4 `any`), `geminiService` (2), `ftsSearch` (2).

**[x] CLN — tipado estricto de la API de `normalize` (P1, 2026-11-23, commit `f2021da`).** El frente del checkpoint anterior era `normalize.ts`: tres firmas `any` en la API de normalización. Nuevo `LegacyEntryInput` con las variantes históricas de campo y helper `toLegacyStringArray` que conserva el comportamiento exacto (array → array, string → `[string]`, vacío → `[]`); `normalizeGrammarManifest`/`normalizeLexiconData` pasan a `unknown` y entregan a `Schema.parse`. Los 19 `z.any()` se conservan (tolerancia legacy: cambiarlos alteraría el parseo en runtime) y los 2 `as any` de `.default()` quedan justificados por el desajuste campos opcionales de la interfaz vs. salida requerida por Zod. Tests: `normalizeLegacyEntry.test.ts` (2). `any` del archivo: 5 → 2. Validaciones: typecheck 0, lint OK, build OK, vitest 838/838 (103 archivos), audit:orphans 13. Próximo frente: `jsonWorker` (4 `any`) y los `z.any()` de `normalize.ts`.

**[x] CLN — tipado estricto de `sqlStorage` + transacciones SQLite explícitas (P1, 2026-11-22, commit `b2ecfca`).** El siguiente cluster de `any` de `services/` era `src/services/sqlStorage.ts` (5 anotaciones). Ahora `import type Database` de `@tauri-apps/plugin-sql` y `db.select<Row[]>` / `BackupRow[]` / `{ id: number }[]` en los seis sitios, sin casts. El tipado destapó un bug real: `Database` no expone `transaction()`, así que el `db.transaction(...)` anterior (sobre un `any`) habría lanzado `db.transaction is not a function` en runtime Tauri; nuevo `runInTransaction` con BEGIN/COMMIT/ROLLBACK explícitos. Tests: `src/services/__tests__/sqlStorageTransaction.test.ts` (4). `any` de `services/`: 45 → 40. Validaciones: typecheck 0, lint OK, build OK, vitest 836/836 (102 archivos), audit:orphans 13. Próximo frente: `normalize.ts` (19 `z.any()` + firmas `any`).

**[x] CLN — tipado estricto de la frontera `DeclarativeManifest` → `GrammarManifest` → motor (P1, 2026-11-22, commit `edf2239`).** El frente documentado eran los `any` de `services/`; el siguiente cluster era la cadena de conversión de gramática. `grammarParser.convertToLegacy` tenía un `mapStrategyType` que devolvía claves de catálogo (`suffix`, `tone_change`, `positional`, `auxiliary_periphrastic`) incompatibles con el `StrategyType` canónico y lo salvaba con `as any`: ahora `STRATEGY_TYPE_MAP` (`suppletion` → `affix`). La realización declarativa pasaba con `kind`/`position` en `as any`: nueva `toSlotRealization` que narrows por `kind`. En `morphology.ts`, `chooseRealization` se tipa con `InflectionSlot`/`AllomorphCondition` y la forma sale al helper `realizationForm` (narrows `SlotRealization`: `form`/`replace`/`ruleId`). En `syntax.ts`, el fallback `{} as any` pasa al nuevo `EngineLexemeLike` y `exceptions` se tipa como `GrammarException[]`. Tests: `grammarParser.test.ts` (4). `any` de `services/`: 52 → 45 (anotaciones). Validaciones: typecheck 0 · lint OK · build OK · vitest 832/832 (101 archivos).

**[ ] CLN — frente siguiente del God Component (P1).** El frente restante en `services/` es `normalize.ts` (19 `z.any()` de tolerancia legacy y 2 `.default(... as any)` justificados: no tocar sin alterar el parseo en runtime). `prompts`, `audioService` y `aiProviderRegistry` quedaron en 0 `any` (`82da775`, `9719ff8`), al igual que `sessionCache`, `jsonWorker`, `ftsSearch` y `geminiService`. El flujo de auditoría muerto de `useWorkQueue` sigue como decisión de producto (cablear o borrar). Pendiente por autorización: `git push` + CI con número de run.

**[x] CLN — tipado estricto de `grammarDb` (P1, 2026-11-22, commit `48bcad5`).** El frente
documentado eran los `any` de `services/`; el mayor cluster restante era `grammarDb.ts` (8): el
`Database` del plugin SQL viajaba como `Promise<any>`, las filas como `Record<string, any>` y las
columnas JSON se leían con `JSON.parse(...) as any`. `import type Database` (se borra en
compilación: el bundle web sigue sin resolver el plugin; el `import()` dinámico de `getDb` es el
único acceso runtime) + `db.select<XRow[]>` con un tipo de fila por tabla + guards exportados
(`parseStringArray`, `parseBlockIds`, `parseClauseTypeIds`, `parseBlockRefs`, `parseTemplates`,
`isPragmaticClauseType`). Fuera el `as any` de `getTemplates`. Tests:
`grammarDbSerialization.test.ts` (12). `any` de `services/`: 38 → 32 (anotaciones, excluyendo
`__tests__`). Validaciones: typecheck 0 · lint OK · build OK · vitest 828/828 (100 archivos) ·
audit:orphans 13 · `npm run test:gui` 8/8 (1 worker, 3.4 min).

**[ ] CLN — frente siguiente del God Component (P1).** Los `any` que quedan en `services/`
(`sqlStorage` 5, `normalize` 5, `jsonWorker` 4, `grammarParser` 3, `sessionCache` 2,
`grammar/syntax` 2, `grammar/morphology` 2, `geminiService` 2, `ftsSearch` 2, `prompts` 1,
`audioService` 1, `aiProviderRegistry` 1) y el flujo de auditoría muerto de `useWorkQueue`
(decisión de producto: cablear o borrar). `App.tsx` queda en 651 líneas y su `return` ya solo
contiene capas (`AppWelcomeLayer`, `AppOverlayLayers`, `AppHeaderLayer`, `AppBodyLayer`,
`AppFloatingLayers`).

**[x] CLN — tipado estricto del árbol AST editable (P1, 2026-11-22, commit `8a56728`).** El
frente documentado eran los `any` de `services/`; el mayor cluster era `ast-view.ts` (17) más
`ast-builder.ts` (4), y la frontera `any` se propagaba a `GrammarTab` (`useState<any>`),
`GrammarSyntaxPanel` (`editableAst`/`onSetEditableAst`) y `GrammarPragmaticPanel` (`let ast: any`).
Nuevos `EditableSyntaxNode`/`EditableClauseAST` en `engineTypes.ts` (mismo shape que
`SyntaxNode`/`ClauseAST` pero con `role`/`category` como `string`: el editor acepta roles
arbitrarios del usuario y el motor los lee como cadena); `buildClauseAST` devuelve
`EditableClauseAST` y `ast-view` queda con 0 `any`. Único cast documentado en la frontera del
motor: `toClauseAST()` (`ast-builder.ts`), consumido por `realizeEditedTree`, `GrammarPragmaticPanel`
y `grammarTabModel`. `GrammarManifest.clauseTree` pasa a `EditableClauseAST`; fuera `GenericNode`.
`any` de `services/`: 59 → 42. Validaciones: typecheck 0 · lint OK · build OK · vitest 819/819
(99 archivos) · audit:orphans 13.

**[ ] CLN — frente siguiente del God Component (P1).** Los `any` que quedan en `services/`
(`grammarDb` 8, `sqlStorage` 5, `normalize` 5, `jsonWorker` 4, `grammarParser` 3, `sessionCache` 2,
`grammar/syntax` 2, `grammar/morphology` 2, `geminiService` 2, `ftsSearch` 2, `prompts` 1,
`audioService` 1, `aiProviderRegistry` 1) y el flujo de auditoría muerto de `useWorkQueue`
(decisión de producto: cablear o borrar). `App.tsx` queda en 651 líneas y su `return` ya solo
contiene capas (`AppWelcomeLayer`, `AppOverlayLayers`, `AppHeaderLayer`, `AppBodyLayer`,
`AppFloatingLayers`).

**[x] CLN — tipado estricto del validador post-import (P1, 2026-11-22, commit `880488a`).** El
frente documentado eran los `any` de `services/`. `validatePostImport` acepta
`DeclarativeManifest | GrammarManifest` y los tres `as any` salvaban el acceso a la fonología y a
la realización de slots, con formas distintas en cada formato. Nuevos tipos estructurales
`PhonologyLike` (`{ consonants, vowels }` | `{ inventory: {...} }`) y `RealizationLike`
(`{ kind, form?, position? }`), a los que ambos miembros de la unión son asignables, y helper
`realizationForm()` para leer `form` sin cast. Cero `any`/casts en el archivo. Validaciones:
typecheck 0 · lint OK · build OK · vitest 819/819 (99 archivos) · audit:orphans 13.

**[ ] CLN — frente siguiente del God Component (P1).** `App.tsx` queda en 651 líneas y su `return`
ya solo contiene capas (`AppWelcomeLayer`, `AppOverlayLayers`, `AppHeaderLayer`, `AppBodyLayer`,
`AppFloatingLayers`). Los `any` de `WorkbenchTab` y del validador post-import quedaron resueltos
(`5806782`, `880488a`); el frente siguiente es el flujo de auditoría muerto de `useWorkQueue`
(decisión de producto: cablear o borrar) y los `any` que quedan en `services/`
(`grammar/ast-view` 17, `grammarDb` 8, `sqlStorage` 5, `normalize` 5, `grammarParser` 3,
`grammar/ast-builder` 4).

**[x] CLN — tipado estricto del parser de importación (P1, 2026-11-22, commit `efb03fc`).** El
frente documentado eran los `any` fuera de la cadena `App → AppTabContent → WorkbenchTab`. El
hook central `useLexicon.ts` guardaba `rawData?: any[]` y tres `catch (e: any)`; el origen real
del tipo era `src/services/parser.ts`, con 12 `any` (CSV/JSON de importación, `processMappedData`
y el type guard del backup). Nuevos `LexiconRow` (`Record<string, unknown>`) y
`RejectedLexiconRow` (`_rejectIndex`) exportados; `ParseResult.successfulData` es `LexiconRow[]`
y `backupData` es `Partial<LexiconData>` (type guard `isLexiconBackup`), que es justo lo que
acepta `createImportedLexicon`. `JSON.parse` pasa a `unknown` + `toRows` con `isRecord`; los
`catch` usan `getErrorMessage` de `entryEditorModel.ts`; fuera los `(res: any)` de
`batchDetermineCategory`. `lexiconCompareFile.entriesFromRows` acepta `LexiconRow[]`. Tests:
`src/services/__tests__/parser.test.ts` (12). Deuda `any` de `src/`: 198 → 178. Validaciones:
typecheck 0 · lint OK · build OK · vitest 819/819 (99 archivos) · audit:orphans 13.

**[ ] CLN — frente siguiente del God Component (P1).** `App.tsx` queda en 651 líneas y su
`return` ya solo contiene capas. El frente siguiente son los `any` de `services/`
(`grammar/ast-view` 17, `grammarDb` 8, `sqlStorage` 5, `normalize` 5, `grammarParser` 3,
`grammar/ast-builder` 4, `grammar/postImportValidator` 3) y el flujo de auditoría muerto de
`useWorkQueue` (decisión de producto: cablear o borrar).

**[x] CLN — tipado estricto de `WorkbenchTab` (P1, 2026-11-22, commit `5806782`).** Los `any`
restantes de la capa que pasa props a `EntryEditor`/`WorkbenchRightPanel`: `entryToEdit`,
`onAddWord`, `onUpdateWord`, `activeMetadata`, `activeLexicon`, `suggestions`, `onAddManually`,
`onGenerateAI`, `generativeProfile`, `onSaveGenerativeProfile`, `manifest` y `onSyncPhonology`
quedaron alineados con los tipos canónicos de `AppTabContent`/`WorkbenchRightPanel`
(`LexiconEntry | null` normalizado a `undefined` en la frontera, `LexiconEntry | NewLexiconEntry`,
`LexiconMetadata | null`, `MissingWord[]`, `GenerativeProfile`, `Partial<GenerativeProfile>`).
`App.tsx` se mantiene en 651 líneas. Validaciones: typecheck 0, lint OK, vitest 807/807
(98 archivos), audit:orphans 13.

**[x] CLN — modelo de completitud del léxico + limpieza de estado muerto (P1, 2026-11-21, commit
`3b85470`).** `App.tsx` guardaba inline el criterio de "pendiente de completar" (el predicado del
modo completar, que exige `Significado` además de raíz/léxema/categoría), el `useMemo` de
`completionStats` y el acote del índice de entrada. Nuevo `src/utils/lexiconCompletion.ts`
(`isEntryPendingCompletion`, `filterPendingCompletion`, `buildLexiconCompletionStats`,
`clampIncompleteIndex`, tipo `LexiconCompletionStats`); el predicado se movió verbatim, SIN
unificarlo con `isEntryIncomplete` de `lexiconTableModel.ts` (el de tabla no exige `Significado`:
son criterios distintos para consumidores distintos). Se eliminó el estado muerto
`searchColumn`/`setSearchColumn`, el import sin uso `WORD_LISTS` y el `goToStep` del destructure del
wizard. `App.tsx`: 756 → 746 líneas. Tests: `lexiconCompletion.test.ts` (12). Validaciones:
typecheck 0, lint OK, build OK, vitest 712/712 (85 archivos), audit:orphans 13.

**[x] CLN — bienvenida + wizard del `return` a `AppWelcomeLayer` (P1, 2026-11-21, commit
`267a27e`).** `App.tsx` montaba inline el `AppWelcomeSection` (splash + pantalla de bienvenida +
tour) y el `FirstRunWizard` del primer arranque, ~35 líneas con ~20 props. Nuevo
`src/components/AppWelcomeLayer.tsx` con `AppWelcomeLayerProps` tipado y el mismo orden de render;
la unica decision de la zona (el boton "Siguiente" del wizard completa el asistente solo en el
paso `data-folder`) salio a `src/utils/welcomeLayerModel.ts` (`shouldCompleteWizardStep`).
`AppWelcomeSection` dejo de aceptar `tourSteps: any[]` (ahora `TourStep[]`, exportado desde
`src/data/tourSteps.ts`). Los efectos de la bienvenida (jingle + cierre de pantalla) siguen en
`App.tsx` como `onImport`/`onStartTour`. `App.tsx`: 762 → 756 líneas. Tests:
`appWelcomeLayer.test.tsx` (5, hijos mockeados) y `welcomeLayerModel.test.ts` (2). Validaciones:
typecheck 0, lint OK, build OK, vitest 700/700 (84 archivos), audit:orphans 13, `npm run test:gui`
8/8 (48s).

**[x] CLN — limpieza de código muerto de `App.tsx` (P1, 2026-11-21, commit `a0fd7cc`).** Las
extracciones de P1 dejaron ~40 imports sin uso (componentes que hoy viven en `AppTabContent`, los siete
iconos, `Papa`, `plugin-fs`, `projectFile`, `phonologySync`, servicios y tipos), el estado muerto
`visibleColumns`/`setVisibleColumns` y cinco entradas de destructure sin uso. `App.tsx`: 746 → 710
líneas. Se verificó con `tsc --noEmit --noUnusedLocals` (el typecheck normal no los marca porque
`noUnusedLocals: false`). Se descartó agrupar las props de `AppTabContent` por tab: medido sobre el
árbol real, el call site **aumenta** (105 → 115 líneas) sin ganancia funcional. Validaciones:
typecheck 0, lint OK, build OK, vitest 712/712 (85 archivos), audit:orphans 13, `npm run test:gui` 8/8.

**[x] CLN — cuerpo principal del return a AppBodyLayer (P1, 2026-11-21, commit `df10e77`).** El
bloque de barra lateral + `AppNavigationBar` + `main` + `AppTabContent` (~126 líneas) salió a
`src/components/AppBodyLayer.tsx` (`AppBodyLayerProps = AppTabContentProps & { onSidebarTabChange,
onOpenWidget, onOpenSettings, onGoHome, onNavBack, onQuickNav }`), con el mismo orden de render y
`AppNavigationBar` condicional a `activeTab !== 'dashboard'`. `App.tsx`: 707 → 691 líneas. Tests:
`appBodyLayer.test.tsx` (5, con los tres hijos mockeados). Validaciones: typecheck 0, lint OK, build
OK, vitest 717/717 (86 archivos), audit:orphans 13; `npm run test:gui` 5/8 y 7/8 en dos corridas
(flake documentado del chunk lazy) con el spec fallido pasando 1/1 en aislamiento.

**[x] CLN — `Header` + `AppToolbar` a `AppHeaderLayer` (P1, 2026-11-22, commit `259e840`).** El
`return` de `App.tsx` montaba el `Header` (marca, widget, ajustes y tema) y el `AppToolbar`
(selector de léxico, archivo, proyecto y sesión) en dos bloques con ~36 props. Nuevo
`src/components/AppHeaderLayer.tsx` con `AppHeaderLayerProps = HeaderProps & AppToolbarProps` y el
destructure exhaustivo de las seis props de `Header` (el resto va íntegro al toolbar, sin
solapamiento de nombres); `HeaderProps` pasó a exportarse desde `Header.tsx`. `App.tsx`: 691 → 687
líneas. Tests: `appHeaderLayer.test.tsx` (4, ambos hijos mockeados). Validaciones: typecheck 0,
lint OK, build OK, vitest 721/721 (87 archivos), audit:orphans 13, `npm run test:gui` 7/8 con
`grammar-import.spec.ts` 1/1 en aislamiento (flake del chunk lazy).

**[x] CLN — editor de morfología (`InflectionModule`) cableado al léxico (P1, 2026-11-22, commit
`c7813f1`).** Trabajo de una sesión previa cortada, verificado y cerrado: el `InflectionProfile` se
persistía por léxico pero no tenía editor en la UI, porque `InflectionModal`/`InflectionView` estaban
escritos y nunca montados. Nuevo `src/components/InflectionModule.tsx` (paradigmas anidados, reglas
simples/condicionales y reglas fonológicas con previsualización) con la lógica pura en
`src/utils/inflectionModuleModel.ts`. Cableado de punta a punta: `AppModalId` + `inflection_module`,
`useModalCoordination.openInflectionModule`, `ModalManager` (con `activeInflectionProfile`),
`ToolsDashboard` (tarjeta "Morfología"), `LexiconToolsModal`, `ToolsTab`, `AppTabContent` y `App.tsx`
(`onUpdateInflectionProfile`). Se eliminó la prop muerta `onOpenInflectionWorkshop`. Tests:
`InflectionModule.test.tsx` (7) e `inflectionModuleModel.test.ts` (28). Validaciones: typecheck 0,
lint OK, build OK, vitest 756/756 (89 archivos), audit:orphans 13, `npm run test:gui` 8/8 (1 worker,
dev server caliente; con 6 workers la suite cae por contención del chunk lazy, no por regresión).

**[x] CLN — estado del modo "completar" a `useEditorCompletion` (P1, 2026-11-22, commit
`ef6b390`).** El cuerpo de `App.tsx` resolvía inline las entradas pendientes
(`filterPendingCompletion`), el índice acotado (`clampIncompleteIndex`) y la entrada objetivo del
modo "completar", con dos `useEffect`. Nuevo `src/utils/editorCompletionModel.ts`
(`resolveEntryToComplete`, `resolveEntryToCompleteForMode`, tipo `EditorMode`) y
`src/hooks/useEditorCompletion.ts`, que memoiza `incompleteEntries` y expone `editorMode`/
`setEditorMode`, `incompleteIndex`/`setIncompleteIndex`, `incompleteEntries` y `entryToComplete`
con los setters en la firma `Dispatch<SetStateAction<T>>` que reciben `useAppHandlers` y
`AppBodyLayer`. `App.tsx`: 672 → 658 líneas. Tests: `editorCompletionModel.test.ts` (5) y
`useEditorCompletion.test.tsx` (7). Validaciones: typecheck 0, lint OK, build OK, vitest 782/782
(93 archivos), audit:orphans 13, `npm run test:gui` 8/8 (1 worker, dev server caliente).

**[x] CLN — notificaciones a `useAppNotifications` (P1, 2026-11-22, commit `370f28b`).** El cuerpo
de `App.tsx` guardaba el estado `notifications`, el `useCallback` de `showNotification` (con
auto-dismiss a 5 s) y el `setNotifications` inline del `onDismissNotification`. Nuevo
`src/hooks/useAppNotifications.ts` (`AppNotification`, `AppNotificationType`, `NOTIFICATION_DURATION_MS`,
`useAppNotifications`) que memoiza `showNotification` (misma identidad entre renders, porque
`useLexicon` y `useProjectOperations` la reciben como dependencia) y expone `dismissNotification`.
El `id` pasa de `Date.now()` a un contador monótono por montaje: dos notificaciones creadas en el
mismo milisegundo compartían `id` y el auto-dismiss o el descarte manual se llevaba las dos.
`App.tsx`: 658 → 655 líneas. Tests: `useAppNotifications.test.tsx` (8). Validaciones: typecheck 0,
lint OK, build OK, vitest 790/790 (94 archivos), audit:orphans 13, `npm run test:gui` 8/8 (51 s,
1 worker, dev server caliente).

**[x] CLN — tema a `useAppTheme` (P1, 2026-11-22, commit `91da2b5`).** El cuerpo de `App.tsx`
guardaba el estado `themeId` (`useState(getStoredTheme())`) y el `useEffect` que aplicaba
`applyTheme(themes[themeId])` y persistía con `saveTheme`. Nuevo `src/hooks/useAppTheme.ts`
(`UseAppThemeResult`, `useAppTheme`) que conserva el contrato verbatim y mantiene `setThemeId` con la
firma `Dispatch<SetStateAction<ThemeId>>` que consume `AppHeaderLayer` vía `onThemeChange`.
`App.tsx`: 655 → 653 líneas; fuera el `useState`, el efecto y el import de `themeService`. Tests:
`useAppTheme.test.tsx` (6, jsdom manual: default aplicado al DOM, hidratación persistida, tema
inválido, `setThemeId` aplica y persiste, updater, identidad del setter). Validaciones: typecheck 0,
lint OK, build OK, vitest 796/796 (95 archivos), audit:orphans 13.

**[x] CLN — tipado estricto de `canvasState` y tour steps (P1, 2026-11-22, commit `22aed12`).**
`App.tsx` arrastraba dos `any[]` de frontera: el estado `canvasState`
(`{ nodes: any[]; edges: any[] }`) y `setCurrentTourSteps` (`Dispatch<SetStateAction<any[]>>`).
`LoxarProject.canvas` pasa al tipo exportado `LoxarCanvasState` (`unknown[]`: JSON persistido sin
productor tipado) y `canvasState`/`setCanvasState` se tipan con él en `App.tsx`,
`useProjectOperations` y `useAppHandlers`; la lista de pasos del tour se tipa con `TourStep[]` y la
selección por tab sale al modelo puro `src/utils/tourStepsModel.ts` (`resolveTourSteps`). Se retiró
el handler muerto `handleCanvasChange` (sin consumidor en `src/` ni `tests-gui/`) y con él las
opciones `setCanvasState`/`markProjectDirty`, que quedaron sin uso. `App.tsx` se mantiene en 653
líneas (entran 2 imports de tipos, salen 2 props). Tests: `tourStepsModel.test.ts` (4). Validaciones:
typecheck 0, lint OK, build OK, vitest 800/800 (96 archivos), audit:orphans 13, `npm run test:gui`
8/8 (3.1 min, 1 worker, dev server gestionado por el config).

**[x] CLN — efectos de arranque a `usePragmaticDbInit` y `useWidgetDataSync` (P1, 2026-11-22, commit
`82bc5d3`).** Últimos dos `useEffect` inline del cuerpo de `App.tsx`: la sincronización del léxico
con el widget y la inicialización de la base pragmática. Nuevos `src/hooks/usePragmaticDbInit.ts` y
`src/hooks/useWidgetDataSync.ts` (`UseWidgetDataSyncOptions`), con el contrato verbatim (envía solo
si existen entradas, perfil de inflexión y metadatos; la DB degrada en silencio). `App.tsx`: 653 →
652 líneas. Tests: `usePragmaticDbInit.test.tsx` y `useWidgetDataSync.test.tsx`. Validaciones:
typecheck 0, lint OK, build OK, vitest 807/807 (98 archivos), audit:orphans 13.

**[x] CLN — tipado estricto de `useProjectOperations` (P1, 2026-11-22, commit `5f99137`).** El mayor
cluster de `any` del cuerpo de `App.tsx`: `activeGrammar`, `activeProfile`, `activeCustomFunctions`,
`themeId`, `activeTab`, `lexicons` y seis firmas de `lexiconHook`. Tipados con `GrammarManifest`,
`GenerativeProfile`, `NeographyProfile`, `InflectionProfile`, `LexiconData`, `CorpusEntry`, `ThemeId`
y `AppTabId`; el cast `project.session.activeTab as any` pasa a `as AppTabId` y se elimina el import
muerto `GenerationMode`. `App.tsx` sin cambios. Validaciones: typecheck 0, lint OK, vitest 807/807
(98 archivos), audit:orphans 13.

**[x] CLN — tipado estricto de la frontera IA/handlers (P1, 2026-11-22, commit `1a8ad1b`).** Los
`any` restantes de `useAppHandlers` (`activeGrammar`, `activeMetadata`, `activeCustomFunctions`,
`handleWidgetSearch`, `handleInflectRequest`), de `useAiHandlers` (`generativeProfile`,
`setActiveTab`, `setInitialDataForAdd`, `partialEntry`) y de `useWidgetBridge`/`useWorkQueue`,
tipados con `GrammarManifest`, `LexiconMetadata | null`, `string[]`, `GenerativeProfile`,
`AppTabId`, `EntryEditorFormPayload` y `EntryEditorInitialData`; el tipo se propagó por
`AppTabContent` → `WorkbenchTab` → `EntryEditor`. Nuevo `InflectedParadigmResult`
(`inflectionService.ts`) y `SuggestionWord` (`MissingWord & { Función?: string }`), fuera los
`(word as any).Función`. Se eliminó el estado muerto `lastAiResult` (desde el commit inicial solo
se escribía). Hallazgo: el flujo de auditoría de `useWorkQueue` llamaba `setActiveTab('audit')`,
un tab inexistente; ahora navega a `workbench`. `App.tsx`: 652 → 651 líneas. Validaciones:
typecheck 0, lint OK, build OK, vitest 807/807 (98 archivos), audit:orphans 13.

**[ ] CLN — frente siguiente del God Component (P1).** `App.tsx` queda en 651 líneas y su `return`
ya solo contiene capas (`AppWelcomeLayer`, `AppOverlayLayers`, `AppHeaderLayer`, `AppBodyLayer`,
`AppFloatingLayers`). Los `any` de `WorkbenchTab` y del validador post-import quedaron resueltos
(`5806782`, `880488a`); el frente siguiente es el flujo de auditoría muerto de `useWorkQueue`
(decisión de producto: cablear o borrar) y los `any` que quedan en `services/`
(`grammar/ast-view` 17, `grammarDb` 8, `sqlStorage` 5, `normalize` 5, `grammarParser` 3,
`grammar/ast-builder` 4).

**[x] CLN — capas superpuestas del `return` (P1, 2026-11-21, commit `e654fe4`).** `App.tsx`
montaba inline seis capas antes del `Header` (luces ambientales, overlay de carga, banner offline,
banner del trabajo de importación, capa de modales con ~40 props y capa de ajustes) y cuatro después
del área de contenido (toolbar de lote, toasts, widget flotante y bootstrap). Nuevos
`src/components/AppOverlayLayers.tsx` (`AppOverlayLayersProps = AppModalLayerProps & {...}`) y
`src/components/AppFloatingLayers.tsx` (`AppFloatingLayersProps = AppProjectBootstrapLayerProps &
{...}`), ambos con el mismo orden de render y las dos condicionales preservadas (`table` + selección;
`!showWelcome && !showWizard`). No se reordenaron las capas en flujo (`OfflineBanner`,
`ImportJobBanner`): moverlas alteraría el layout. `App.tsx`: 790 → 762 líneas. Tests:
`appOverlayLayers.test.tsx` (7, con los diez hijos mockeados). Validaciones: typecheck 0, lint OK,
build OK, vitest 693/693 (82 archivos), audit:orphans 13, `npm run test:gui` 8/8.

**[x] CLN — switch de tabs a `AppTabContent` (P1, 2026-11-21, commit `6ef5337`).** Trabajo de
una sesion previa cortada, verificado y cerrado: el `return` de `App.tsx` guardaba ~393 de JSX
con ocho ramas de tab y ~30 props por rama. Nuevo `src/components/AppTabContent.tsx` (489
lineas) con `AppTabContentProps` tipado estrictamente y el mismo orden de render; preserva los
contratos (table/workbench siempre montados con `hidden` + `aria-hidden` y `active`; `stats` ya
calculado; `onSearch` propagado; `ToolsTab.lexicon` con fallback a un lexico vacio).
`App.tsx`: 865 → 790 lineas. Tests: `appTabContent.test.tsx` (8, con los ocho hijos mockeados).
`.gitignore`: `scratch/` fuera del repo. Validaciones: typecheck 0, lint OK, build OK, vitest
686/686 (81 archivos), audit:orphans 13.

**[x] CLN — banner offline restaurado (P1, 2026-11-21, commit `7299386`).** Segundo cableado
perdido por el revert de P1-2f (`7767f8b`), mismo patrón que `a804a8c`: `showOfflineBanner` se
leía en `AppOfflineBannerLayer` pero su setter nunca se invocaba, así que el banner "Grammar
engine running offline" nunca aparecía. `grammarOk` quedó sin lector y `App.tsx` importaba
`isAiAvailable`/`validateGrammarEngine` sin uso. Nuevo `src/utils/offlineBannerModel.ts`
(`shouldShowOfflineBanner`) + `src/hooks/useOfflineBannerStatus.ts` (valida el motor y consulta
IA una vez al montar, con guard de desmontaje y degradación a `false`). `App.tsx`: 866 → 865
lineas, fuera los dos `useState` y los dos imports. Tests: modelo (5) y hook (4). Validaciones:
typecheck 0, lint OK, build OK, vitest 678/678 (80 archivos), audit:orphans 13.

**[x] CLN — handlers de comparacion/merge a `useLexiconMerge` (P1, 2026-11-21, commit `7026051`).**
Trabajo de una sesion previa cortada, verificado y cerrado: `handleLoadLexiconEntries` y
`handleMergeLexiconEntries` salieron de `App.tsx` a `src/utils/lexiconMergeModel.ts`
(`buildLexiconMerge`) + `src/hooks/useLexiconMerge.ts`. `App.tsx`: 881 → 866 lineas. Tests:
modelo (5) y hook (6). Validaciones: typecheck 0, lint OK, build OK, vitest 669/669
(78 archivos), audit:orphans 13.

**[x] CLN — capas superpuestas del `return` de `App.tsx` (P1).** Resuelto en `e654fe4`: nuevas
`AppOverlayLayers` y `AppFloatingLayers` con props tipadas estrictamente; `App.tsx` 790 → 762 lineas.

**[x] CLN — tipado estricto de navegación (`AppTabId` + `dashboardNavigation`, 2026-11-20).** La
unión de tabs estaba duplicada en `App.tsx`, `DashboardTab.tsx` y `useAppHandlers.ts`, y los casts
`as any` de la barra lateral/filtro/tema y el `moduleId as AppTabId` de `DashboardTab` dejaban
pasar ids inválidos: los nodos del nivel léxico del canvas (`wordtypes`, `roots`, `entries`,
`import`) colaban un tab inexistente y la app quedaba en blanco. Nuevos `src/utils/appTabs.ts`
(`AppTabId` + `isAppTabId`) y `src/utils/dashboardNavigation.ts` (`resolveDashboardNavigation`),
con `GRAMMAR_MODULES`/`isGrammarModule` en `grammarTabModel.ts`; `VerticalSidebar` y `Header`
tipados en la frontera (`AppTabId`/`ThemeId`). Tests: `appTabs.test.ts` (3) y
`dashboardNavigation.test.ts` (6, recorre todos los nodos del canvas). Validaciones: typecheck 0,
lint OK, build OK, vitest 595/595 (68 archivos), audit:orphans 13, `test:gui` 8/8, smoke
`vite preview` (navegación a Léxico y tema `midnight → cyber`). Commit `7d53813`.

**[x] CLN — capa de modales del God Component (P1, 2026-11-20, commit `4ba2515`).** Extraído el
bloque `Suspense` + `ModalManager` (lazy) + `AiSettingsModal` (~54 líneas de JSX con ~40 props) a
`src/components/AppModalLayer.tsx`, siguiendo el patrón de `AppSettingsModalLayer`/`AppToastLayer`;
`ModalManagerProps` y `ModalState` quedaron exportados desde `ModalManager.tsx`, `ImportState` se
exporta desde `useLexicon.ts` (antes duplicada) y `ModalState = AppModalId`. `App.tsx`: 937 → 933
líneas. Tests: `modalLayerModel.test.ts` (3) y `appModalLayer.test.tsx` (3, con `vi.mock` de los
chunks lazy). Validaciones: typecheck 0, lint OK, vitest 601/601 (70 archivos), audit:orphans 13.

**[x] CLN — coordinacion de modales a `useModalCoordination` (P1, 2026-11-20, commit `f526fd0`).**
`App.tsx` tenia dos estados sueltos (`activeModal`, `showSettings`) y 13 flechas inline que
resolvian aperturas/cierres; `useAppHandlers` duplicaba la union de modales y `handleOpenModal` era
`(modal: any) => void`. Nuevo `src/utils/modalCoordinationModel.ts` (estado + reducer puro) y
`src/hooks/useModalCoordination.ts` (acciones memoizadas, incluidas `openFunctions`/`openHyphens`/
`openProfile`/`openCompare`/`openRestore`/`openAbout`/`openAiSettings`); `openAiSettingsFromSettings`
conserva el contrato original (cierra ajustes y abre el modal de IA). `useAppHandlers` y
`useFirstRunWizardActions` reciben `openModal: (modal: AppModalId) => void`; se elimina el `any` y
la union duplicada. `App.tsx`: 933 → 947 lineas (el destructure del hook aporta 15). Tests:
`modalCoordinationModel.test.ts` (7) y `useModalCoordination.test.tsx` (5). Validaciones: typecheck 0,
lint OK, build OK, vitest 613/613 (72 archivos), audit:orphans 13.

**[x] CLN — hidratacion de sesion a `useAppSessionHydration` (P1, 2026-11-21).** Los dos
`useEffect` grandes (bienvenida + bootstrap, ~55 lineas) que hidrataban
`showWelcome`/`sessionCacheData`/`projectPath`/`exportPath`/`exportFormats`/`bootstrapDismissed`/
`hasLocalData`/`isAppLoaded` pasaron al hook `src/hooks/useAppSessionHydration.ts`, con el
decision-making en el modelo puro `src/utils/sessionHydrationModel.ts`
(`shouldShowWelcomeOnStart`, `shouldOfferProjectBootstrap`, `buildSessionHydrationPlan`,
`DEFAULT_SESSION_HYDRATION`, `SessionCacheLike` sin imports de Tauri). El hook mantiene el
contrato: `isAppLoaded` se eleva tambien en el camino de error (con guard `cancelled`) y los
setters se exponen como `Dispatch<SetStateAction<T>>` para no tocar `useProjectOperations` ni
`useAppHandlers`. `App.tsx`: 947 → 905 lineas; fuera 9 `useState` y los imports sin uso
(`loadSessionCache`, `saveSessionCache`, `listLexiconNames`, `normalizeExportFormats`,
`DEFAULT_EXPORT_FORMATS`, `ExportFormat`). Tests: `sessionHydrationModel.test.ts` (11) y
`useAppSessionHydration.test.tsx` (8, con `vi.mock` del cache y de `sqlStorage`). Validaciones:
typecheck 0, lint OK, build OK, vitest 632/632 (74 archivos), audit:orphans 13.

**[x] CLN — navegacion por tabs a `useTabNavigation` (P1, 2026-11-21, commit `4f89276`).**
`App.tsx` guardaba el tab activo como un historial (`AppTabId[]`) resuelto por flechas inline
(`setActiveTab` que apilaba sin duplicar, `goBack`, `goHome`, `handleOpenGrammarModule`,
`handleQuickNav`) y repetía `() => setActiveTab('writing'|'grammar'|'translator'|'dashboard')`
en los modales y en `ToolsTab`. Nuevo `src/utils/tabNavigationModel.ts` (`DEFAULT_TAB`,
`resolveActiveTab`, `pushTab`, `popTab`, `resetTabHistory`, `isAtHome`, `QuickNavTarget` +
`isQuickNavTarget`) y `src/hooks/useTabNavigation.ts`, que expone ademas los atajos
`openDashboard`/`openWriting`/`openGrammar`/`openTranslator` y mantiene la firma
`Dispatch<SetStateAction<AppTabId>>` que reciben `useProjectOperations`, `useAppHandlers`,
`useAiHandlers` y `useWorkQueue`. `App.tsx`: 905 → 883 lineas. Tests:
`tabNavigationModel.test.ts` (10) y `useTabNavigation.test.tsx` (10). Validaciones: typecheck 0,
lint OK, build OK, vitest 652/652 (76 archivos), audit:orphans 13; `test:gui` con el dev server
caliente: `flow.spec.ts` y `workbench-lexicon-jump.spec.ts` pasan en aislamiento (la suite
completa en paralelo es inestable por contencion del chunk lazy, igual que en el arbol limpio).

**[x] CLN — handlers de comparacion/merge inline (P1).** Resuelto en `7026051`: salieron a
`src/utils/lexiconMergeModel.ts` + `src/hooks/useLexiconMerge.ts`; ya no quedan inline en `App.tsx`.

**[x] CLN — handlers del wizard de primer arranque a `useFirstRunWizardActions` (P1, 2026-11-20).**
Los cinco handlers inline de `App.tsx` (`handleWizardConfigureAi`, `handleAiSettingsModalClose`,
`handleWizardSkip`, `handleWizardComplete`, `handleChooseDataFolder`) pasaron al modelo puro
`src/utils/wizardActionsModel.ts` (`buildWizardActions` + `AppModalId`) y al hook
`src/hooks/useFirstRunWizardActions.ts`, que los memoiza y cablea el dialogo real de carpetas.
El state `activeModal` se movió arriba y la union inline de literales pasó a `AppModalId`; se
eliminó el import `open`/`save` de `@tauri-apps/plugin-dialog`, sin uso tras la extracción.
`App.tsx`: 962 → 935 líneas. Tests nuevos: `wizardActionsModel.test.ts` (9). Validaciones:
typecheck 0, lint OK, build OK, vitest 586/586 (66 archivos), audit:orphans 13, smoke runtime web
con el flujo completo del wizard en verde y 0 errores de consola. Commit `f8043f8`.

**[x] CLN — `AppNavigationBar` extraído de `App.tsx` (P1, 2026-11-20).** La barra "Volver / Panel"
del área principal era el último bloque inline de navegación del God Component. Nuevo
`src/components/AppNavigationBar.tsx` con props tipadas (`onBack`/`onHome`), tests propios
(`appNavigationBar.test.tsx`, 3) y `App.tsx` 945 → 925 líneas. Validaciones: typecheck 0, lint OK,
build OK, vitest 506/506 (56 archivos), audit:orphans 13. Commit `e4d5dee`.

**[x] CLN — `buildDashboardStats` extraído del dashboard (P1, 2026-11-20).** El objeto `stats` del
tab `dashboard` era un bloque inline de ~24 líneas que mezclaba tres fuentes (manifiesto de gramática,
léxico activo y entradas incompletas) con el render. Nuevo `src/utils/dashboardStats.ts` con el tipo
`DashboardStats` (importado por `LanguageHomeCanvas`, antes duplicado inline), `DashboardStatsInput` y
`buildDashboardStats({ grammar, lexicon, incompleteCount })`; las métricas derivan de
`getGrammarMetrics` (canon canónico, nunca `NaN`). Tests nuevos: `dashboardStats.test.ts` (4).
`App.tsx` 925 → 906 líneas. Validaciones: typecheck 0, lint OK, build OK, vitest 510/510 (57 archivos),
audit:orphans 13. Commit `357744d`.

**[x] v3.14 FASE EX — exportador real de léxico + dropdown unido a Settings (2026-11-20).** El
gauntlet v3.14 detectó que `SettingsModal` ofrecía `xlsx`/`docx` sin exportador, que `md` tampoco
tenía exportador, que el dropdown de `FileControls` estaba hardcodeado a CSV/JSON y que
`handleFileExport` construía el contenido inline. Nuevo `src/utils/lexiconExport.ts` con los cuatro
formatos reales (`json`/`csv`/`md`/`txt`), TXT con cabecera (léxico/idioma/fecha) y MD con tabla;
`FileControls`/`AppToolbar` reciben `exportFormats`; `SettingsModal` persiste los formatos y
`saveSessionCache` fusiona con el cache previo (antes pisaba `activeTab`/`projectPath`). `App.tsx`
hidrata `exportPath`/`exportFormats` del cache. Tests `lexiconExport.test.ts` (12). Validaciones:
typecheck 0, lint OK, build OK, vitest 522/522 (58 archivos), audit:orphans 13. Commit `919fee1`.

**[x] v3.14 FASE CMP — comparación y merge de léxicos (2026-11-20).** Nuevo
`src/components/LexiconCompareModal.tsx` + `src/utils/lexiconCompareFile.ts`: compara el léxico activo
contra otro léxico guardado o contra un archivo (backup JSON, JSON de filas o CSV con mapeo
automático de columnas), muestra faltantes en cada lado y diferencias campo a campo, y fusiona
"todas las faltantes" o solo las seleccionadas. Cableado desde `LexiconToolsModal` → `ModalManager`;
`useLexicon` expone `updateActiveLexiconEntries` para el merge. Tests: `lexiconCompareFile.test.ts`
(7) y `lexiconCompareModal.test.tsx` (5). Validaciones: typecheck 0, lint OK, build OK, vitest
534/534 (60 archivos), audit:orphans 13. Commit `db9587d`.

**[x] v3.14 FASE NAV — paso rápido Workbench ↔ Léxico (2026-11-20).** `LexiconTable` y
`WorkbenchTab` quedan siempre montados (se ocultan con `hidden` + `aria-hidden`) y un botón
"Ir al Léxico" / "Ir al Workbench" alterna entre ellos sin perder el borrador del `EntryEditor`
ni el término de búsqueda. E2E `tests-gui/workbench-lexicon-jump.spec.ts`. Validaciones:
typecheck 0, lint OK, build OK, vitest 537/537 (60 archivos), audit:orphans 13, `test:gui` 8/8.
Commit `719a33c`.

**[x] v3.14 FASE FX — extracción fonológica del léxico (2026-11-20).** Botón "Extraer del
léxico" en `GrammarPhonologyPanel`: infiere consonantes, vocales, estructuras silábicas, clusters y
`maxConsonantClusters` de las formas superficiales del léxico activo y los fusiona con la fonología
actual por unión de conjuntos (reintentar NO duplica). Nuevo modelo puro
`src/utils/phonologyExtraction.ts` (con evidencia por frecuencia) y helpers exportados desde
`services/grammar/phonology.ts` (`segmentWordGraphemes`, `syllabifyGraphemes`,
`syllableStructureOf`). Tests: `phonologyExtraction.test.ts` (15) y
`grammarPhonologyPanel.test.tsx` (3). Validaciones: typecheck 0, lint OK, build OK, vitest
554/554 (62 archivos), audit:orphans 13, smoke runtime web con 0 errores de consola y extracción
doble sin duplicados. Commit `094eee9`.

**[x] v3.14 FASE MY — extracción morfológica con evidencia por regla (2026-11-20).** Botón
"Extraer del léxico" en `GrammarMorphologyPanel`: infiere afijos de los pares `Raíz` → `Léxema`
con umbral por frecuencia y fusiona por `affixInventoryKey` (reintentar NO duplica). Cada afijo
inferido lleva `evidence` (pares base → forma, hasta 5) y se muestra en la UI. Nuevo modelo puro
`src/utils/morphologyExtraction.ts` + `GrammarAffix.evidence?` y `MorphologyPairEvidence`/
`MorphologyRuleEvidence` en `src/types.ts`. Tests: `morphologyExtraction.test.ts` y
`grammarMorphologyPanel.test.tsx`. Validaciones: typecheck 0, lint OK, build OK, vitest 573/573
(64 archivos), audit:orphans 13. Commit `a5f5c3a`.

**[x] v3.14 FASE FLU — léxico/gramática primero, sin modal fonológico (2026-11-20).** El checklist
demo ítem 8 pedía que un proyecto nuevo "empiece por léxico, no por fonología". Se eliminó el
auto-open de `GrammarWizard` con manifiesto "first run" (antes el asistente exigía elegir un perfil
con fonología antes de existir entradas) y se sustituyó por un banner NO bloqueante en
`GrammarOverview` (`isFirstRun`/`onOpenWizard`) que explica que la fonología/morfología se extraen
del léxico y ofrece el asistente como acción opcional; el header del tab ya tenía su propio botón.
Tests: `grammarOverview.test.tsx` (4). Validaciones: typecheck 0, lint OK, build OK, vitest 577/577
(65 archivos), audit:orphans 13, `npm run test:gui` 8/8. Commit `9921103`.

**[ ] v3.14 FASE D — checklist demo (lo ejecuta el usuario, NO el agente).** 8 ítems en
`docs/gauntlets/GAUNTLET_v3.14.md` (MD/TXT en Settings, exportable legible, diff/merge, extracción
de fonología y morfología, salto Workbench↔Léxico, arranque por léxico). Pendiente: `git push` + CI
con número de run (requiere autorización).

**[x] CLN — frente siguiente del God Component (P1).** Resuelto en dos pasadas: el bloque de
bienvenida + wizard salio a `AppWelcomeLayer` (`267a27e`) y el modelo de completitud del lexico +
limpieza de estado muerto (`3b85470`). `App.tsx`: 762 a 746 lineas.

**[x] CLN — higiene de código muerto y puerta de calidad (2026-11-20).** Cerrado el árbol de
trabajo sucio: `tests-gui/flow.spec.ts` arrastraba un `type Page` sin uso y `App.tsx` conservaba
el estado `showHomePanel` (declarado en el rediseño del dashboard, nunca consumido; ni el valor
ni el setter se referencian en `src/`). Además, el CI no ejecutaba `npm run lint` pese a que el
Bloque G2 lo exige como puerta de calidad; ahora el workflow lo corre entre typecheck y vitest.
Validaciones: typecheck 0, lint OK, build OK, vitest 503/503 (55 archivos), audit:orphans 13,
smoke runtime web con 0 errores de consola. Commits `be22301` y `a03e57a`.

**[x] CLN — el Sound Change Workbench persiste el lote en el léxico (2026-11-20).** El botón
"Aplicar al léxico" ejecutaba las reglas sobre un snapshot interno y descartaba el resultado:
`onApplyBatch` era opcional y `ToolsTab` no lo cableaba (la prop no existía en `ToolsTabProps`).
Ahora es requerida de punta a punta, `useAppHandlers.handleApplySoundChangeBatch` persiste las
entradas en el léxico activo vía `updateActiveLexicon` (marca dirty) y notifica el conteo. Nuevo
E2E `tests-gui/sound-change.spec.ts` (crear léxico → registrar `pata` → previsualizar `phada` →
aplicar → el lexema transformado aparece en la tabla). Validaciones: typecheck 0, lint OK, vitest
503/503, audit:orphans 13, `test:gui` 7/7. Ojo: el importador es un chunk lazy de 348 kB y con 4
workers su aparición supera los 10s por defecto; el spec ya usa `timeout: 30000`.

**[x] CLN — E2E del importador de gramática + notificaciones reales (2026-11-20).** El spec
`grammar-import.spec.ts` (trabajo cortado de una sesión previa) fallaba en el toast de guardado:
`GrammarTabModals.tsx` pasó `showNotification={() => {}}` al importador, un no-op que tragaba
éxito/errores/"análisis completado". Se propagó la `showNotification` real de `App` → `GrammarTab`
→ `GrammarTabModals` → `GrammarImporterModal` (`d10e3e6`); `createLexiconFromSelector` pasó a
`tests-gui/helpers.ts` y el nuevo spec cubre crear léxico → importador → analizar offline → SOV →
guardar (`8c4fc07`). Validaciones: typecheck 0, lint OK, vitest 503/503, audit:orphans 13,
test:gui 6/6. Ojo: con Vite frío los specs pueden dar timeout de 60s en el lazy chunk; con el
servidor caliente son 6/6.

**[x] CLN — suite E2E Playwright en verde (2026-11-20).** El wizard de onboarding
(`FirstRunWizard`, overlay `fixed inset-0 z-[100]`) dejó al arranque de la app distinto al que
asumían los specs: `palette-drag.spec.ts` tenía un `enterDashboard` local que no lo descartaba y el
overlay interceptaba los clics; `smoke.spec.ts` resolvía "Crear Nuevo Léxico" a dos botones; y
`flow.spec.ts` creaba el léxico por una vía inexistente (el selector de léxico abre un inline cuyo
`onCreate` es `handleCreateNewLexicon`, que a su vez abre el modal). Nuevo helper único en
`tests-gui/helpers.ts` (`enterWelcome`/`dismissProjectBootstrap`/`enterDashboard`/`sidebarButton`)
y los tres specs alineados. `npm run test:gui` 5/5. Commit `bfc6018`.

**[x] CLN — el objeto del preview ya no repite al sujeto (2026-11-19).** `getDefaultPreviewEntries`
(`src/utils/grammarPreview.ts`) resolvía el objeto con `entry.ID !== byId(preview?.objectEntryId)?.ID`;
como `preview.objectEntryId` está vacío en el flujo por defecto, `byId(...)` devolvía `undefined` y
la comparación era siempre `true`: el objeto de la cláusula quedaba igual al sujeto (el fallback
`lexicon[2]` confirmaba la intención). Ahora el sujeto y el verbo se resuelven una sola vez y el
objeto excluye ambas entradas, con fallback a la primera entrada libre. Tests nuevos:
`src/utils/__tests__/grammarPreview.test.ts` (15). Validaciones: typecheck 0, lint OK, build OK,
vitest 445/445 (50 archivos), audit:orphans 20.

**[x] CLN — el schema Zod de `preview` conserva las entradas fijadas (2026-11-19).**
`GrammarManifestSchema` (`src/services/normalize.ts:92`) definía `preview` como
`z.object({ useLexiconAffixes })` y Zod descartaba las claves desconocidas:
`subjectEntryId`/`verbEntryId`/`objectEntryId`, que escribe `GrammarSyntaxPanel.tsx:167` vía
`onUpdatePreview`, se perdían al recargar el lexicón (`useLexicon.ts:120` normaliza el manifiesto).
Ahora el schema los declara como `z.string().optional()` y `normalizePreview.test.ts` (4) cubre la
preservación y el round-trip por `normalizeLexiconData`. Validaciones: typecheck 0, lint OK, build OK,
vitest 449/449 (51 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `EntryEditor.tsx` (P1, 2026-11-19).** Era el último God
Component grande pendiente. Nuevo `src/utils/entryEditorModel.ts` con tipos (`GenerationModeOption`,
`EntryEditorFormData`, `EntryBaseData`, `AiEntryResult`, `EntryEditorInitialData`, `InitialFormState`,
`EntryEditorActionState`, `EntryEditorFormPayload`), constantes (`generationModeOptions`,
`EMPTY_FORM_DATA`) y lógica pura (`isEntryComplete`, `getActiveModeDescription`,
`findDuplicateSignificados`/`findDuplicateRaices`/`findDuplicateLexemas`, `splitLexemas`,
`resolveNewCategory`, `pickNormalizedField`, `mapAiEntryResult`, `buildEntryBaseData`,
`toggleGenerationMode`, `isActionDisabled`, `isAiButtonDisabled`, `buildInitialFormState`,
`getErrorMessage`). `EntryEditor.tsx` quedó en 396 líneas como orquestador de estado UI + render; se
eliminaron los props muertos `findDuplicateSignificados`/`onDuplicateFound` y el estado muerto
`duplicateEntries`. Tests nuevos: `entryEditorModel.test.ts` (25). Validaciones: typecheck 0, lint OK,
build OK, vitest 474/474 (52 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `LexiconTable.tsx` (693 líneas, 2026-11-19).** Último
componente de tabla grande: mezclaba filtrado/ordenamiento/búsqueda, selección múltiple, paginación,
formato de afijos y edición en línea con render. Nuevo `src/utils/lexiconTableModel.ts` con
constantes (`ITEMS_PER_PAGE`, `DEFAULT_VISIBLE_COLUMNS`, `INCOMPLETE_CATEGORY_CANONICAL`,
`CATEGORY_PALETTE`), lógica pura (`normalizeText`, `isEntryIncomplete`, `getCategoryColor`,
`getUniqueCategories`, `filterLexiconData`, `getTotalPages`, `paginateEntries`,
`formatLexemeDisplay`, `splitCommaSeparated`, `applyEditFormChange`) y el tipo
`LexiconFilterOptions`. `LexiconTable.tsx` quedó en 603 líneas como orquestador de estado UI +
render y re-exporta los símbolos del modelo; el cast `as keyof Omit<LexiconEntry, ...>` fue
reemplazado por ramas tipadas. Tests nuevos: `lexiconTableModel.test.ts` (20). Validaciones:
typecheck 0, lint OK, build OK, vitest 494/494 (53 archivos), audit:orphans 20. Cierra el P1 de God
Components.

**[x] CLN — validación runtime web (2026-11-20).** La suite Playwright (`npm run test:gui`) quedó
5/5 en verde tras alinear los tres specs al arranque real (wizard de onboarding → bienvenida → capa
de ubicación de proyecto). `flow.spec.ts` cubre el flujo completo con un léxico creado: crear
léxico → registrar `bask/boskel` → buscarlo en FTS → glosarlo (`SUSTANTIVO`), sin errores de
consola. Commit `bfc6018`. Pendiente: la demo `npm run tauri dev` (GUI nativa) y el push + CI.

**[x] CLN — extraer el modelo puro de `SyntaxCanvas.tsx` (P1, 2026-11-19).** El componente
(484 líneas) mezclaba dominio y render. Nuevo `src/utils/syntaxCanvasModel.ts` con tipos
(`NodeBounds`, `NodeBoundsMap`, `ConnectionPath`, re-export de `NodeType`/`SyntaxConnection`/
`SyntaxNode`), constantes (`MIN_ZOOM`, `MAX_ZOOM`, `ZOOM_STEP`, `ZOOM_WHEEL_IN`,
`ZOOM_WHEEL_OUT`, `DEFAULT_CHILD_NODE`), operadores de árbol (`uid`, `updateNodeDeep`,
`removeNodeDeep`, `addChildToNode`, `findNodeDeep`, `findAllNodes`), factories (`createNode`,
`createChildNode`, `createConnection`), cámara (`clampZoom`, `zoomStep`, `zoomByWheel`,
`toCanvasPoint`, `toNodeBounds`) y geometría de flechas (`buildConnectionPath`). `SyntaxCanvas.tsx`
quedó en 459 líneas como orquestador de estado UI + render y re-exporta los símbolos públicos.
Tests nuevos: `syntaxCanvasModel.test.ts` (18). Validaciones: typecheck 0, lint OK,
build OK, vitest 430/430 (49 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `GrammarTab.tsx` (P1, 2026-11-19).** El componente
(484 líneas) mezclaba dominio y render. Nuevo `src/utils/grammarTabModel.ts` con tipos
(`GrammarModule`, `SyntaxSubTab`, `ProgressMetric`, `GrammarProgress`, `GrammarPreview`),
constantes (`DEFAULT_GRAMMAR_MODULE`, `DEFAULT_SYNTAX_SUB_TAB`), `isFirstRunManifest`,
`calculateGrammarProgress`, factories (`createSyntacticRole`, `createStrategy`, `createAffix`),
`buildLexiconAffixes`/`withLexiconAffixes`, `buildClauseParticipants`/`buildClausePreview`
(unifica el array de participantes que antes duplicaban el preview y el `useEffect` del AST
editable), `mergeFlexibleGrammar`, `mergePreviewConfig` y `withLastUpdated`. `GrammarTab.tsx`
quedó en 350 líneas como orquestador de estado UI + render y re-exporta `GrammarModule`/
`SyntaxSubTab`. Tests nuevos: `grammarTabModel.test.ts` (18). Validaciones: typecheck 0, lint OK,
build OK, vitest 412/412 (48 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `CollectionsManager.tsx` (P1, 2026-11-18).** El componente
(623 líneas) mezclaba dominio y render. Nuevo `src/utils/collectionsManagerModel.ts` con tipos
(`Collection`, `CollectionColumn`, `CollectionCustomCells`, `CollectionTemplate`), constantes
(`ACTIVE_LEXICON_STORAGE_KEY`, `COLLECTIONS_STORAGE_PREFIX`, `COLLECTION_SHEET_NAME`,
`EXCEL_SYSTEM_KEYS`, `COLLECTION_TEMPLATES`), persistencia (`readStoredCollections`/
`writeStoredCollections`/`parseStoredCollections` con type guard `isCollectionLike`), operaciones
de colección (`createCollection`, `collectionFromTemplate`, `toggleEntryInCollection`,
`setCollectionCell`, `addDraftToCollection`, `removeDraftFromCollection`, `addColumnToCollection`,
`renameColumnInCollection`), búsqueda (`normalizeText`) y Excel (`buildCollectionExportData`,
`buildExcelExportRows`, `buildExcelImportPlan`). `CollectionsManager.tsx` quedó en 354 líneas como
orquestador de estado UI + render; `CollectionsPanel.tsx` y `CollectionsSidebar.tsx` importan los
tipos del modelo (antes duplicados en tres archivos). Tests nuevos: `collectionsManagerModel.test.ts`
(16). Validaciones: typecheck 0, lint OK, build OK, vitest 394/394 (47 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `GraphCanvas.tsx` (P1, 2026-11-18).** El componente
(975 líneas) mezclaba dominio y render. Nuevo `src/utils/graphCanvasModel.ts` con tipos
(`LevelId`, `NodePort`, `ModuleNodeType`, `GraphNode`, `GraphEdge`, `PragmaticEngineState`,
`NodeCallbacks`), grafos de nivel (`ROOT_NODE_ID`/`ROOT_NODES`/`ROOT_EDGES`, `GRAMMAR_NODES`/`EDGES`,
`LEXICON_NODES`/`EDGES`, `DYNAMIC_NODE_PORTS`), presentación (`STATUS_COLORS`, `STATUS_DOT`,
`MODULE_LABELS`) y utilidades (`grammarNodeType`, `toRfNodes`, `withStats`, `toRfEdges`,
`safeShortId`). `GraphCanvas.tsx` quedó en 831 líneas como orquestador de estado UI + render y
re-exporta los símbolos públicos; `ModulePalette.tsx` ahora importa `ModuleNodeType` del modelo
(antes estaba duplicado). Validaciones: typecheck 0, lint OK, build OK, vitest 378/378
(46 archivos), audit:orphans 20.

**[x] CLN — extraer el modelo puro de `SyntaxFlowline.tsx` (P1, 2026-11-18).** El componente
(992 líneas) mezclaba dominio y render. Nuevo `src/utils/syntaxFlowlineModel.ts` con tipos
(`PinValue`, `PinDef`, `FlowlineBlock`, `DefaultBlockDef`), constantes (`STORAGE_KEY`,
`BLOCK_ICONS`/`BLOCK_COLORS`, `ROLE_TO_*`, `DEFAULT_BLOCK_DEFS`, `ORDER_BLOCK_MAP`,
`FALLBACK_OPTIONS`), `buildBlocksFromManifest`/`extractMorphologicalProperties`/`getMorphoOptions`,
persistencia (`saveState`/`loadState` con type guard `isSavedBlockState` en lugar de `any`),
`shuffle` y `handleDropOutside`. `SyntaxFlowline.tsx` quedó en 630 líneas y re-exporta los
helpers para no tocar los tests. Validaciones: typecheck 0, lint OK, build OK, vitest 378/378
(46 archivos), audit:orphans 20.

**[x] CLN — extraer `DashboardTab` de `App.tsx` (P1, 2026-11-18).** El tab `dashboard` era el último
bloque inline grande del God Component (~70 líneas de JSX + dos closures de navegación que
duplicaban la lista de sub-módulos de gramática). Nuevo `src/components/DashboardTab.tsx` monta
`LanguageHomeCanvas` y centraliza el enrutado módulo → tab; `App.tsx` aporta `handleOpenGrammarModule`
y el objeto `stats` ya calculado. `GRAMMAR_SUB_MODULES` quedó definido una sola vez y el
`moduleId as any` pasó a `moduleId as AppTabId`. Validaciones: typecheck 0, lint OK, build OK,
vitest 378/378 (46 archivos), audit:orphans 20.

**[x] CLN — métricas vivas del dashboard sin `NaN` (2026-11-18).** El `stats` de
`LanguageHomeCanvas` y el `rulesCount` pragmático leían campos inexistentes del manifiesto
(`morphology.rules`, `syntax.rules`, `categories`, `phonology.consonants/rules`) que Zod descarta,
produciendo `NaN` visible y un contador siempre en 0. Nuevo `src/utils/grammarMetrics.ts` como fuente
única; `App.tsx` lo consume y se eliminaron los casts `as any` del bloque. Validaciones: typecheck 0,
lint OK, build OK, vitest 378/378 (46 archivos).

**[x] CLN — canvas de sintaxis cableado (B1, 2026-11-18).** `GrammarSyntaxPanel` declaraba el
subtab `canvas` (y era el por defecto) pero no renderizaba nada: no había botón y `SyntaxCanvas.tsx`
estaba huérfano. Ahora el subtab monta `SyntaxCanvas` con `manifest.syntaxCanvas` (fallback vacío),
`onChange` persiste vía `onUpdateManifest`, y recibe `conlangName`/`aiAvailable` de `GrammarTab`.
Validaciones: typecheck 0, lint OK, build OK, vitest 374/374, audit:orphans 20. Pendiente: demo
runtime (`npm run tauri dev`) para validar pointer events, zoom y modales.

**[x] CLN — bug de UI: `isAppLoaded` / `hasLocalData` / `showHomePanel` nunca se setean (B0, 2026-11-18).**
`AppProjectBootstrapLayer` retornaba `null` siempre. Cableado el arranque: `loadSessionCache()` hidrata
`projectPath`/`sessionCacheData`, `listLexiconNames()` alimenta `hasLocalData`, y `setIsAppLoaded(true)`
se setea recién tras ese load; sin `projectPath` y sin descarte previo se ofrece la ubicación del `.loxar`.
El descarte ahora persiste (`SessionCache.bootstrapDismissed`). `showHomePanel` sigue sin uso (estado
muerto declarado, no bloqueante). Test nuevo: `appProjectBootstrapLayer.test.tsx` (5 tests).

**[x] CLN — estado presentacional derivado a `useAppDerivedState` (P1, 2026-11-22).** Los cuatro
`useMemo` inline del cuerpo de `App.tsx` (`grammarMetrics`, `pragmaticEngine`, `completionStats`,
`entryBeingEdited`) salieron a `src/utils/appDerivedState.ts` (`deriveAppState`,
`buildPragmaticEngineSummary`, tipo `PragmaticEngineSummary`) y `src/hooks/useAppDerivedState.ts`.
El resumen pragmático es un subconjunto presentacional, no `PragmaticEngineState`; `typologyLabel`
sigue derivándose de `morphologyToTypologyProfile` y `rulesCount` reutiliza `getGrammarMetrics`.
`App.tsx` quedó en 672 líneas. Tests nuevos: `appDerivedState.test.ts` (10) y
`useAppDerivedState.test.tsx` (4). Validaciones: typecheck 0, lint OK, build OK, vitest 770/770
(91 archivos), audit:orphans 13, `npm run test:gui` 8/8 (1 worker, dev server caliente).
Commit `f536f27`.

**[x] CLN — empujar el trabajo local y cerrar CI (2026-11-26).**
Sin commits locales sin publicar (`git rev-list --count origin/master..master` = 0). Último push
`d6e653d..0d6f443`; CI run `45816750895` attempt 1 `success` (head `0d6f443`). El requisito de
push + CI de la Fase J del GAUNTLET v3.12 queda satisfecho; su demo sigue pendiente del usuario.

**[ ] CLN — decidir destino de los 13 huérfanos de `src/`.** Inventario reproducible con
`npm run audit:orphans` (creado en `aeea62a`; baseline después de `e26145c`). Ya borrados en
`e26145c`: 7 triviales sin uso. Quedan 13: 8 features completas nunca montadas (`InflectionModal`,
`InflectionView`, `WritingWorkshop`, `CategoryManagerModal`, `LexiconAuditPanel`,
`CompletionDashboard`, `GrammarGuidedTour`, `AiStatusIndicator`, `Button`, `TabButton` son los
candidatos de producto), `strategyBridge`/`typologyProfile` (con tests propios, no borrar sin
re-cablear), `jsonWorker` (implementado, no cableable por CSP de Tauri). Ver checkpoint en
`docs/continuity/TASKS.md`.

**[x] CLN — higiene de release (2026-11-13, 2da pasada).** Creado `LICENSE` (MIT) y corregido el
contador de tests del `README.md` (122 → 369/369, verificado con `npx vitest run`). Pendiente de
decisión de usuario: FASE L de `GAUNTLET_CLN.md` (borrado de `.zcode/`, `.claude/` y
`_ARTIFACTS_NO_GIT/` del disco local — requiere decidir qué conservar) y los 17 huérfanos de `src/`.

**[x] CLN — deuda huérfana (2026-11-13).** Borrados 6 archivos sin importadores (`NeographyModal`,
`GrammarManagerModal`, 4 stubs de 0 bytes). Validaciones en verde. Pendiente de decisión: 17 huérfanos
más (ver checkpoint en `docs/continuity/TASKS.md`).

**[x] Gauntlet v3.12 Fase J (commit `ee2a505`).** J1 botón "Configurar IA", J2 cancelar real, J3
`ImportJobBanner`, J4 tests. Pendiente: `git push` + CI verde con número de run (el push automático
está deshabilitado por el skill `loxar-progress-supervisor`), y la demo runtime del gauntlet
(checklist en `docs/gauntlets/GAUNTLET_v3.12.md`).

**[x] P0 — Higiene pre-release (ver `docs/AUDIT_REPORT.md`).** Completada: deps muertas eliminadas, archivos duplicados/sueltos borrados, `.gitignore` actualizado, `SESSION_CACHE.json` refrescado. Validaciones estáticas en verde.

**[ ] P1 — Auditoría de arquitectura.** Refactors estructurales pendientes:
- [x] Renombrar `window.electronAPI` → `window.loxarBridge` y matar stubs Gemini muertos.
- [x] Extraer widget bridge de `App.tsx` a `src/hooks/useWidgetBridge.ts` (P1-2).
- [x] Extraer work queue de `App.tsx` a `src/hooks/useWorkQueue.ts` (P1-2b).
- [x] Extraer handlers de IA/sugerencias de `App.tsx` a `src/hooks/useAiHandlers.ts` (P1-2c).
- [x] Extraer project operations de `App.tsx` a `src/hooks/useProjectOperations.ts` (P1-2d).
- [x] Extraer bootstrap/modal/app handlers de `App.tsx` a `src/hooks/useAppHandlers.ts` (P1-2e).
- [x] Migrar tests legacy a Vitest. Suite actual: 122/122 tests unitarios/integración en Vitest; `jest` eliminado de `package.json`; solo queda `tests-gui/smoke.spec.ts` (Playwright) como suite GUI separada.
- [ ] **Descomponer `App.tsx` (God Component) y los 4 componentes gigantes.**
  - Estado: P1-2f revertido; se avanza por secciones pequeñas sin reintentar `useProjectShell`.
  - Extraído de `App.tsx`: `ToastContainer`, `OfflineBanner`, `AmbientLights`,
    `ProjectBootstrapBanner`, `AppToolbar`, `AppBatchToolbar`, `TabButton`, `DashboardTab`.
  - Extraído de `EntryEditor`: `SignificadoTagsInput`, `EntryDuplicateWarning`, `EntryEditorAiActions`,
    `EntryEditorCompleteModeNav`, `EntryEditorHeader`, `EntryEditorAiBanner`, `EntryEditorIpaToggle`.
  - Extraído de `CollectionsManager`: `ParadigmCell`.
  - Extraído de `GrammarTab`: helpers de preview movidos a `src/utils/grammarPreview.ts`,
    `GrammarOverview`, `GrammarPhonologyPanel`, `GrammarTypologyPanel`, `GrammarNotesPanel`,
    `GrammarStrategiesPanel`, `GrammarMorphologyPanel`, `GrammarRolesPanel`, `GrammarSyntaxPanel`,
    `GrammarModuleSidebar`, `GrammarTabHeader` y `GrammarTabModals`.
  - Próximo paso real: `LexiconTable` (693); `EntryEditor` (494 → 396), `GrammarTab` (484) y
    `SyntaxCanvas` (484) ya fueron extraídos a `src/utils/entryEditorModel.ts`,
    `src/utils/grammarTabModel.ts` y `src/utils/syntaxCanvasModel.ts`; `GraphCanvas.tsx` y
    `CollectionsManager.tsx` ya fueron extraídos a `src/utils/graphCanvasModel.ts` y
    `src/utils/collectionsManagerModel.ts`.

**[x] Ampliación del importador de gramática a texto libre multilingüe (2026-08-14).** Completado:
- `textParser.ts` ahora reconoce encabezados libres con `:` en inglés, español, esperanto y japonés/CJK.
- `parseCategorySection` extrae formas standalone (`-k`, `-s`, etc.) cuando no hay estructura `X por -Y`.
- `parseStrategies` detecta partículas genéricas del tipo `marker (contexto)`.
- `diverseGrammars.test.ts` pasa con score >= 80 para 5 casos diversos.
- Suite grammar: 122/122 tests pasando.

**[ ] Validación GUI automatizada (harness listo, pendiente 1er run con autorización).** Se creó
`tests-gui/` (Playwright, modo web headless) + `npm run test:gui`. El agente puede detectar crashes
silenciosos / regresiones visuales sin que el usuario pegue screenshots. El PRIMER run requiere
`npx playwright install chromium` (descarga one-time) y consume CPU; por eso es **notificado y opt-in**
(SOP §9), NO parte del ciclo horario. Los diálogos nativos de Tauri (Guardar/Abrir `.loxar`) no se
automatizan acá.

---
