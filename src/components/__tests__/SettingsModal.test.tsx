// @vitest-environment jsdom
/**
 * SettingsModal.test.tsx — hidratación del toggle «Tour automático al iniciar».
 *
 * `tourCompleted` es la fuente de verdad persistida: `false` significa que el
 * tour sigue pendiente y debe mostrarse como ACTIVO en el toggle. La corrección
 * cubierta aquí evita que el control mienta sobre el estado real tras recargar.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { AISettings } from '../../services/aiProviderRegistry';

const loadSessionCache = vi.fn();
const saveSessionCache = vi.fn();
const loadAIConfig = vi.fn();

vi.mock('../../services/sessionCache', () => ({
  loadSessionCache: (...args: unknown[]) => loadSessionCache(...args),
  saveSessionCache: (...args: unknown[]) => saveSessionCache(...args),
}));

vi.mock('../../services/geminiService', () => ({
  loadAIConfig: (...args: unknown[]) => loadAIConfig(...args),
}));

vi.mock('../../services/audioService', () => ({
  audioService: { playClick: vi.fn() },
}));

import { createRoot, type Root } from 'react-dom/client';
import { act } from 'react';
import SettingsModal from '../SettingsModal';

Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { value: true, writable: true, configurable: true });

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let container: HTMLDivElement;
let root: Root;
let exportFormatsChange: ReturnType<typeof vi.fn>;
let exportPathChange: ReturnType<typeof vi.fn>;
let getDirectoryPath: ReturnType<typeof vi.fn>;

async function renderModal(cache: Record<string, unknown>): Promise<void> {
  loadSessionCache.mockResolvedValue(cache);
  loadAIConfig.mockResolvedValue({ activeProviderId: '', providers: [] } as AISettings);
  exportFormatsChange = vi.fn();
  exportPathChange = vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <SettingsModal
        open
        onClose={vi.fn()}
        exportFormats={['json']}
        onExportFormatsChange={exportFormatsChange}
        onExportPathChange={exportPathChange}
      />,
    );
    await flush();
  });
}

async function click(element: Element): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    await flush();
  });
}

async function openBehaviorSection(): Promise<void> {
  const button = Array.from(document.querySelectorAll('button'))
    .find((candidate) => candidate.textContent?.trim() === 'Comportamiento');
  if (!button) throw new Error('No se encontró la sección Comportamiento');
  await click(button);
}

async function openBackupSection(): Promise<void> {
  const button = Array.from(document.querySelectorAll('button'))
    .find((candidate) => candidate.textContent?.trim() === 'Backup y exportación');
  if (!button) throw new Error('No se encontró la sección Backup y exportación');
  await click(button);
}

function backupFolderInput(): HTMLInputElement {
  const input = document.querySelector('input[aria-label="Carpeta de backup"]');
  if (!input) throw new Error('No se encontró el campo Carpeta de backup');
  return input as HTMLInputElement;
}

async function setFolderInput(value: string): Promise<void> {
  const input = backupFolderInput();
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  if (!setter) throw new Error('No se pudo definir el setter de value');
  setter.call(input, value);
  input.dispatchEvent(new window.Event('input', { bubbles: true }));
  await flush();
}

function tourToggle(): HTMLButtonElement {
  const label = Array.from(document.querySelectorAll('label'))
    .find((candidate) => candidate.textContent?.includes('Tour automático al iniciar'));
  const button = label?.querySelector('button[aria-pressed]');
  if (!button) throw new Error('No se encontró el toggle Tour automático al iniciar');
  return button as HTMLButtonElement;
}

function saveButton(): HTMLButtonElement {
  const button = Array.from(document.querySelectorAll('button'))
    .find((candidate) => candidate.textContent?.trim() === 'Guardar');
  if (!button) throw new Error('No se encontró el botón Guardar');
  return button as HTMLButtonElement;
}

beforeEach(() => {
  loadSessionCache.mockReset();
  saveSessionCache.mockReset();
  saveSessionCache.mockResolvedValue(undefined);
  loadAIConfig.mockReset();
  getDirectoryPath = vi.fn().mockResolvedValue(null);
  Object.defineProperty(window, 'loxarBridge', {
    configurable: true,
    value: { getDirectoryPath },
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
  delete (window as unknown as { loxarBridge?: unknown }).loxarBridge;
});

describe('SettingsModal: hidratación de tourOnStart desde tourCompleted', () => {
  it('muestra el toggle activo cuando el tour está pendiente (tourCompleted: false)', async () => {
    await renderModal({ tourCompleted: false });
    await openBehaviorSection();
    expect(tourToggle().getAttribute('aria-pressed')).toBe('true');
  });

  it('muestra el toggle apagado cuando el tour ya se completó', async () => {
    await renderModal({ tourCompleted: true });
    await openBehaviorSection();
    expect(tourToggle().getAttribute('aria-pressed')).toBe('false');
  });

  it('conserva el estado por defecto cuando el cache no trae tourCompleted', async () => {
    await renderModal({ activeTab: 'dashboard' });
    await openBehaviorSection();
    expect(tourToggle().getAttribute('aria-pressed')).toBe('false');
  });

  it('apaga el toggle y persiste tourCompleted: true al guardar', async () => {
    await renderModal({ tourCompleted: false });
    await openBehaviorSection();
    expect(tourToggle().getAttribute('aria-pressed')).toBe('true');
    await click(tourToggle());
    expect(tourToggle().getAttribute('aria-pressed')).toBe('false');
    await click(saveButton());
    expect(saveSessionCache).toHaveBeenCalledWith(
      expect.objectContaining({ tourCompleted: true }),
    );
  });
});

describe('SettingsModal: fallo al persistir los ajustes', () => {
  it('muestra el motivo del fallo y no anuncia guardado ni propaga formato/carpeta', async () => {
    saveSessionCache.mockRejectedValueOnce(new Error('Disco lleno'));
    await renderModal({ tourCompleted: false });
    await click(saveButton());

    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Disco lleno');
    expect(document.body.textContent).not.toContain('Guardado');
    expect(exportFormatsChange).not.toHaveBeenCalled();
    expect(exportPathChange).not.toHaveBeenCalled();
  });

  it('limpia el error y sí guarda en un reintento exitoso', async () => {
    saveSessionCache.mockRejectedValueOnce(new Error('Disco lleno'));
    await renderModal({ tourCompleted: false });
    await click(saveButton());
    expect(document.querySelector('[role="alert"]')).not.toBeNull();

    await click(saveButton());
    expect(document.querySelector('[role="alert"]')).toBeNull();
    expect(document.body.textContent).toContain('Guardado');
    expect(saveSessionCache).toHaveBeenCalledTimes(2);
    expect(exportFormatsChange).toHaveBeenCalledTimes(1);
    expect(exportPathChange).toHaveBeenCalledTimes(1);
  });
});

describe('SettingsModal: carpeta y formatos (gauntlet)', () => {
  it('Examinar usa el selector nativo y guarda la carpeta', async () => {
    getDirectoryPath.mockResolvedValue('C:/Backup');
    await renderModal({ tourCompleted: false, backupFolder: '' });
    await openBackupSection();

    const examine = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === 'Examinar');
    if (!examine) throw new Error('No se encontró el botón Examinar');
    await click(examine);

    expect(getDirectoryPath).toHaveBeenCalledTimes(1);
    expect(backupFolderInput().value).toBe('C:/Backup');

    await click(saveButton());
    expect(saveSessionCache).toHaveBeenCalledWith(expect.objectContaining({ exportPath: 'C:/Backup' }));
    expect(exportPathChange).toHaveBeenCalledWith('C:/Backup');
  });

  it('habilitar TXT se refleja en el menú y se persiste', async () => {
    await renderModal({ tourCompleted: false, exportFormats: ['json'] });
    await openBackupSection();

    const txt = Array.from(document.querySelectorAll('button'))
      .find((candidate) => candidate.textContent?.trim() === 'TXT');
    if (!txt) throw new Error('No se encontró el toggle TXT');
    await click(txt);

    expect(exportFormatsChange).toHaveBeenCalledWith(['json', 'txt']);

    await click(saveButton());
    expect(saveSessionCache).toHaveBeenCalledWith(expect.objectContaining({ exportFormats: ['json', 'txt'] }));
    expect(exportFormatsChange).toHaveBeenLastCalledWith(['json', 'txt']);
  });

  it('rechaza rutas relativas con mensaje explícito y no persiste', async () => {
    await renderModal({ tourCompleted: false, exportPath: 'carpeta/relativa' });
    await openBackupSection();
    await click(saveButton());

    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('ruta absoluta');
    expect(saveSessionCache).not.toHaveBeenCalled();
  });

  it('incluye la carpeta y el motivo cuando el write falla', async () => {
    saveSessionCache.mockRejectedValueOnce(new Error('Permission denied'));
    await renderModal({ tourCompleted: false, exportPath: 'C:/Backup' });
    await openBackupSection();
    await click(saveButton());

    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('C:/Backup');
    expect(alert?.textContent).toContain('Permission denied');
    expect(exportFormatsChange).not.toHaveBeenCalled();
  });
});
