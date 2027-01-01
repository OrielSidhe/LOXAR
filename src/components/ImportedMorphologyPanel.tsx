import React, { useState } from 'react';
import ConfirmActionModal from './ConfirmActionModal';
import TrashIcon from './icons/TrashIcon';
import InfoHint from './InfoHint';
import {
    deleteStoredCase,
    deleteStoredInconsistency,
    deleteStoredPronoun,
    setInconsistencyStatus,
    updateStoredCase,
    updateStoredPronoun,
    type ConlangDocData,
} from '../services/conlangDocStore';

export interface ImportedMorphologyPanelProps {
    data?: ConlangDocData;
    onChange: (data: ConlangDocData) => void;
}

type PendingDelete =
    | { kind: 'caso'; id: string; label: string }
    | { kind: 'pronombre'; id: string; label: string }
    | { kind: 'inconsistencia'; id: string; label: string };

const inputClass =
    'w-full bg-surface border border-border-dark rounded-md px-2 py-1 text-sm text-white focus:border-primary focus:outline-none';

const KIND_LABEL: Record<string, string> = {
    'lexico-duplicado': 'Léxico duplicado',
    'colision-pronominal': 'Colisión pronominal',
    'linea-sin-parsear': 'Línea sin parsear',
    'seccion-repetida': 'Sección repetida',
};

/**
 * Casos, pronombres e inconsistencias guardados al importar un documento
 * de conlang (Fase 2): datos editables del proyecto, no un aviso efímero.
 * Editar un campo guarda al instante; borrar pide confirmación explícita;
 * las inconsistencias quedan como preguntas revisables con su contexto
 * (detalle y líneas de origen) hasta que la persona las marque revisadas.
 */
const ImportedMorphologyPanel: React.FC<ImportedMorphologyPanelProps> = ({ data, onChange }) => {
    const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

    const cases = data?.cases ?? [];
    const pronouns = data?.pronouns ?? [];
    const inconsistencies = data?.inconsistencies ?? [];
    const pendingCount = inconsistencies.filter(i => i.status === 'pendiente').length;
    const isEmpty = cases.length === 0 && pronouns.length === 0 && inconsistencies.length === 0;

    const confirmDelete = () => {
        if (!data || !pendingDelete) return;
        if (pendingDelete.kind === 'caso') onChange(deleteStoredCase(data, pendingDelete.id));
        if (pendingDelete.kind === 'pronombre') onChange(deleteStoredPronoun(data, pendingDelete.id));
        if (pendingDelete.kind === 'inconsistencia') onChange(deleteStoredInconsistency(data, pendingDelete.id));
        setPendingDelete(null);
    };

    return (
        <div className="bg-background rounded-lg p-6 border border-border-dark space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-white">
                    Casos y pronombres del documento importado
                    <InfoHint text="Al importar un documento de lengua, sus casos y pronombres se guardan aquí como datos editables del proyecto. Reimportar el mismo documento no duplica ni pisa tus correcciones: solo agrega lo nuevo. Las inconsistencias quedan como preguntas con su línea de origen hasta que las marques revisadas." />
                </h3>
                {pendingCount > 0 && (
                    <span className="text-xs font-bold text-amber-300 bg-amber-400/10 border border-amber-400/30 rounded-full px-3 py-1">
                        {pendingCount} pregunta(s) por revisar
                    </span>
                )}
            </div>

            {isEmpty ? (
                <p className="text-sm text-text-secondary">
                    Todavía no hay datos de documento en este proyecto. Cuando importes un documento de
                    conlang (txt/md) con tablas de casos y pronombres, van a aparecer acá para verlos,
                    corregirlos y borrarlos, y sus inconsistencias van a quedar guardadas como preguntas
                    revisables en vez de perderse al cerrar la importación.
                </p>
            ) : (
                <>
                    {data?.sourceName && (
                        <p className="text-xs text-text-secondary">
                            Última importación: {data.sourceName}
                            {data.importedAt ? ` · ${new Date(data.importedAt).toLocaleString()}` : ''}
                        </p>
                    )}

                    <section className="space-y-2">
                        <h4 className="text-sm font-bold text-white">Casos ({cases.length})</h4>
                        <div className="space-y-2">
                            {cases.map(c => (
                                <div key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border-dark bg-surface-dark/60 p-2">
                                    <input
                                        aria-label={`Nombre del caso en línea ${c.line}`}
                                        className={`${inputClass} sm:w-40`}
                                        value={c.nombre}
                                        onChange={e => data && onChange(updateStoredCase(data, c.id, { nombre: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Glosa del caso ${c.nombre}`}
                                        className={`${inputClass} flex-1 min-w-[10rem]`}
                                        value={c.glosa}
                                        placeholder="Glosa"
                                        onChange={e => data && onChange(updateStoredCase(data, c.id, { glosa: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Singular del caso ${c.nombre}`}
                                        className={`${inputClass} sm:w-36`}
                                        value={c.singular}
                                        placeholder="Singular"
                                        onChange={e => data && onChange(updateStoredCase(data, c.id, { singular: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Plural del caso ${c.nombre}`}
                                        className={`${inputClass} sm:w-36`}
                                        value={c.plural}
                                        placeholder="Plural"
                                        onChange={e => data && onChange(updateStoredCase(data, c.id, { plural: e.target.value }))}
                                    />
                                    <span className="text-[11px] text-text-secondary whitespace-nowrap">línea {c.line}</span>
                                    <button
                                        type="button"
                                        aria-label={`Borrar el caso ${c.nombre}`}
                                        className="p-1.5 rounded-md text-danger hover:bg-danger/15 transition-colors"
                                        onClick={() => setPendingDelete({ kind: 'caso', id: c.id, label: c.nombre })}
                                    >
                                        <TrashIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-2">
                        <h4 className="text-sm font-bold text-white">Pronombres ({pronouns.length})</h4>
                        <div className="space-y-2">
                            {pronouns.map(p => (
                                <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border-dark bg-surface-dark/60 p-2">
                                    <input
                                        aria-label={`Caso del pronombre en línea ${p.line}`}
                                        className={`${inputClass} sm:w-36`}
                                        value={p.caso}
                                        onChange={e => data && onChange(updateStoredPronoun(data, p.id, { caso: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Persona del pronombre ${p.forma}`}
                                        className={`${inputClass} sm:w-40`}
                                        value={p.persona}
                                        placeholder="Persona"
                                        onChange={e => data && onChange(updateStoredPronoun(data, p.id, { persona: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Forma del pronombre de ${p.caso} ${p.persona}`}
                                        className={`${inputClass} sm:w-32`}
                                        value={p.forma}
                                        placeholder="Forma"
                                        onChange={e => data && onChange(updateStoredPronoun(data, p.id, { forma: e.target.value }))}
                                    />
                                    <input
                                        aria-label={`Glosa del pronombre ${p.forma}`}
                                        className={`${inputClass} flex-1 min-w-[8rem]`}
                                        value={p.glosa}
                                        placeholder="Glosa"
                                        onChange={e => data && onChange(updateStoredPronoun(data, p.id, { glosa: e.target.value }))}
                                    />
                                    <span className="text-[11px] text-text-secondary whitespace-nowrap">línea {p.line}</span>
                                    <button
                                        type="button"
                                        aria-label={`Borrar el pronombre ${p.forma}`}
                                        className="p-1.5 rounded-md text-danger hover:bg-danger/15 transition-colors"
                                        onClick={() => setPendingDelete({ kind: 'pronombre', id: p.id, label: `${p.forma} (${p.caso} ${p.persona})` })}
                                    >
                                        <TrashIcon className="h-4 w-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="space-y-2">
                        <h4 className="text-sm font-bold text-white">
                            Preguntas de la importación ({inconsistencies.length})
                        </h4>
                        <p className="text-xs text-text-secondary">
                            Nada de esto se corrigió solo: son preguntas del importador con su contexto.
                            Marcalas revisadas cuando decidas qué son; la decisión queda guardada.
                        </p>
                        <div className="space-y-2">
                            {inconsistencies.map(i => (
                                <div
                                    key={i.id}
                                    className={`rounded-lg border p-3 space-y-1 ${
                                        i.status === 'pendiente'
                                            ? 'border-amber-400/30 bg-amber-400/5'
                                            : 'border-border-dark bg-surface-dark/60 opacity-75'
                                    }`}
                                >
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-bold uppercase tracking-wide text-text-secondary">
                                            {KIND_LABEL[i.kind] ?? i.kind}
                                        </span>
                                        <span className="text-[11px] text-text-secondary">
                                            {i.lines.length > 0 ? `Línea(s): ${i.lines.join(', ')}` : 'Sin línea'}
                                        </span>
                                        <span className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${
                                            i.status === 'pendiente' ? 'bg-amber-400/15 text-amber-300' : 'bg-emerald-400/15 text-emerald-300'
                                        }`}>
                                            {i.status === 'pendiente' ? 'Pendiente' : 'Revisada'}
                                        </span>
                                        <span className="flex-1" />
                                        <button
                                            type="button"
                                            className="text-xs font-bold text-primary hover:underline"
                                            onClick={() => data && onChange(setInconsistencyStatus(data, i.id, i.status === 'pendiente' ? 'revisada' : 'pendiente'))}
                                        >
                                            {i.status === 'pendiente' ? 'Marcar revisada' : 'Reabrir'}
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="Borrar esta pregunta"
                                            className="p-1 rounded-md text-danger hover:bg-danger/15 transition-colors"
                                            onClick={() => setPendingDelete({ kind: 'inconsistencia', id: i.id, label: i.detail })}
                                        >
                                            <TrashIcon className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <p className="text-sm text-white">{i.detail}</p>
                                </div>
                            ))}
                        </div>
                    </section>
                </>
            )}

            <ConfirmActionModal
                open={pendingDelete !== null}
                title="¿Borrar este dato?"
                description={
                    pendingDelete
                        ? <>Se va a borrar <strong>{pendingDelete.label}</strong> de los datos guardados del documento. Esta acción no se puede deshacer; reimportar el documento original lo traería de vuelta.</>
                        : ''
                }
                confirmLabel="Borrar"
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
            />
        </div>
    );
};

export default ImportedMorphologyPanel;
