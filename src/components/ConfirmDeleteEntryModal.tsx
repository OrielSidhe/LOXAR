import React, { useEffect } from 'react';
import TrashIcon from './icons/TrashIcon';

interface ConfirmDeleteEntryModalProps {
  open: boolean;
  entryLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmación explícita para eliminar una entrada de léxico. Sustituye a
 * `window.confirm`, que en el webview de Tauri no es fiable como diálogo de
 * usuario: aquí el lexema de la entrada se muestra en el diálogo y la
 * eliminación sólo ocurre al confirmar. Cancelar no muta nada.
 */
const ConfirmDeleteEntryModal: React.FC<ConfirmDeleteEntryModalProps> = ({
  open,
  entryLabel,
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

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-entry-title"
      aria-describedby="confirm-delete-entry-body"
    >
      <div className="w-full max-w-md bg-background rounded-2xl border border-border-dark shadow-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-full bg-danger/15 text-danger">
            <TrashIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 id="confirm-delete-entry-title" className="text-lg font-bold text-white">
              Eliminar entrada
            </h2>
            <p id="confirm-delete-entry-body" className="mt-2 text-sm text-text-secondary">
              ¿Segur que querés eliminar la entrada para{' '}
              <strong className="text-text-primary">{entryLabel}</strong>? Esta acción no se puede deshacer.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-background border border-subtle rounded-lg text-sm font-medium text-text-primary hover:border-accent/40 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 bg-danger text-white rounded-lg text-sm font-bold hover:bg-danger-hover transition-colors"
          >
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDeleteEntryModal;