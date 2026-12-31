// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const invokeMock = vi.hoisted(() => vi.fn());
const appDataDirMock = vi.hoisted(() => vi.fn());

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: appDataDirMock }));

import { saveSessionCache } from '../sessionCache';

const CACHE_PATH = '/mock/appdata/session-cache.json';

describe('saveSessionCache (Tauri)', () => {
  let files: Map<string, string>;

  beforeEach(() => {
    vi.clearAllMocks();
    files = new Map();
    appDataDirMock.mockResolvedValue('/mock/appdata');
    (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = {};
    invokeMock.mockImplementation(async (command: string, args?: { path?: string; contents?: string }) => {
      if (command === 'plugin:fs|mkdir') return undefined;
      if (command === 'plugin:fs|write_file') {
        files.set(args!.path!, args!.contents!);
        return undefined;
      }
      if (command === 'plugin:fs|read_text_file') {
        const content = files.get(args!.path!);
        if (content === undefined) throw { message: 'File not found' };
        return { data: content };
      }
      throw new Error(`Comando inesperado: ${command}`);
    });
  });

  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  });

  it('crea el directorio, escribe y relee para confirmar', async () => {
    await saveSessionCache({ exportPath: 'C:/Backup', exportFormats: ['json', 'txt'] });

    // El plugin fs espera las opciones anidadas bajo `options`; con
    // `recursive` como argumento suelto Tauri lo descartaba y el mkdir
    // corría sin recursión (reventaba con os error 183 si la carpeta ya
    // existía). Este assert fija el contrato correcto.
    expect(invokeMock).toHaveBeenCalledWith('plugin:fs|mkdir', {
      path: '/mock/appdata',
      options: { recursive: true },
    });
    expect(files.get(CACHE_PATH)).toContain('C:/Backup');
    expect(files.get(CACHE_PATH)).toContain('txt');
  });

  it('guarda con éxito si el directorio ya existe (os error 183)', async () => {
    invokeMock.mockImplementation(async (command: string, args?: { path?: string; contents?: string }) => {
      if (command === 'plugin:fs|mkdir') {
        // El error exacto que veía el usuario en Windows al crear un
        // proyecto nuevo: la carpeta de datos ya existía del arranque previo.
        throw {
          message:
            'failed to create directory at path: /mock/appdata with error: No se puede crear un archivo que ya existe. (os error 183)',
        };
      }
      if (command === 'plugin:fs|write_file') {
        files.set(args!.path!, args!.contents!);
        return undefined;
      }
      if (command === 'plugin:fs|read_text_file') {
        const content = files.get(args!.path!);
        if (content === undefined) throw { message: 'File not found' };
        return { data: content };
      }
      throw new Error(`Comando inesperado: ${command}`);
    });

    await saveSessionCache({ projectPath: 'C:/Proyectos/nuevo.loxar' });

    expect(files.get(CACHE_PATH)).toContain('nuevo.loxar');
  });

  it('propaga el fallo si mkdir falla por un motivo distinto a «ya existe»', async () => {
    invokeMock.mockImplementation(async (command: string) => {
      if (command === 'plugin:fs|mkdir') throw { message: 'Permission denied' };
      throw new Error('Inesperado');
    });

    await expect(saveSessionCache({ projectPath: 'C:/Proyectos/nuevo.loxar' })).rejects.toThrow(
      /No se pudo guardar el caché de sesión en "\/mock\/appdata\/session-cache\.json": Permission denied/s,
    );
  });

  it('falla con ruta y motivo cuando el write lanza un error estructurado', async () => {
      invokeMock.mockImplementation(async (command: string, args?: { path?: string }) => {
        if (command === 'plugin:fs|mkdir') return undefined;
        if (command === 'plugin:fs|write_file') throw { message: 'Permission denied' };
        throw new Error('Inesperado');
      });

      const promise = saveSessionCache({ exportPath: 'C:/Backup' });
      await expect(promise).rejects.toThrow(/No se pudo guardar el caché de sesión en "\/mock\/appdata\/session-cache\.json": Permission denied/s);
    });

    it('falla si el contenido releído no coincide con lo escrito', async () => {
      invokeMock.mockImplementation(async (command: string, args?: { path?: string }) => {
        if (command === 'plugin:fs|mkdir') return undefined;
        if (command === 'plugin:fs|write_file') {
          files.set(args!.path!, '{"exportPath":"C:/Backup"}');
          return undefined;
        }
        if (command === 'plugin:fs|read_text_file') return { data: '{"exportPath":"Otra cosa"}' };
        throw new Error('Inesperado');
      });

      await expect(saveSessionCache({ exportPath: 'C:/Backup' })).rejects.toThrow(/no coincide/);
    });
});