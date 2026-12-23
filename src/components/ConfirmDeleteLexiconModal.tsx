import React, { useEffect } from 'react';
import TrashIcon from './icons/TrashIcon';

interface ConfirmDeleteLexiconModalProps {
  open: boolean;
  lexiconName: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmación explícita para borrar un conlang. Sustituye a `window.confirm`,
 * que en el webview de Tauri no es fiable como diálogo de usuario: aquí el
 * nombre del conlang se muestra en el diálogo y la acción sólo ocurre al
 * confirmar.
 */
const ConfirmDeleteLexiconModal: React.FC<ConfirmDeleteLexiconModalProps> = ({
  open,
  lexiconName,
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

  if (!open || !lexiconName) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-lexicon-title"
      aria-describedby="confirm-delete-lexicon-body"
    >
      <div className="w-full max-w-md bg-background rounded-2xl border border-border-dark shadow-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-full bg-danger/15 text-danger">
            <TrashIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 id="confirm-delete-lexicon-title" className="text-lg font-bold text-white">
              Eliminar conlang
            </h2>
            <p id="confirm-delete-lexicon-body" className="mt-2 text-sm text-text-secondary">
              ¿Segur que querés eliminar permanentemente <strong className="text-text-primary">{lexiconName}</strong>?
              Esta acción no se puede deshacer.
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

export default ConfirmDeleteLexiconModal;