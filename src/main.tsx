import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { LoxarBridge } from './types';
import { getErrorMessage } from './utils/entryEditorModel';

// Tauri API imports
import { getVersion } from '@tauri-apps/api/app';
import { open } from '@tauri-apps/plugin-dialog';
import { writeTextFile, readDir, readTextFile, mkdir, exists } from '@tauri-apps/plugin-fs';
import { exit } from '@tauri-apps/plugin-process';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { emit, listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';

// Define the type for the API exposed by the preload script
declare global {
    interface Window {
        loxarBridge: LoxarBridge;
    }
}

// Polyfill window.loxarBridge to map to Tauri native functionalities
// We keep the "electronAPI" name string to avoid refactoring hundreds of React hooks
const isTauriContext = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

if (isTauriContext) {
    const tauriAPI: Partial<LoxarBridge> = {
        getAppVersion: async () => await getVersion(),
        getDirectoryPath: async () => {
            const dir = await open({ directory: true });
            return dir ? (Array.isArray(dir) ? dir[0] : dir) : null;
        },
        exportFile: async ({ filePath, content }) => {
            try {
                await writeTextFile(filePath, content);
                return { success: true };
            } catch (error: unknown) {
                return { success: false, error: getErrorMessage(error) };
            }
        },
        saveBackup: async ({ backupPath, content }) => {
            try {
                // Tauri v2 lacks an instantaneous 'dirname', but we can split string manually or just ensure path
                const parts = backupPath.replace(/\\/g, '/').split('/');
                parts.pop(); // remove filename
                const dir = parts.join('/');
                const dirExists = await exists(dir);
                if (!dirExists && dir) {
                   await mkdir(dir, { recursive: true });
                }
                await writeTextFile(backupPath, content);
                return { success: true };
            } catch (error: unknown) {
                return { success: false, error: getErrorMessage(error) };
            }
        },
        listBackups: async (backupDir) => {
            try {
                const dirExists = await exists(backupDir);
                if (!dirExists) return [];
                const files = await readDir(backupDir);
                return files.filter(f => f.name?.endsWith('.json')).map(f => f.name as string);
            } catch (e) { return []; }
        },
        readBackupFile: async (filePath) => {
            return await readTextFile(filePath);
        },
        quitApp: () => {
            exit(0);
        },
        openWidget: () => {
            // F1: Opens/Shows the always-on-top widget window
            invoke('toggle_widget').catch((error: unknown) => console.error("Widget error:", error));
        },
        showMainApp: () => {
            // F2: Shows the main app window (for tray menu "Show app")
            invoke('show_main_app').catch((error: unknown) => console.error("Show app error:", error));
        },
        send: (channel: string, data: unknown) => {
            emit(channel, data);
        },
        on: (channel: string, callback: (payload: unknown) => void) => {
            // listen returns a promise resolving to an unlisten function
            let unlistenFn: (() => void) | undefined;
            listen(channel, (event) => {
                callback(event.payload);
            }).then(fn => { unlistenFn = fn; });
            return () => {
                if (unlistenFn) unlistenFn();
            };
        }
    };

    window.loxarBridge = tauriAPI as LoxarBridge;
} else {
    console.warn("Tauri API not found. Using simple web preview mock.");
    // Insert simple web mock
    const WEB_PREVIEW_ERROR = "Feature not available in web preview.";
    const reject = () => Promise.reject(new Error(WEB_PREVIEW_ERROR));

    window.loxarBridge = {
        getAppVersion: () => Promise.resolve('web'),
        getDirectoryPath: () => Promise.resolve(null),
        exportFile: reject,
        saveBackup: reject,
        listBackups: () => Promise.resolve([]),
        readBackupFile: reject,
        quitApp: () => {},
        openWidget: () => {},
        showMainApp: () => {},
        send: () => {},
        on: () => () => {},
        compileFont: () => Promise.resolve({ success: false, error: WEB_PREVIEW_ERROR })
    } as unknown as LoxarBridge;
}

const rootElement = document.getElementById('root');
if (!rootElement) {
    throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);