/**
 * useFirstRunWizard.persistence — el wizard no se cierra ni anuncia fabricated
 * success cuando falla la escritura de su flag o de la carpeta de datos.
 *
 * Environment: jsdom (el hook monta un Probe con createRoot).
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import { useFirstRunWizard, type UseFirstRunWizardResult } from '../useFirstRunWizard';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', { url: 'http://localhost' });
globalThis.document = dom.window.document;
globalThis.window = dom.window as unknown as Window;
const storage = dom.window.localStorage;
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

const FLAG_KEY = 'loxar_onboarding_v1_done';
const FOLDER_KEY = 'loxar_data_folder_v1';
const FAILURE = 'cuota llena';

let latest: UseFirstRunWizardResult | null = null;

const Probe = () => {
    latest = useFirstRunWizard();
    return null;
};

const mounts: Array<{ root: Root; container: HTMLDivElement }> = [];

const renderProbe = (): void => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    mounts.push({ root, container });
    act(() => {
        root.render(<Probe />);
    });
};

const failWritesTo = (key: string): void => {
    const proto = Object.getPrototypeOf(storage) as Storage;
    const originalSetItem = proto.setItem;
    vi.spyOn(proto, 'setItem').mockImplementation(function (this: Storage, writtenKey: string, value: string) {
        if (writtenKey === key) throw new Error(FAILURE);
        originalSetItem.call(this, writtenKey, value);
    });
};

beforeEach(() => {
    storage.clear();
    latest = null;
});

afterEach(() => {
    while (mounts.length > 0) {
        const { root, container } = mounts.pop()!;
        act(() => {
            root.unmount();
        });
        if (container.parentNode) container.parentNode.removeChild(container);
    }
    vi.restoreAllMocks();
    storage.clear();
});

describe('useFirstRunWizard — persistencia del primer arranque', () => {
    it('completeWizard no cierra el wizard si falla el flag y explica el motivo', () => {
        failWritesTo(FLAG_KEY);
        renderProbe();
        expect(latest!.showWizard).toBe(true);

        act(() => {
            latest!.completeWizard();
        });

        expect(latest!.showWizard).toBe(true);
        expect(latest!.persistError).toContain(FAILURE);
        expect(storage.getItem(FLAG_KEY)).toBeNull();
    });

    it('skipWizard no cierra el wizard si falla el flag', () => {
        failWritesTo(FLAG_KEY);
        renderProbe();

        act(() => {
            latest!.skipWizard();
        });

        expect(latest!.showWizard).toBe(true);
        expect(latest!.persistError).toContain(FAILURE);
    });

    it('setHasShownWizard(false) no cierra el wizard si falla el flag', () => {
        failWritesTo(FLAG_KEY);
        renderProbe();

        act(() => {
            latest!.setHasShownWizard(false);
        });

        expect(latest!.showWizard).toBe(true);
        expect(latest!.persistError).toContain(FAILURE);
    });

    it('updateDataFolder no muestra una carpeta que no se pudo persistir', () => {
        failWritesTo(FOLDER_KEY);
        renderProbe();

        act(() => {
            latest!.updateDataFolder('/ruta/que/falla');
        });

        expect(latest!.dataFolder).toBeNull();
        expect(latest!.persistError).toContain(FAILURE);
        expect(storage.getItem(FOLDER_KEY)).toBeNull();
    });

    it('con escritura correcta persiste la carpeta, cierra el wizard y limpia el aviso', () => {
        renderProbe();

        act(() => {
            latest!.updateDataFolder('/ruta/valida');
        });
        expect(latest!.dataFolder).toBe('/ruta/valida');
        expect(storage.getItem(FOLDER_KEY)).toBe('/ruta/valida');

        act(() => {
            latest!.completeWizard();
        });

        expect(latest!.showWizard).toBe(false);
        expect(latest!.persistError).toBeNull();
        expect(storage.getItem(FLAG_KEY)).toBe('true');
    });
});
