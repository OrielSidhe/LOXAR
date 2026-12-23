import React, { useEffect } from 'react';
import TrashIcon from './icons/TrashIcon';

interface ConfirmDeleteModalProps {
    open: boolean;
    title: string;
    description: string;
    /** Nombres de las entradas afectadas; se muestran hasta 8 y se resume el resto. */
    items?: string[];
    confirmLabel?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

const MAX_VISIBLE_ITEMS = 8;

/**
 * Confirmación explícita para borrados destructivos del módulo de colecciones.
 * Sustituye a `window.confirm`, que en el webview de Tauri no es fiable como
 * diálogo de usuario: nombra lo que se borra y sólo la acción «Eliminar» muta.
 * Cancelar (o Escape) no cambia nada.
 */
const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
    open,
    title,
    description,
    items = [],
    confirmLabel = 'Eliminar',
    onConfirm,
    onCancel,
}) => {
    useEffect(() => {
        if (!open) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') onCancel();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, onCancel]);

    if (!open) return null;

    const visible = items.slice(0, MAX_VISIBLE_ITEMS);
    const hidden = Math.max(0, items.length - MAX_VISIBLE_ITEMS);

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-title"
            aria-describedby="confirm-delete-body"
        >
            <div className="w-full max-w-md bg-background rounded-2xl border border-border-dark shadow-2xl p-5">
                <div className="flex items-start gap-3">
                    <span className="p-2 rounded-full bg-danger/15 text-danger">
                        <TrashIcon className="h-5 w-5" />
                    </span>
                    <div>
                        <h2 id="confirm-delete-title" className="text-lg font-bold text-white">
                            {title}
                        </h2>
                        <p id="confirm-delete-body" className="mt-2 text-sm text-text-secondary">
                            {description}
                        </p>
                    </div>
                </div>

                {items.length > 0 && (
                    <ul
                        className="mt-4 max-h-40 overflow-auto space-y-1 rounded-lg border border-subtle bg-surface p-3 text-sm text-text-primary"
                        aria-label="Elementos que se van a eliminar"
                    >
                        {visible.map((item, index) => (
                            <li key={`${item}-${index}`}>• {item}</li>
                        ))}
                    </ul>
                )}
                {hidden > 0 && (
                    <p className="mt-2 text-xs text-text-secondary">y {hidden} más.</p>
                )}

                <div className="mt-5 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onCancel}
                        autoFocus
                        className="px-4 py-2 bg-background border border-subtle rounded-lg text-sm font-medium text-text-primary hover:border-accent/40 transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="px-4 py-2 bg-danger text-white rounded-lg text-sm font-bold hover:bg-danger-hover transition-colors"
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ConfirmDeleteModal;