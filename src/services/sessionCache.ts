import { invoke } from '@tauri-apps/api/core';
import { getErrorMessage } from '../utils/entryEditorModel';

export interface SessionCache {
  activeTab?: string;
  activeProfile?: string | null;
  exportPath?: string | null;
  projectPath?: string | null;
  tourCompleted?: boolean;
  themeId?: string;
  soundsEnabled?: boolean;
  showWelcomeOnStart?: boolean;
  bootstrapDismissed?: boolean;
  exportFormats?: string[];
}

const STORE_KEY = 'loxar-session-cache';

// Use a fixed filename within APPDATA scope instead of relative path
const FILENAME = 'session-cache.json';

function isTauri(): boolean {
  return (
    typeof window !== 'undefined' &&
    // @ts-expect-error - injected by Tauri at runtime
    !!window.__TAURI_INTERNALS__
  );
}

/**
 * Get the session cache path within app data directory.
 * Returns a path inside $APPDATA/* which is within the allowed FS scope.
 */
async function getSessionCachePath(): Promise<string> {
  if (!isTauri()) return FILENAME;
  try {
    const { appDataDir } = await import('@tauri-apps/api/path');
    const dir = await appDataDir();
    // Simple path join without dependencies
    return dir.replace(/\/$/, '') + '/' + FILENAME;
  } catch {
    // Fallback if path API fails
    return FILENAME;
  }
}

export async function loadSessionCache(): Promise<SessionCache> {
  if (!isTauri()) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('conlang_session_cache') : null;
      return raw ? (JSON.parse(raw) as SessionCache) : { activeTab: 'dashboard' };
    } catch {
      return { activeTab: 'dashboard' };
    }
  }

  try {
    const path = await getSessionCachePath();
    const result = await invoke<{ data: string }>('plugin:fs|read_text_file', {
      path,
    });
    return JSON.parse(result.data) as SessionCache;
  } catch (e: unknown) {
    const message = getErrorMessage(e).toLowerCase();
    if (message.includes('not found') || message.includes('forbidden')) {
      return { activeTab: 'dashboard' };
    }
    throw e;
  }
}

const directoryOf = (filePath: string): string => {
  const normalized = filePath.replace(/\\/g, '/');
  const index = normalized.lastIndexOf('/');
  return index > 0 ? normalized.slice(0, index) : '';
};

const sameCache = (left: SessionCache, right: SessionCache): boolean =>
  JSON.stringify(left) === JSON.stringify(right);

export async function saveSessionCache(state: SessionCache): Promise<void> {
  // Fusión superficial con el cache previo: varios llamadores pasaban objetos
  // parciales y pisan campos no mencionados (projectPath, activeTab, exportFormats).
  const previous = await loadSessionCache().catch(() => ({} as SessionCache));
  const merged: SessionCache = { ...previous, ...state };

  if (!isTauri()) {
    if (typeof localStorage === 'undefined') {
      throw new Error('No hay almacenamiento local disponible para guardar la sesión.');
    }
    const key = 'conlang_session_cache';
    const serialized = JSON.stringify(merged);
    localStorage.setItem(key, serialized);
    if (localStorage.getItem(key) !== serialized) {
      throw new Error('Verificación fallida: el contenido releído del almacenamiento local no coincide.');
    }
    return;
  }

  let path = '';
  try {
    path = await getSessionCachePath();
    // El directorio de datos de la app puede no existir en el primer arranque;
    // sin mkdir el write falla con un error genérico que el usuario no puede
    // interpretar. Lo creamos (recursivo) antes de escribir.
    const dir = directoryOf(path);
    if (dir) await invoke('plugin:fs|mkdir', { path: dir, recursive: true });

    const serialized = JSON.stringify(merged, null, 2);
    await invoke('plugin:fs|write_file', { path, contents: serialized });

    // Guardar no es éxito hasta releer y comparar: así un write silenciosamente
    // truncado o una escritura concurrente no puede anunciarse como persistido.
    const result = await invoke<{ data: string }>('plugin:fs|read_text_file', { path });
    const reread = JSON.parse(result.data) as SessionCache;
    if (!sameCache(reread, merged)) {
      throw new Error('El contenido releído del archivo no coincide con lo escrito.');
    }
  } catch (e) {
    const where = path ? ` en "${path}"` : '';
    throw new Error(`No se pudo guardar el caché de sesión${where}: ${getErrorMessage(e)}`);
  }
}
