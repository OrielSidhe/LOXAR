import { useMemo, useState } from 'react';
import type { GrammarManifest } from '../types';
import type { EnchufeDef, MarcadoEnchufe, PerfilLengua, RolBase } from '../services/clauseEngine';
import { exportarPerfilMd, importarPerfilMd } from '../services/clauseEngine';
import {
  agregarEnchufe,
  agregarLetraAlOrden,
  agregarPerfilAlManifiesto,
  actualizarEnchufe,
  moverLetraEnOrden,
  perfilesDelManifiesto,
  quitarEnchufe,
  quitarLetraDelOrden,
  quitarPerfilDelManifiesto,
  renombrarEnchufe,
  renombrarPerfil,
  reemplazarPerfilEnManifiesto,
  ETIQUETA_LETRA,
  LETRAS_PLANTILLA,
  type LetraPlantilla,
} from '../services/clauseProfileStore';
import ConfirmActionModal from './ConfirmActionModal';

export interface ClauseProfilesPanelProps {
  manifest: GrammarManifest;
  onChange: (updates: Partial<GrammarManifest>) => void;
}

const ROLES: { valor: RolBase; etiqueta: string }[] = [
  { valor: 'actor', etiqueta: 'Actor (A)' },
  { valor: 'paciente', etiqueta: 'Paciente (P)' },
  { valor: 'calificador', etiqueta: 'Calificador (Q)' },
  { valor: 'circunstancia', etiqueta: 'Circunstancia (C)' },
];

const MARCADOS: { valor: MarcadoEnchufe; etiqueta: string }[] = [
  { valor: 'caso', etiqueta: 'Sufijo de caso' },
  { valor: 'particula', etiqueta: 'Palabra separada (partícula)' },
  { valor: 'orden', etiqueta: 'Solo el orden (sin marca)' },
  { valor: 'cero', etiqueta: 'Marca cero (la palabra tal cual)' },
  { valor: 'fusion', etiqueta: 'Fusión' },
  { valor: 'concordancia', etiqueta: 'Concordancia' },
];

const inputCls =
  'bg-background border border-border-dark rounded-lg px-3 py-2 text-sm text-white focus:border-primary focus:outline-none';
const labelCls = 'block text-xs font-semibold text-text-secondary mb-1';

interface EnchufeRowProps {
  def: EnchufeDef;
  onGuardar: (nombreOriginal: string, nombreNuevo: string, cambios: Omit<EnchufeDef, 'nombre'>) => void;
  onQuitar: (nombre: string) => void;
}

/** Fila editable de un enchufe: se edita local y se guarda con su botón. */
const EnchufeRow = ({ def, onGuardar, onQuitar }: EnchufeRowProps) => {
  const [nombre, setNombre] = useState(def.nombre);
  const [glosa, setGlosa] = useState(def.glosa);
  const [rolBase, setRolBase] = useState<RolBase>(def.rolBase);
  const [marcado, setMarcado] = useState<MarcadoEnchufe>(def.marcado);
  const [sufijo, setSufijo] = useState(def.sufijo ?? '');
  const [particula, setParticula] = useState(def.particula ?? '');

  return (
    <div className="border border-border-dark rounded-lg p-3 space-y-2 bg-background/40">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={labelCls}>Nombre del caso o enchufe</label>
          <input aria-label={`Nombre de ${def.nombre}`} className={`${inputCls} w-full`} value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Glosa (qué significa, en lenguaje llano)</label>
          <input aria-label={`Glosa de ${def.nombre}`} className={`${inputCls} w-full`} value={glosa} onChange={(e) => setGlosa(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Rol en la cláusula</label>
          <select aria-label={`Rol de ${def.nombre}`} className={`${inputCls} w-full`} value={rolBase} onChange={(e) => setRolBase(e.target.value as RolBase)}>
            {ROLES.map((r) => (
              <option key={r.valor} value={r.valor}>{r.etiqueta}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Cómo se marca</label>
          <select aria-label={`Marcado de ${def.nombre}`} className={`${inputCls} w-full`} value={marcado} onChange={(e) => setMarcado(e.target.value as MarcadoEnchufe)}>
            {MARCADOS.map((m) => (
              <option key={m.valor} value={m.valor}>{m.etiqueta}</option>
            ))}
          </select>
        </div>
        {marcado === 'caso' && (
          <div>
            <label className={labelCls}>Sufijo (tal cual, p. ej. -[a]r)</label>
            <input aria-label={`Sufijo de ${def.nombre}`} className={`${inputCls} w-full`} value={sufijo} onChange={(e) => setSufijo(e.target.value)} />
          </div>
        )}
        {marcado === 'particula' && (
          <div>
            <label className={labelCls}>Partícula (la palabra separada)</label>
            <input aria-label={`Partícula de ${def.nombre}`} className={`${inputCls} w-full`} value={particula} onChange={(e) => setParticula(e.target.value)} />
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onGuardar(def.nombre, nombre, { glosa, rolBase, marcado, sufijo, particula })}
          className="px-3 py-1.5 bg-primary/20 border border-primary/30 rounded-lg text-xs font-semibold text-white hover:bg-primary/30 transition-colors"
        >
          Guardar enchufe
        </button>
        <button
          type="button"
          onClick={() => onQuitar(def.nombre)}
          className="px-3 py-1.5 bg-danger/10 border border-danger/30 rounded-lg text-xs font-semibold text-danger hover:bg-danger/20 transition-colors"
        >
          Quitar enchufe
        </button>
      </div>
    </div>
  );
};

/**
 * Perfiles de cláusulas: crear una gramática desde cero.
 *
 * La persona crea un perfil en blanco, define su inventario de casos o
 * enchufes con su marca, y ordena las piezas de la cláusula. El perfil es
 * `PerfilLengua` del motor, guardado en el manifiesto; el Markdown sigue
 * disponible como export/import con las funciones del motor, pero ya no es
 * la única puerta de entrada.
 */
const ClauseProfilesPanel = ({ manifest, onChange }: ClauseProfilesPanelProps) => {
  const perfiles = useMemo(() => perfilesDelManifiesto(manifest), [manifest]);
  const [nombreSeleccionado, setNombreSeleccionado] = useState<string | null>(null);
  const perfil = perfiles.find((p) => p.nombre === nombreSeleccionado) ?? perfiles[0] ?? null;

  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nombreEditado, setNombreEditado] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [mdTexto, setMdTexto] = useState('');

  // Borrador de enchufe nuevo.
  const [nuevoEnchufe, setNuevoEnchufe] = useState({ nombre: '', glosa: '', rolBase: 'circunstancia' as RolBase, marcado: 'caso' as MarcadoEnchufe, sufijo: '', particula: '' });

  const aplicar = (next: GrammarManifest) => {
    onChange({ clauseProfiles: next.clauseProfiles });
    setError(null);
  };

  const intentar = (fn: () => GrammarManifest) => {
    try {
      aplicar(fn());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo aplicar el cambio.');
    }
  };

  const guardarPerfil = (editado: PerfilLengua) => {
    if (!perfil) return;
    intentar(() => reemplazarPerfilEnManifiesto(manifest, perfil.nombre, editado));
  };

  const crearPerfil = () => {
    try {
      const next = agregarPerfilAlManifiesto(manifest, nuevoNombre);
      aplicar(next);
      setNombreSeleccionado(nuevoNombre.trim());
      setNuevoNombre('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el perfil.');
    }
  };

  const guardarEnchufe = (nombreOriginal: string, nombreNuevo: string, cambios: Omit<EnchufeDef, 'nombre'>) => {
    if (!perfil) return;
    try {
      let editado = actualizarEnchufe(perfil, nombreOriginal, cambios);
      if (nombreNuevo.trim() && nombreNuevo.trim() !== nombreOriginal) {
        editado = renombrarEnchufe(editado, nombreOriginal, nombreNuevo);
      }
      guardarPerfil(editado);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el enchufe.');
    }
  };

  const agregarNuevoEnchufe = () => {
    if (!perfil) return;
    try {
      const editado = agregarEnchufe(perfil, { ...nuevoEnchufe });
      guardarPerfil(editado);
      setNuevoEnchufe({ nombre: '', glosa: '', rolBase: 'circunstancia', marcado: 'caso', sufijo: '', particula: '' });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo agregar el enchufe.');
    }
  };

  const importarDesdeMd = () => {
    if (!mdTexto.trim()) return;
    try {
      const importado = importarPerfilMd(mdTexto);
      if (!importado.nombre) throw new Error('El Markdown no trae un perfil válido (falta «# Perfil:»).');
      const existente = perfiles.find((p) => p.nombre === importado.nombre);
      if (existente && perfil && existente.nombre !== perfil.nombre) {
        throw new Error(`Ya existe un perfil llamado «${importado.nombre}»; no se sobrescribe en silencio.`);
      }
      if (existente) {
        aplicar(reemplazarPerfilEnManifiesto(manifest, existente.nombre, importado));
      } else {
        aplicar({ ...manifest, clauseProfiles: [...perfiles, importado] });
      }
      setNombreSeleccionado(importado.nombre);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo importar el perfil.');
    }
  };

  const letrasOrden = perfil ? perfil.orden.trim().toUpperCase().split(/\s+/).filter(Boolean) : [];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-white font-display">Perfiles de cláusulas</h3>
        <p className="text-sm text-text-secondary mt-1">
          Inventa una gramática desde cero: crea un perfil, define sus casos o enchufes con su marca
          (sufijo, palabra separada, solo el orden o marca cero) y ordena las piezas de la cláusula.
          El motor de cláusulas usa el perfil tal cual, sin tocar Markdown.
        </p>
      </div>

      {error && (
        <div role="alert" className="border border-danger/40 bg-danger/10 text-danger rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <div className="flex-1 min-w-52">
          <label className={labelCls} htmlFor="nuevo-perfil-nombre">Nombre de la gramática nueva</label>
          <input
            id="nuevo-perfil-nombre"
            className={`${inputCls} w-full`}
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            placeholder="Ej: Lengua del río"
          />
        </div>
        <button
          type="button"
          onClick={crearPerfil}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-bold hover:bg-primary-hover transition-colors"
        >
          Crear perfil en blanco
        </button>
      </div>

      {perfiles.length === 0 && (
        <p className="text-sm text-text-secondary border border-border-dark rounded-lg px-4 py-3">
          Este proyecto aún no tiene perfiles de cláusulas. Crea el primero arriba: nace vacío,
          con el orden Actor · Verbo · Paciente, y tú le agregas los enchufes de tu gramática.
        </p>
      )}

      {perfiles.length > 0 && (
        <div>
          <label className={labelCls} htmlFor="perfil-activo">Perfil en edición</label>
          <select
            id="perfil-activo"
            className={`${inputCls} w-full`}
            value={perfil?.nombre ?? ''}
            onChange={(e) => { setNombreSeleccionado(e.target.value); setNombreEditado(null); }}
          >
            {perfiles.map((p) => (
              <option key={p.nombre} value={p.nombre}>{p.nombre}</option>
            ))}
          </select>
        </div>
      )}

      {perfil && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex-1 min-w-52">
              <label className={labelCls} htmlFor="perfil-nombre">Nombre del perfil</label>
              <input
                id="perfil-nombre"
                className={`${inputCls} w-full`}
                value={nombreEditado ?? perfil.nombre}
                onChange={(e) => setNombreEditado(e.target.value)}
              />
            </div>
            <button
              type="button"
              onClick={() => { guardarPerfil(renombrarPerfil(perfil, nombreEditado ?? perfil.nombre)); setNombreEditado(null); }}
              className="px-3 py-2 bg-surface border border-border-dark rounded-lg text-sm font-semibold text-white hover:border-primary/40 transition-colors"
            >
              Renombrar perfil
            </button>
            <button
              type="button"
              onClick={() => setConfirmandoBorrado(true)}
              className="px-3 py-2 bg-danger/10 border border-danger/30 rounded-lg text-sm font-semibold text-danger hover:bg-danger/20 transition-colors"
            >
              Borrar perfil
            </button>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-2">Orden de las piezas en la cláusula</h4>
            <div className="flex flex-wrap items-center gap-2">
              {letrasOrden.map((letra, i) => (
                <span key={`${letra}-${i}`} className="inline-flex items-center gap-1 bg-surface border border-border-dark rounded-lg px-2 py-1">
                  <span className="text-sm text-white font-semibold">{ETIQUETA_LETRA[letra as LetraPlantilla] ?? letra}</span>
                  <button type="button" aria-label={`Mover ${letra} antes`} onClick={() => guardarPerfil({ ...perfil, orden: moverLetraEnOrden(perfil.orden, letra, -1) })} className="px-1 text-text-secondary hover:text-white">←</button>
                  <button type="button" aria-label={`Mover ${letra} después`} onClick={() => guardarPerfil({ ...perfil, orden: moverLetraEnOrden(perfil.orden, letra, 1) })} className="px-1 text-text-secondary hover:text-white">→</button>
                  <button type="button" aria-label={`Quitar ${letra} del orden`} onClick={() => guardarPerfil({ ...perfil, orden: quitarLetraDelOrden(perfil.orden, letra) })} className="px-1 text-text-secondary hover:text-danger">✕</button>
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {LETRAS_PLANTILLA.filter((l) => !letrasOrden.includes(l)).map((letra) => (
                <button
                  key={letra}
                  type="button"
                  onClick={() => guardarPerfil({ ...perfil, orden: agregarLetraAlOrden(perfil.orden, letra) })}
                  className="px-2 py-1 bg-background border border-border-dark rounded-lg text-xs text-text-secondary hover:text-white hover:border-primary/40 transition-colors"
                >
                  + {ETIQUETA_LETRA[letra]}
                </button>
              ))}
            </div>
            <p className="text-xs text-text-secondary mt-2">
              Plantilla actual: {perfil.orden}. Cada enchufe sale donde su rol manda; el verbo (V) es la acción.
            </p>
          </div>

          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white">Inventario de casos y enchufes</h4>
            {Object.values(perfil.enchufes).length === 0 && (
              <p className="text-sm text-text-secondary">Sin enchufes todavía. Agrega el primer caso de tu gramática abajo.</p>
            )}
            {Object.values(perfil.enchufes).map((def) => (
              <EnchufeRow
                key={`${perfil.nombre}:${def.nombre}`}
                def={def}
                onGuardar={guardarEnchufe}
                onQuitar={(nombre) => { try { guardarPerfil(quitarEnchufe(perfil, nombre)); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo quitar el enchufe.'); } }}
              />
            ))}

            <div className="border border-dashed border-border-dark rounded-lg p-3 space-y-2">
              <h5 className="text-xs font-bold text-white">Agregar un caso o enchufe</h5>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelCls}>Nombre</label>
                  <input aria-label="Nombre del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.nombre} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, nombre: e.target.value })} placeholder="Ej: LOCATIVO" />
                </div>
                <div>
                  <label className={labelCls}>Glosa</label>
                  <input aria-label="Glosa del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.glosa} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, glosa: e.target.value })} placeholder="Ej: en, sobre" />
                </div>
                <div>
                  <label className={labelCls}>Rol en la cláusula</label>
                  <select aria-label="Rol del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.rolBase} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, rolBase: e.target.value as RolBase })}>
                    {ROLES.map((r) => (<option key={r.valor} value={r.valor}>{r.etiqueta}</option>))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Cómo se marca</label>
                  <select aria-label="Marcado del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.marcado} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, marcado: e.target.value as MarcadoEnchufe })}>
                    {MARCADOS.map((m) => (<option key={m.valor} value={m.valor}>{m.etiqueta}</option>))}
                  </select>
                </div>
                {nuevoEnchufe.marcado === 'caso' && (
                  <div>
                    <label className={labelCls}>Sufijo</label>
                    <input aria-label="Sufijo del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.sufijo} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, sufijo: e.target.value })} placeholder="-[a]r" />
                  </div>
                )}
                {nuevoEnchufe.marcado === 'particula' && (
                  <div>
                    <label className={labelCls}>Partícula</label>
                    <input aria-label="Partícula del enchufe nuevo" className={`${inputCls} w-full`} value={nuevoEnchufe.particula} onChange={(e) => setNuevoEnchufe({ ...nuevoEnchufe, particula: e.target.value })} placeholder="ar" />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={agregarNuevoEnchufe}
                className="px-3 py-1.5 bg-primary/20 border border-primary/30 rounded-lg text-xs font-semibold text-white hover:bg-primary/30 transition-colors"
              >
                Agregar enchufe
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-sm font-bold text-white">Markdown del perfil (opcional)</h4>
            <p className="text-xs text-text-secondary">
              La misma ida y vuelta de siempre, con las funciones del motor: exporta este perfil o pega uno para importarlo.
              Importar el perfil que estás editando lo reemplaza; importar uno con el nombre de OTRO perfil es error, no se sobrescribe en silencio.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setMdTexto(exportarPerfilMd(perfil))} className="px-3 py-1.5 bg-surface border border-border-dark rounded-lg text-xs font-semibold text-white hover:border-primary/40 transition-colors">
                Exportar a Markdown
              </button>
              <button type="button" onClick={importarDesdeMd} className="px-3 py-1.5 bg-surface border border-border-dark rounded-lg text-xs font-semibold text-white hover:border-primary/40 transition-colors">
                Importar desde Markdown
              </button>
            </div>
            <textarea
              aria-label="Markdown del perfil"
              className={`${inputCls} w-full h-36 resize-y font-mono`}
              value={mdTexto}
              onChange={(e) => setMdTexto(e.target.value)}
              placeholder={'# Perfil: …'}
            />
          </div>
        </div>
      )}

      <ConfirmActionModal
        open={confirmandoBorrado}
        title="Borrar este perfil de gramática"
        description={
          <>
            Vas a borrar el perfil <strong>«{perfil?.nombre}»</strong> con sus{' '}
            {perfil ? Object.keys(perfil.enchufes).length : 0} enchufes. El resto del proyecto
            (léxico, manifiesto y demás perfiles) no se toca. Esta acción no se puede deshacer
            desde esta pantalla.
          </>
        }
        confirmLabel="Borrar perfil"
        onCancel={() => setConfirmandoBorrado(false)}
        onConfirm={() => {
          if (!perfil) return;
          try {
            aplicar(quitarPerfilDelManifiesto(manifest, perfil.nombre));
            setNombreSeleccionado(null);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'No se pudo borrar el perfil.');
          }
          setConfirmandoBorrado(false);
        }}
      />
    </div>
  );
};

export default ClauseProfilesPanel;
