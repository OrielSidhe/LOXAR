import React, { useEffect } from 'react';
import TrashIcon from './icons/TrashIcon';

export interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmación explícita para acciones irreversibles sin entidad nominable:
 * reiniciar la app (borra todos los léxicos), restaurar una copia de
 * seguridad y salir con cambios sin guardar.
 *
 * Sustituye a `window.confirm`, que en el webview de Tauri no es fiable como
 * diálogo de usuario (puede no bloquear o no devolver resultado). Se muestran
 * el alcance y el efecto de la acción; sólo `onConfirm` la ejecuta y
 * Cancelar/Escape no mutan nada.
 */
const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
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
      aria-labelledby="confirm-action-title"
      aria-describedby="confirm-action-body"
    >
      <div className="w-full max-w-md bg-background rounded-2xl border border-border-dark shadow-2xl p-5">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-full bg-danger/15 text-danger">
            <TrashIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 id="confirm-action-title" className="text-lg font-bold text-white">
              {title}
            </h2>
            <div id="confirm-action-body" className="mt-2 text-sm text-text-secondary">
              {description}
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-background border border-subtle rounded-lg text-sm font-medium text-text-primary hover:border-accent/40 transition-colors"
          >
            {cancelLabel}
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

export default ConfirmActionModal;