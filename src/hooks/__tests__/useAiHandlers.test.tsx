/**
 * useAiHandlers.test.tsx — contrato de `handleGenerateAIFromSuggestion`.
 *
 * Regresión: el botón «Generar con IA» de las sugerencias era visible pero,
 * cuando el proveedor fallaba (sin clave, sin red, cuota), no emitía ningún
 * aviso: `handleAiGenerate` devolvía `null` y el handler terminaba en silencio.
 * Ahora notifica el error, conserva la sugerencia y no navega al workbench.
 *
 * Environment: jsdom manual (mismo patrón que `useTabNavigation.test.tsx`).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import { JSDOM } from 'jsdom';
import { generateRootAndLexeme } from '../../services/geminiService';
import { useAiHandlers, type UseAiHandlersOptions } from '../useAiHandlers';
import type { GenerativeProfile } from '../../types';

vi.mock('../../services/geminiService', () => ({
    generateRootAndLexeme: vi.fn(),
    completeEntry: vi.fn(),
    correctSignificado: vi.fn(),
    normalizeText: vi.fn((value: string) => value),
}));

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Notification = { message: string; type: 'success' | 'error' };

const notifications: Notification[] = [];
const setAiStatusSpy = vi.fn();
const setSuggestionListNameSpy = vi.fn();
const setActiveTabSpy = vi.fn();
const setSuggestionsSpy = vi.fn();
const setInitialDataForAddSpy = vi.fn();
const setEditorModeSpy = vi.fn();
const getLexiconSampleSpy = vi.fn(() => []);
const generateMock = vi.mocked(generateRootAndLexeme);

type AiHandlers = ReturnType<typeof useAiHandlers>;
let latest: AiHandlers | null = null;
const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const buildOptions = (): UseAiHandlersOptions => ({
    activeLexicon: [],
    showNotification: (message, type) => { notifications.push({ message, type }); },
    getLexiconSample: getLexiconSampleSpy,
    generativeProfile: { sampleText: '' } as unknown as GenerativeProfile,
    setAiStatus: setAiStatusSpy,
    setSuggestionListName: setSuggestionListNameSpy,
    setActiveTab: setActiveTabSpy as UseAiHandlersOptions['setActiveTab'],
    setSuggestions: setSuggestionsSpy,
    setInitialDataForAdd: setInitialDataForAddSpy as UseAiHandlersOptions['setInitialDataForAdd'],
    setEditorMode: setEditorModeSpy,
});

const Probe = () => {
    latest = useAiHandlers(buildOptions());
    return <div />;
};

const render = (): void => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounts.push({ root, container });
    act(() => { root.render(<Probe />); });
};

const generateFor = async (): Promise<void> => {
    await act(async () => {
        await latest!.handleGenerateAIFromSuggestion({ Significado: 'casa', Categoría: 'sustantivo' });
    });
};

beforeEach(() => {
    notifications.length = 0;
    generateMock.mockReset();
    setAiStatusSpy.mockClear();
    setSuggestionListNameSpy.mockClear();
    setActiveTabSpy.mockClear();
    setSuggestionsSpy.mockClear();
    setInitialDataForAddSpy.mockClear();
    setEditorModeSpy.mockClear();
    getLexiconSampleSpy.mockClear();
});

afterEach(() => {
    while (mounts.length > 0) {
        const { root, container } = mounts.pop()!;
        act(() => { root.unmount(); });
        if (container.parentNode) container.parentNode.removeChild(container);
    }
    latest = null;
});

describe('handleGenerateAIFromSuggestion', () => {
    it('notifica el error y conserva la sugerencia cuando el proveedor lanza', async () => {
        generateMock.mockRejectedValueOnce(new Error('sin clave de API'));
        render();

        await generateFor();

        expect(setAiStatusSpy).toHaveBeenCalledWith('error');
        expect(notifications).toEqual([
            { message: 'No se pudo generar «casa» con IA. Revisá la configuración del proveedor.', type: 'error' },
        ]);
        expect(setInitialDataForAddSpy).not.toHaveBeenCalled();
        expect(setEditorModeSpy).not.toHaveBeenCalled();
        expect(setActiveTabSpy).not.toHaveBeenCalled();
        expect(setSuggestionsSpy).not.toHaveBeenCalled();
    });

    it('notifica el error cuando el proveedor devuelve null sin lanzar', async () => {
        // El servicio declara un objeto, pero en runtime un proveedor caído
        // puede devolver null; el handler debe defenderse de ese valor.
        generateMock.mockResolvedValueOnce(null as unknown as { raiz: string; lexema: string });
        render();

        await generateFor();

        expect(notifications).toEqual([
            { message: 'No se pudo generar «casa» con IA. Revisá la configuración del proveedor.', type: 'error' },
        ]);
        expect(setActiveTabSpy).not.toHaveBeenCalled();
        expect(setSuggestionsSpy).not.toHaveBeenCalled();
    });

    it('conserva el flujo de éxito: precarga el editor, navega y retira la sugerencia', async () => {
        generateMock.mockResolvedValueOnce({ raiz: 'dom', lexema: 'domus' });
        render();

        await generateFor();

        expect(notifications).toEqual([]);
        expect(setInitialDataForAddSpy).toHaveBeenCalledWith({
            Significado: ['casa'],
            Categoría: 'sustantivo',
            Raíz: 'dom',
            Léxema: ['domus'],
            extraData: { aiGenerated: true },
        });
        expect(setEditorModeSpy).toHaveBeenCalledWith('add');
        expect(setActiveTabSpy).toHaveBeenCalledWith('workbench');
        expect(setSuggestionsSpy).toHaveBeenCalledTimes(1);
    });
});
