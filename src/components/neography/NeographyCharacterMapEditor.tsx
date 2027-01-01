import { FC, useMemo, useState } from 'react';
import { Glyph, NeographyProfile } from '../../types';
import TrashIcon from '../icons/TrashIcon';
import PlusIcon from '../icons/PlusIcon';
import ArrowRightIcon from '../icons/ArrowRightIcon';
import ConfirmDeleteModal from '../ConfirmDeleteModal';
import {
    assignCharacterToGlyph,
    findGlyphIdForCharacter,
    getAvailableSuggestedCharacters,
    getCharacterAssignments,
    getCharactersForGlyph,
    getUnassignedGlyphs,
    removeCharacterAssignment,
    validateCharacterKey,
} from './neographyCharacterMapModel';

interface NeographyCharacterMapEditorProps {
    profile: NeographyProfile;
    onUpdateProfile: (updates: Partial<NeographyProfile>) => void;
}

const GlyphThumb: FC<{ glyph: Glyph }> = ({ glyph }) => {
    const viewBox = glyph.viewBox || { width: 250, height: 250 };
    return (
        <svg width="28" height="28" viewBox={`0 0 ${viewBox.width} ${viewBox.height}`} className="fill-current shrink-0" aria-hidden="true">
            <path d={glyph.svgPathLower || ''} opacity="0.6" />
            <path d={glyph.svgPathMain || ''} />
            <path d={glyph.svgPathUpper || ''} opacity="0.6" />
        </svg>
    );
};

/**
 * Editor de asignaciones carácter → glifo (`characterMap`).
 *
 * Es la contraparte que le faltaba al módulo: las ligaduras ya tenían
 * editor, pero el mapa básico del que dependen el Preview SVG y el texto
 * del Corpus no se podía tocar desde la app. Sin asignaciones, dibujar
 * glifos no bastaba para escribir con ellos.
 */
const NeographyCharacterMapEditor: FC<NeographyCharacterMapEditorProps> = ({ profile, onUpdateProfile }) => {
    const [inputChar, setInputChar] = useState('');
    const [selectedGlyphId, setSelectedGlyphId] = useState('');
    const [pendingRemoval, setPendingRemoval] = useState<string | null>(null);

    const assignments = useMemo(() => getCharacterAssignments(profile), [profile]);
    const unassignedGlyphs = useMemo(() => getUnassignedGlyphs(profile), [profile]);
    const suggestions = useMemo(() => getAvailableSuggestedCharacters(profile), [profile]);

    const validation = useMemo(() => validateCharacterKey(inputChar), [inputChar]);
    const currentGlyphId = validation.ok && validation.value
        ? findGlyphIdForCharacter(profile.characterMap, validation.value)
        : undefined;
    const currentGlyph = currentGlyphId
        ? profile.glyphs.find(g => g.id === currentGlyphId)
        : undefined;
    const willMove = Boolean(
        currentGlyphId && selectedGlyphId && currentGlyphId !== selectedGlyphId,
    );
    const alreadyAssignedHere = Boolean(
        currentGlyphId && selectedGlyphId && currentGlyphId === selectedGlyphId,
    );

    const canSubmit = validation.ok && Boolean(selectedGlyphId) && !alreadyAssignedHere;

    const handleAssign = () => {
        if (!validation.ok || !validation.value || !selectedGlyphId) return;
        onUpdateProfile({
            characterMap: assignCharacterToGlyph(profile.characterMap, validation.value, selectedGlyphId),
        });
        setInputChar('');
    };

    const confirmRemoval = () => {
        if (!pendingRemoval) return;
        onUpdateProfile({ characterMap: removeCharacterAssignment(profile.characterMap, pendingRemoval) });
        setPendingRemoval(null);
    };

    const pickGlyphToAssign = (glyphId: string) => {
        setSelectedGlyphId(glyphId);
    };

    return (
        <div className="h-full flex flex-col p-6 animate-fade-in bg-background-dark text-text-primary overflow-y-auto custom-scrollbar">
            <h3 className="text-xl font-bold font-display mb-4 flex items-center gap-2">
                <span className="text-accent">⌨</span> Asignación de Caracteres
            </h3>
            <p className="text-sm text-text-secondary mb-6 max-w-3xl">
                Vincula cada carácter del teclado con un glifo. De este mapa dependen la vista previa en modo SVG
                y el texto del Corpus: sin asignaciones, los glifos existen pero no se puede escribir con ellos.
                Un carácter apunta a un solo glifo (reasignarlo lo mueve) y un glifo puede recibir varios caracteres.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Creator Panel */}
                <div className="bg-surface p-6 rounded-lg border border-subtle flex flex-col gap-4 self-start">
                    <h4 className="font-semibold text-white">Nueva asignación</h4>

                    <div className="flex flex-col gap-2">
                        <label className="text-xs text-text-secondary" htmlFor="char-map-input">Carácter (tecla)</label>
                        <input
                            id="char-map-input"
                            type="text"
                            value={inputChar}
                            onChange={(e) => setInputChar(e.target.value)}
                            placeholder="ej. a"
                            maxLength={8}
                            className="bg-background-dark border border-subtle rounded p-2 text-white focus:border-accent outline-none font-mono"
                        />
                        {inputChar.trim() && !validation.ok && (
                            <span className="text-xs text-danger">{validation.reason}</span>
                        )}
                        {willMove && currentGlyph && (
                            <span className="text-xs text-amber-300">
                                «{validation.value}» está asignado a «{currentGlyph.name}»; al guardar se moverá al glifo elegido.
                            </span>
                        )}
                        {alreadyAssignedHere && (
                            <span className="text-xs text-text-muted">Ese carácter ya apunta a este glifo.</span>
                        )}
                    </div>

                    {suggestions.length > 0 && (
                        <div className="flex flex-col gap-2">
                            <span className="text-xs text-text-secondary">Sugerencias sin asignar</span>
                            <div className="flex flex-wrap gap-1">
                                {suggestions.map(c => (
                                    <button
                                        key={c}
                                        type="button"
                                        onClick={() => setInputChar(c)}
                                        className={`px-2 py-1 rounded border font-mono text-xs transition-colors ${inputChar === c ? 'bg-accent text-white border-accent' : 'bg-background-dark border-subtle text-text-secondary hover:border-accent/60 hover:text-white'}`}
                                    >
                                        {c}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="flex justify-center text-text-secondary">
                        <ArrowRightIcon className="w-6 h-6 rotate-90 md:rotate-0" />
                    </div>

                    <div className="flex flex-col gap-2">
                        <label className="text-xs text-text-secondary" htmlFor="char-map-glyph">Glifo</label>
                        <select
                            id="char-map-glyph"
                            value={selectedGlyphId}
                            onChange={(e) => setSelectedGlyphId(e.target.value)}
                            className="bg-background-dark border border-subtle rounded p-2 text-white focus:border-accent outline-none"
                        >
                            <option value="">Seleccionar glifo...</option>
                            {profile.glyphs.map(g => (
                                <option key={g.id} value={g.id}>
                                    {g.name} ({g.unicode || '?'})
                                </option>
                            ))}
                        </select>
                        {profile.glyphs.length === 0 && (
                            <span className="text-xs text-text-muted">Todavía no hay glifos: crea el primero en la cuadrícula.</span>
                        )}
                    </div>

                    <button
                        onClick={handleAssign}
                        disabled={!canSubmit}
                        className="mt-auto py-2 bg-accent text-white font-bold rounded hover:bg-accent-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                    >
                        <PlusIcon className="w-5 h-5" /> Asignar Carácter
                    </button>
                </div>

                {/* List Panel */}
                <div className="bg-surface/50 border border-subtle rounded-lg flex flex-col overflow-hidden self-start">
                    <h4 className="p-4 font-semibold text-text-secondary bg-surface-dark border-b border-subtle">Asignaciones Activas ({assignments.length})</h4>
                    <div className="overflow-y-auto p-4 space-y-2 max-h-[420px]">
                        {assignments.length === 0 ? (
                            <p className="text-text-muted text-center italic mt-10">No hay caracteres asignados todavía.</p>
                        ) : (
                            assignments.map(({ character, glyphId, glyph }) => (
                                <div key={character} className="flex items-center justify-between p-3 bg-surface rounded border border-subtle hover:border-accent/50 transition-colors group">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="font-mono bg-black/30 px-2 py-1 rounded text-accent">"{character}"</span>
                                        <ArrowRightIcon className="w-4 h-4 text-text-muted shrink-0" />
                                        {glyph ? (
                                            <span className="flex items-center gap-2 min-w-0">
                                                <GlyphThumb glyph={glyph} />
                                                <span className="font-bold text-white truncate">{glyph.name}</span>
                                            </span>
                                        ) : (
                                            <span className="text-danger text-xs">glifo inexistente ({glyphId})</span>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        aria-label={`Quitar asignación de ${character}`}
                                        title={`Quitar asignación de ${character}`}
                                        onClick={() => setPendingRemoval(character)}
                                        className="p-1.5 text-text-muted hover:text-danger hover:bg-danger/10 rounded transition-colors opacity-0 group-hover:opacity-100"
                                    >
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>

                    {unassignedGlyphs.length > 0 && (
                        <div className="border-t border-subtle p-4">
                            <h5 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-2">
                                Glifos sin asignar ({unassignedGlyphs.length})
                            </h5>
                            <div className="flex flex-wrap gap-2">
                                {unassignedGlyphs.map(g => (
                                    <button
                                        key={g.id}
                                        type="button"
                                        onClick={() => pickGlyphToAssign(g.id)}
                                        title={`Asignar un carácter a ${g.name}`}
                                        className={`flex items-center gap-2 px-2 py-1 rounded border text-xs transition-colors ${selectedGlyphId === g.id ? 'border-accent bg-accent/10 text-white' : 'border-subtle bg-background-dark text-text-secondary hover:border-accent/60 hover:text-white'}`}
                                    >
                                        <GlyphThumb glyph={g} />
                                        {g.name}
                                    </button>
                                ))}
                            </div>
                            <p className="text-[11px] text-text-muted mt-2">
                                Toca un glifo para elegirlo en el formulario y luego escribe su carácter.
                                {assignments.length > 0 && (
                                    <> Ya asignados: {profile.glyphs.filter(g => getCharactersForGlyph(profile.characterMap, g.id).length > 0).length} de {profile.glyphs.length} glifos.</>
                                )}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <ConfirmDeleteModal
                open={pendingRemoval !== null}
                title="Quitar asignación"
                description={
                    pendingRemoval
                        ? `Se quitará la asignación del carácter "${pendingRemoval}". El glifo no se borra; solo dejará de aparecer al escribir ese carácter.`
                        : ''
                }
                confirmLabel="Quitar asignación"
                onConfirm={confirmRemoval}
                onCancel={() => setPendingRemoval(null)}
            />
        </div>
    );
};

export default NeographyCharacterMapEditor;
