import React, { useEffect } from 'react';
import TrashIcon from './icons/TrashIcon';

interface ConfirmDiscardChangesModalProps {
  open: boolean;
  currentLexiconName: string | null;
  pendingLexiconName: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Aviso explícito antes de descartar cambios sin guardar al cambiar de léxico.
 * Sustituye a `window.confirm`, que en el webview de Tauri no es fiable como
 * diálogo de usuario: aquí se muestran el léxico actual y el destino, y el
 * cambio sólo ocurre al confirmar. Cancelar (o Escape) no muta nada.
 */
const ConfirmDiscardChangesModal: React.FC<ConfirmDiscardChangesModalProps> = ({
  open,
  currentLexiconName,
  pendingLexiconName,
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

  if (!open || !currentLexiconName || !pendingLexiconName) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discard-changes-title"
      aria-describedby="discard-changes-body"
    >
      <div className="w-full max-w-md bg-background rounded-2xl border border-border-dark shadow-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-full bg-danger/15 text-danger">
            <TrashIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 id="discard-changes-title" className="text-lg font-bold text-white">
              Perder cambios sin guardar
            </h2>
            <p id="discard-changes-body" className="mt-2 text-sm text-text-secondary">
              Tenés cambios sin guardar en{' '}
              <strong className="text-text-primary">{currentLexiconName}</strong>. Si cambiás a{' '}
              <strong className="text-text-primary">{pendingLexiconName}</strong>, esos cambios se perderán.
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
            Cambiar igualmente
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDiscardChangesModal;