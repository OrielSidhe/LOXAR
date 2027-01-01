import React, { useMemo, useState } from 'react';
import type { LexiconEntry } from '../types';
import InfoHint from './InfoHint';
import PlusIcon from './icons/PlusIcon';
import TrashIcon from './icons/TrashIcon';
import {
    LEXICO_EJEMPLO,
    PERFIL_EJEMPLO,
    actualizarPieza,
    adaptarLexico,
    agregarCalificador,
    agregarPieza,
    crearEstadoInicial,
    exportarClausulaMd,
    fijarAccion,
    fijarFormaVerbal,
    fijarPerfil,
    importarClausulaMd,
    perfilAMarkdown,
    perfilDesdeMarkdown,
    quitarCalificador,
    quitarPieza,
    realizarDesdeEstado,
    type ClauseEditorState,
} from '../services/clauseEditorModel';

export interface ClauseEditorPanelProps {
    /** Léxico del proyecto activo (formato de la app); se adapta al motor. */
    lexicon?: LexiconEntry[];
    conlangName?: string;
    showNotification?: (message: string, type?: 'success' | 'error') => void;
}

const selectClass =
    'bg-surface border border-border-dark rounded-lg px-3 py-2 text-sm text-white focus:border-primary focus:outline-none w-full';
const botonSecundario =
    'px-3 py-2 rounded-lg text-sm font-semibold border border-border-dark text-text-secondary hover:bg-white/5 hover:text-white transition-colors';

/**
 * Editor de cláusulas v1: vista NUEVA que coexiste con el resto del módulo
 * de gramática. Se arma la cláusula eligiendo piezas por enchufe desde
 * selectores (nada de strings ni regex en la superficie), el motor realiza
 * en vivo y los huecos se muestran como huecos, sin inventar formas.
 */
const ClauseEditorPanel = ({ lexicon = [], conlangName, showNotification }: ClauseEditorPanelProps) => {
    const lexicoProyecto = useMemo(() => adaptarLexico(lexicon), [lexicon]);
    const [fuenteLexico, setFuenteLexico] = useState<'proyecto' | 'ejemplo'>(
        lexicoProyecto.length > 0 ? 'proyecto' : 'ejemplo',
    );
    const lexicoActivo = fuenteLexico === 'ejemplo' ? LEXICO_EJEMPLO : lexicoProyecto;

    const [estado, setEstado] = useState<ClauseEditorState>(() => crearEstadoInicial());
    const [mdPerfil, setMdPerfil] = useState('');
    const [mostrarPerfilMd, setMostrarPerfilMd] = useState(false);
    const [mdClausula, setMdClausula] = useState('');
    const [mostrarClausulaMd, setMostrarClausulaMd] = useState(false);

    const realizacion = useMemo(
        () => (estado.accion ? realizarDesdeEstado(estado, lexicoActivo) : null),
        [estado, lexicoActivo],
    );

    const enchufes = Object.values(estado.perfil.enchufes);

    const aplicarPerfilMd = () => {
        const perfil = perfilDesdeMarkdown(mdPerfil);
        if (Object.keys(perfil.enchufes).length === 0) {
            showNotification?.('El Markdown no contiene enchufes válidos; no se cambió el perfil.', 'error');
            return;
        }
        setEstado((prev) => fijarPerfil(prev, perfil));
        setMostrarPerfilMd(false);
        showNotification?.(`Perfil «${perfil.nombre}» cargado con ${Object.keys(perfil.enchufes).length} enchufes.`);
    };

    const aplicarClausulaMd = () => {
        const importado = importarClausulaMd(mdClausula, estado.perfil);
        setEstado(importado);
        setMostrarClausulaMd(false);
        showNotification?.('Cláusula importada; la realización la recalculó el motor.');
    };

    return (
        <div className="space-y-4">
            {/* Encabezado y fuente de léxico */}
            <div className="bg-background rounded-lg p-6 border border-border-dark">
                <div className="flex items-center justify-between mb-2 flex-wrap gap-3">
                    <h3 className="text-xl font-bold text-white">
                        Editor de cláusulas
                        <InfoHint text="Arma una cláusula eligiendo piezas por enchufe: cada caso de tu lengua es un enchufe con nombre. El motor realiza la oración en vivo; lo que tu lengua no define queda como hueco declarado, nunca se inventa una forma." />
                    </h3>
                    <label className="flex items-center gap-2 text-sm text-text-secondary">
                        Léxico:
                        <select
                            value={fuenteLexico}
                            onChange={(e) => setFuenteLexico(e.target.value as 'proyecto' | 'ejemplo')}
                            className="bg-surface border border-border-dark rounded-lg px-2 py-1.5 text-sm text-white focus:border-primary focus:outline-none"
                        >
                            <option value="proyecto">
                                Del proyecto{conlangName ? ` (${conlangName})` : ''} · {lexicoProyecto.length} entradas
                            </option>
                            <option value="ejemplo">De ejemplo · {LEXICO_EJEMPLO.length} entradas</option>
                        </select>
                    </label>
                </div>
                <p className="text-sm text-text-secondary">
                    Vista nueva: convive con Sintaxis y el resto del módulo, no reemplaza nada. El perfil de ejemplo es
                    un juguete para probar; importa el perfil Markdown de tu lengua para trabajar con tus casos reales.
                </p>
            </div>

            {/* Perfil de la lengua */}
            <div className="bg-background rounded-lg p-6 border border-border-dark space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <h4 className="text-lg font-bold text-white">
                        Perfil: {estado.perfil.nombre || '(sin nombre)'}
                        <span className="ml-3 text-sm font-normal text-text-secondary">
                            Orden:{' '}
                            {estado.perfil.orden
                                .trim()
                                .split(/\s+/)
                                .filter(Boolean)
                                .map((letra, i) => (
                                    <span
                                        key={i}
                                        className="inline-block bg-surface border border-border-dark rounded px-1.5 py-0.5 mx-0.5 text-white"
                                    >
                                        {letra}
                                    </span>
                                ))}
                        </span>
                    </h4>
                    <div className="flex gap-2 flex-wrap">
                        <button
                            className={botonSecundario}
                            onClick={() => {
                                setMdPerfil(perfilAMarkdown(estado));
                                setMostrarPerfilMd((v) => !v);
                            }}
                        >
                            Perfil en Markdown
                        </button>
                        <button
                            className={botonSecundario}
                            onClick={() => setEstado((prev) => fijarPerfil(prev, PERFIL_EJEMPLO))}
                        >
                            Perfil de ejemplo
                        </button>
                    </div>
                </div>

                <div>
                    <p className="text-sm text-text-secondary mb-2">
                        Enchufes de la lengua (clic para añadir una pieza de ese tipo a la cláusula):
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {enchufes.map((def) => (
                            <button
                                key={def.nombre}
                                onClick={() => setEstado((prev) => agregarPieza(prev, def.nombre))}
                                className="flex items-center gap-2 bg-surface hover:bg-primary/20 border border-border-dark hover:border-primary/40 rounded-lg px-3 py-2 text-sm text-white transition-colors"
                                title={`Añadir pieza · rol ${def.rolBase} · marcado ${def.marcado}`}
                            >
                                <PlusIcon className="w-3.5 h-3.5" />
                                <span className="font-semibold">{def.nombre}</span>
                                <span className="text-text-secondary">{def.glosa}</span>
                            </button>
                        ))}
                        {enchufes.length === 0 && (
                            <p className="text-text-secondary italic text-sm">
                                El perfil no tiene enchufes. Importa un perfil en Markdown.
                            </p>
                        )}
                    </div>
                </div>

                {mostrarPerfilMd && (
                    <div className="space-y-2">
                        <textarea
                            value={mdPerfil}
                            onChange={(e) => setMdPerfil(e.target.value)}
                            rows={10}
                            className="w-full bg-surface border border-border-dark rounded-lg px-4 py-3 text-white font-mono text-xs focus:border-primary focus:outline-none resize-y"
                            placeholder={'# Perfil: Mi lengua\nOrden: A V P C\n\n## Enchufes\n- Nominativo (sujeto) | rol: actor | marcado: cero'}
                        />
                        <div className="flex gap-2">
                            <button
                                onClick={aplicarPerfilMd}
                                className="bg-primary hover:bg-primary-dark px-3 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
                            >
                                Cargar este perfil
                            </button>
                            <button className={botonSecundario} onClick={() => setMostrarPerfilMd(false)}>
                                Cerrar
                            </button>
                        </div>
                        <p className="text-xs text-text-secondary">
                            Es el mismo Markdown que exporta el motor: la ida y vuelta es idéntica. Editar el texto es
                            opcional; la cláusula se arma con los bloques de arriba.
                        </p>
                    </div>
                )}
            </div>

            {/* Acción */}
            <div className="bg-background rounded-lg p-6 border border-border-dark">
                <h4 className="text-lg font-bold text-white mb-4">Acción de la cláusula</h4>
                <div className="grid md:grid-cols-2 gap-4">
                    <label className="block">
                        <span className="text-sm text-text-secondary">Verbo (desde el léxico)</span>
                        <select
                            value={estado.accion}
                            onChange={(e) => setEstado((prev) => fijarAccion(prev, e.target.value))}
                            className={selectClass}
                        >
                            <option value="">— Elige la acción —</option>
                            {lexicoActivo.map((e, i) => (
                                <option key={`${e.forma}-${i}`} value={e.forma}>
                                    {e.forma}
                                    {e.significado ? ` — ${e.significado}` : ''}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="text-sm text-text-secondary">
                            Forma verbal declarada (opcional: sin ella el motor deja el hueco, no inventa)
                        </span>
                        <input
                            type="text"
                            value={estado.formaVerbal}
                            onChange={(e) => setEstado((prev) => fijarFormaVerbal(prev, e.target.value))}
                            className={selectClass}
                            placeholder="Ej: la forma ya conjugada, si tu lengua la declara"
                        />
                    </label>
                </div>
            </div>

            {/* Piezas */}
            <div className="bg-background rounded-lg p-6 border border-border-dark space-y-3">
                <h4 className="text-lg font-bold text-white">Piezas enchufadas</h4>
                {estado.piezas.map((pieza) => (
                    <div key={pieza.id} className="bg-surface rounded-lg p-4 space-y-3">
                        <div className="flex gap-3 items-end flex-wrap">
                            <label className="block flex-1 min-w-[160px]">
                                <span className="text-xs text-text-secondary">Enchufe</span>
                                <select
                                    value={pieza.enchufe}
                                    onChange={(e) =>
                                        setEstado((prev) => actualizarPieza(prev, pieza.id, { enchufe: e.target.value }))
                                    }
                                    className={selectClass}
                                >
                                    {enchufes.map((def) => (
                                        <option key={def.nombre} value={def.nombre}>
                                            {def.nombre} — {def.glosa}
                                        </option>
                                    ))}
                                    {!estado.perfil.enchufes[pieza.enchufe] && (
                                        <option value={pieza.enchufe}>{pieza.enchufe} (no existe en el perfil)</option>
                                    )}
                                </select>
                            </label>
                            <label className="block flex-1 min-w-[160px]">
                                <span className="text-xs text-text-secondary">Palabra</span>
                                <select
                                    value={pieza.lex}
                                    onChange={(e) =>
                                        setEstado((prev) => actualizarPieza(prev, pieza.id, { lex: e.target.value }))
                                    }
                                    className={selectClass}
                                >
                                    <option value="">— Elige una palabra —</option>
                                    {lexicoActivo.map((e, i) => (
                                        <option key={`${e.forma}-${i}`} value={e.forma}>
                                            {e.forma}
                                            {e.significado ? ` — ${e.significado}` : ''}
                                        </option>
                                    ))}
                                    {pieza.lex && !lexicoActivo.some((e) => e.forma === pieza.lex) && (
                                        <option value={pieza.lex}>{pieza.lex} (fuera del léxico activo)</option>
                                    )}
                                </select>
                            </label>
                            <button
                                onClick={() => setEstado((prev) => quitarPieza(prev, pieza.id))}
                                className="p-2 text-text-secondary hover:text-red-400 transition-colors"
                                title="Quitar pieza"
                            >
                                <TrashIcon className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs text-text-secondary">Calificadores (concuerdan con esta pieza):</span>
                            {pieza.calificadores.map((cal) => (
                                <span
                                    key={cal}
                                    className="inline-flex items-center gap-1 bg-background border border-border-dark rounded-full px-2 py-0.5 text-xs text-white"
                                >
                                    {cal}
                                    <button
                                        onClick={() => setEstado((prev) => quitarCalificador(prev, pieza.id, cal))}
                                        className="text-text-secondary hover:text-red-400"
                                        title="Quitar calificador"
                                    >
                                        ×
                                    </button>
                                </span>
                            ))}
                            <select
                                value=""
                                onChange={(e) => {
                                    if (e.target.value) setEstado((prev) => agregarCalificador(prev, pieza.id, e.target.value));
                                }}
                                className="bg-background border border-border-dark rounded-lg px-2 py-1 text-xs text-text-secondary focus:border-primary focus:outline-none"
                            >
                                <option value="">+ Añadir calificador…</option>
                                {lexicoActivo.map((e, i) => (
                                    <option key={`${e.forma}-${i}`} value={e.forma}>
                                        {e.forma}
                                        {e.significado ? ` — ${e.significado}` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                ))}
                {estado.piezas.length === 0 && (
                    <p className="text-center text-text-secondary py-6 italic">
                        Sin piezas todavía. Añade una desde los enchufes del perfil.
                    </p>
                )}
            </div>

            {/* Realización en vivo */}
            <div className="bg-background rounded-lg p-6 border border-border-dark space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <h4 className="text-lg font-bold text-white">Oración realizada (en vivo, por el motor)</h4>
                    <button
                        className={botonSecundario}
                        onClick={() => {
                            setMdClausula(exportarClausulaMd(estado));
                            setMostrarClausulaMd((v) => !v);
                        }}
                    >
                        Cláusula en Markdown
                    </button>
                </div>
                {realizacion ? (
                    <>
                        <p className="text-2xl font-display text-white bg-surface rounded-lg px-4 py-3">
                            {realizacion.texto || '…'}
                        </p>
                        {realizacion.glosa.length > 0 && (
                            <ul className="text-sm space-y-1">
                                {realizacion.glosa.map((g, i) => (
                                    <li key={i} className="text-text-secondary">
                                        <span className="text-white font-semibold">{g.palabra}</span> — {g.glosa}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {realizacion.huecos.length > 0 && (
                            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
                                <p className="text-sm font-semibold text-amber-300 mb-1">
                                    Huecos honestos (el motor no inventa):
                                </p>
                                <ul className="text-sm text-amber-200/80 list-disc list-inside">
                                    {realizacion.huecos.map((h, i) => (
                                        <li key={i}>
                                            {h.falta} — {h.detalle}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {realizacion.preguntas.length > 0 && (
                            <div className="bg-sky-500/10 border border-sky-500/30 rounded-lg p-3">
                                <p className="text-sm font-semibold text-sky-300 mb-1">
                                    Preguntas para quien conoce la lengua:
                                </p>
                                <ul className="text-sm text-sky-200/80 list-disc list-inside">
                                    {realizacion.preguntas.map((p, i) => (
                                        <li key={i}>{p.detail}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </>
                ) : (
                    <p className="text-text-secondary italic text-sm">
                        Elige la acción para ver la realización. Las piezas sin palabra no se enchufan.
                    </p>
                )}
                {mostrarClausulaMd && (
                    <div className="space-y-2">
                        <textarea
                            value={mdClausula}
                            onChange={(e) => setMdClausula(e.target.value)}
                            rows={8}
                            className="w-full bg-surface border border-border-dark rounded-lg px-4 py-3 text-white font-mono text-xs focus:border-primary focus:outline-none resize-y"
                        />
                        <div className="flex gap-2">
                            <button
                                onClick={aplicarClausulaMd}
                                className="bg-primary hover:bg-primary-dark px-3 py-2 rounded-lg text-sm font-semibold text-white transition-colors"
                            >
                                Importar esta cláusula
                            </button>
                            <button className={botonSecundario} onClick={() => setMostrarClausulaMd(false)}>
                                Cerrar
                            </button>
                        </div>
                        <p className="text-xs text-text-secondary">
                            El texto trae la cláusula tal como está armada arriba (perfil actual aparte). Al importar,
                            el motor recalcula la realización: nada se da por bueno sin pasar por él.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

ClauseEditorPanel.displayName = 'ClauseEditorPanel';

export default ClauseEditorPanel;
