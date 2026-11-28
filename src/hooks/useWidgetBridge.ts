import { useEffect, useCallback } from 'react';
import { listen, emit } from '@tauri-apps/api/event';
import type { LexiconEntry } from '../types';
import type { InflectedParadigmResult } from '../services/inflectionService';
import {
  parseWidgetAddWord,
  parseWidgetInflection,
  isWidgetSearchTerm,
  isWidgetLexiconEntry,
} from '../utils/widgetBridgeModel';

/** True only when running inside the Tauri desktop runtime. */
const isTauri = (): boolean =>
  typeof window !== 'undefined' &&
  ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

export interface WidgetBridge {
  openWidget: () => void;
  sendInflectionResult: (results: unknown[]) => void;
  sendSearchResult: (result: unknown) => void;
  sendLexiconData: (data: {
    entries: unknown[];
    inflectionProfile: unknown;
    metadata: unknown;
  }) => void;
}

export interface UseWidgetBridgeOptions {
  onAddWord: (word: string) => void;
  onAddInflection: (payload: {
    word: string;
    originalMeaning: string;
    formName: string;
  }) => void;
  onSearch: (term: string) => LexiconEntry | null;
  onInflectRequest: (entry: LexiconEntry) => InflectedParadigmResult[];
  openWidget: () => void;
}

export function useWidgetBridge(options: UseWidgetBridgeOptions): WidgetBridge {
  const { onAddWord, onAddInflection, onSearch, onInflectRequest, openWidget } = options;

  useEffect(() => {
    let unlistenAddWord: (() => void) | undefined;
    let unlistenAddInflection: (() => void) | undefined;
    let unlistenSearch: (() => void) | undefined;
    let unlistenInflect: (() => void) | undefined;

    const setupListeners = async () => {
      if (!isTauri()) return; // Guard: @tauri-apps/api/event crashes in browser mode
      unlistenAddWord = await listen('widget:request-add-word', (event: { payload: unknown }) => {
        const word = parseWidgetAddWord(event.payload);
        if (word === null) {
          console.error('Widget: payload de palabra vacío o inválido.');
          return;
        }
        onAddWord(word);
      });

      unlistenAddInflection = await listen(
        'widget:request-add-inflection',
        (event: { payload: unknown }) => {
          const payload = parseWidgetInflection(event.payload);
          if (payload === null) {
            console.error('Widget: payload de flexión incompleto o inválido.');
            return;
          }
          onAddInflection(payload);
        }
      );

      unlistenSearch = await listen('widget:search', async (event: { payload: unknown }) => {
        let result: unknown = null;
        if (!isWidgetSearchTerm(event.payload)) {
          console.error('Widget: término de búsqueda inválido.');
        } else {
          try {
            result = await onSearch(event.payload);
          } catch (error) {
            console.error('Widget: falló la búsqueda.', error);
          }
        }
        // Responder siempre: sin esta respuesta el widget queda esperando.
        await sendSearchResult(result);
      });

      unlistenInflect = await listen('main:inflect-request', async (event: { payload: unknown }) => {
        let results: unknown[] = [];
        if (!isWidgetLexiconEntry(event.payload)) {
          console.error('Widget: entrada para flexionar inválida.');
        } else {
          try {
            results = await onInflectRequest(event.payload);
          } catch (error) {
            console.error('Widget: falló la flexión.', error);
          }
        }
        await sendInflectionResult(results);
      });
    };

    setupListeners().catch((error) => {
      console.error('Widget: no se pudieron registrar los listeners.', error);
    });

    return () => {
      unlistenAddWord?.();
      unlistenAddInflection?.();
      unlistenSearch?.();
      unlistenInflect?.();
    };
  }, [onAddWord, onAddInflection, onSearch, onInflectRequest]);

  const emitSafely = useCallback((event: string, payload: unknown) => {
    emit(event, payload).catch((error) => {
      console.error(`Widget: no se pudo emitir ${event}.`, error);
    });
  }, []);

  const sendInflectionResult = useCallback((results: unknown[]) => {
    if (!isTauri()) return; // Guard: no-op in browser
    emitSafely('main:inflect-result', results);
  }, [emitSafely]);

  const sendSearchResult = useCallback((result: unknown) => {
    if (!isTauri()) return; // Guard: no-op in browser
    emitSafely('widget:search-result', result);
  }, [emitSafely]);

  const sendLexiconData = useCallback(
    (data: {
      entries: unknown[];
      inflectionProfile: unknown;
      metadata: unknown;
    }) => {
      if (!isTauri()) return; // Guard: no-op in browser
      emitSafely('widget:lexicon-data', data);
    },
    [emitSafely]
  );

  return {
    openWidget,
    sendInflectionResult,
    sendSearchResult,
    sendLexiconData,
  };
}
