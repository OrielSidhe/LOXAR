/**
 * clauseProfileStore.ts
 * ----------------------------------------------------------------------------
 * Creación y edición de perfiles gramaticales (`PerfilLengua` del motor de
 * cláusulas) como datos del proyecto, SIN pasar por Markdown: la persona
 * inventa su gramática en la pestaña Gramática y el perfil queda guardado en
 * `GrammarManifest.clauseProfiles`, con el mecanismo de persistencia vigente
 * (useLexicon → normalize → storage).
 *
 * Funciones puras, sin estado: cada operación devuelve un perfil/manifiesto
 * nuevo y NUNCA muta el recibido. Los errores de validación (nombre vacío,
 * enchufe duplicado, perfil inexistente) se lanzan como `Error` con mensaje
 * en lenguaje llano para que la UI los muestre tal cual: nada se corrige ni
 * se sobrescribe en silencio.
 *
 * El modelo es el del motor (`services/clauseEngine`): un solo tipo
 * `PerfilLengua`, un solo inventario de enchufes. Nada de modelo paralelo.
 * ----------------------------------------------------------------------------
 */
import type { GrammarManifest } from '../types';
import type { EnchufeDef, PerfilLengua } from './clauseEngine';

/** Letras de la plantilla de orden y su significado en lenguaje llano. */
export const LETRAS_PLANTILLA = ['A', 'V', 'P', 'C', 'Q'] as const;
export type LetraPlantilla = (typeof LETRAS_PLANTILLA)[number];

export const ETIQUETA_LETRA: Record<LetraPlantilla, string> = {
  A: 'Actor',
  V: 'Verbo',
  P: 'Paciente',
  C: 'Circunstancia',
  Q: 'Calificador',
};

/**
 * Coherencia de la marca: el sufijo solo existe si el marcado es «caso» y la
 * partícula solo si es «particula». Cualquier otro campo de marca sobra y se
 * retira, para que el perfil guardado sea exactamente lo que el motor lee.
 */
export const normalizarEnchufe = (def: EnchufeDef): EnchufeDef => {
  const limpio: EnchufeDef = {
    nombre: def.nombre.trim(),
    glosa: def.glosa.trim(),
    rolBase: def.rolBase,
    marcado: def.marcado,
  };
  if (def.marcado === 'caso' && def.sufijo?.trim()) limpio.sufijo = def.sufijo.trim();
  if (def.marcado === 'particula' && def.particula?.trim()) limpio.particula = def.particula.trim();
  return limpio;
};

/** Perfil nuevo en blanco: sin enchufes, orden A V P (actor, verbo, paciente). */
export const crearPerfilEnBlanco = (nombre: string): PerfilLengua => {
  const limpio = nombre.trim();
  if (!limpio) throw new Error('El perfil necesita un nombre.');
  return { nombre: limpio, orden: 'A V P', enchufes: {} };
};

/** Renombra el perfil (el nombre es su identidad dentro del manifiesto). */
export const renombrarPerfil = (perfil: PerfilLengua, nuevoNombre: string): PerfilLengua => {
  const limpio = nuevoNombre.trim();
  if (!limpio) throw new Error('El perfil necesita un nombre.');
  return { ...perfil, nombre: limpio };
};

/** Cambia la plantilla de orden, guardada siempre con espacios («A V P»). */
export const perfilConOrden = (perfil: PerfilLengua, orden: string): PerfilLengua => ({
  ...perfil,
  orden: ordenDesdeLetras(letrasDelOrden(orden)),
});

/** Agrega un enchufe al inventario. El nombre debe ser nuevo en el perfil. */
export const agregarEnchufe = (perfil: PerfilLengua, def: EnchufeDef): PerfilLengua => {
  const limpio = normalizarEnchufe(def);
  if (!limpio.nombre) throw new Error('El enchufe necesita un nombre.');
  if (perfil.enchufes[limpio.nombre]) {
    throw new Error(`Ya existe un enchufe llamado «${limpio.nombre}» en ${perfil.nombre}.`);
  }
  return { ...perfil, enchufes: { ...perfil.enchufes, [limpio.nombre]: limpio } };
};

/** Edita glosa, rol, marcado y marca de un enchufe existente (no el nombre). */
export const actualizarEnchufe = (
  perfil: PerfilLengua,
  nombre: string,
  cambios: Partial<Omit<EnchufeDef, 'nombre'>>,
): PerfilLengua => {
  const actual = perfil.enchufes[nombre];
  if (!actual) throw new Error(`El enchufe «${nombre}» no existe en ${perfil.nombre}.`);
  const actualizado = normalizarEnchufe({ ...actual, ...cambios, nombre: actual.nombre });
  return { ...perfil, enchufes: { ...perfil.enchufes, [nombre]: actualizado } };
};

/** Renombra un enchufe conservando su lugar en el inventario. */
export const renombrarEnchufe = (
  perfil: PerfilLengua,
  nombreActual: string,
  nombreNuevo: string,
): PerfilLengua => {
  const actual = perfil.enchufes[nombreActual];
  if (!actual) throw new Error(`El enchufe «${nombreActual}» no existe en ${perfil.nombre}.`);
  const limpio = nombreNuevo.trim();
  if (!limpio) throw new Error('El enchufe necesita un nombre.');
  if (limpio !== nombreActual && perfil.enchufes[limpio]) {
    throw new Error(`Ya existe un enchufe llamado «${limpio}» en ${perfil.nombre}.`);
  }
  const enchufes: Record<string, EnchufeDef> = {};
  for (const [clave, def] of Object.entries(perfil.enchufes)) {
    if (clave === nombreActual) enchufes[limpio] = { ...def, nombre: limpio };
    else enchufes[clave] = def;
  }
  return { ...perfil, enchufes };
};

/** Quita un enchufe del inventario. */
export const quitarEnchufe = (perfil: PerfilLengua, nombre: string): PerfilLengua => {
  if (!perfil.enchufes[nombre]) {
    throw new Error(`El enchufe «${nombre}» no existe en ${perfil.nombre}.`);
  }
  const enchufes = { ...perfil.enchufes };
  delete enchufes[nombre];
  return { ...perfil, enchufes };
};

// ── Plantilla de orden ───────────────────────────────────────────────────────

/**
 * Lee las letras de la plantilla. Acepta la forma espaciada («A V P») y,
 * como lectura tolerante, la compacta («AVP»); al guardar siempre se escribe
 * espaciada, que es la forma que el motor actual recorre sin ambigüedad.
 * Letras repetidas se conservan una sola vez (la primera aparición).
 */
export const letrasDelOrden = (orden: string): LetraPlantilla[] => {
  const crudo = orden.trim().toUpperCase();
  const tokens = crudo.includes(' ') || crudo.length <= 1 ? crudo.split(/\s+/) : crudo.split('');
  const letras: LetraPlantilla[] = [];
  for (const token of tokens) {
    if ((LETRAS_PLANTILLA as readonly string[]).includes(token) && !letras.includes(token as LetraPlantilla)) {
      letras.push(token as LetraPlantilla);
    }
  }
  return letras;
};

/** Escribe la plantilla desde sus letras, siempre espaciada. */
export const ordenDesdeLetras = (letras: readonly string[]): string => letras.join(' ');

/** Mueve una letra un paso hacia el inicio (-1) o el final (+1) de la plantilla. */
export const moverLetraEnOrden = (orden: string, letra: string, direccion: -1 | 1): string => {
  const letras = letrasDelOrden(orden);
  const indice = letras.indexOf(letra as LetraPlantilla);
  const destino = indice + direccion;
  if (indice < 0 || destino < 0 || destino >= letras.length) return ordenDesdeLetras(letras);
  const copia = [...letras];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return ordenDesdeLetras(copia);
};

/** Añade al final de la plantilla una letra que aún no está. */
export const agregarLetraAlOrden = (orden: string, letra: string): string => {
  const letras = letrasDelOrden(orden);
  if ((LETRAS_PLANTILLA as readonly string[]).includes(letra) && !letras.includes(letra as LetraPlantilla)) {
    letras.push(letra as LetraPlantilla);
  }
  return ordenDesdeLetras(letras);
};

/** Quita una letra de la plantilla; la última letra que queda no se quita. */
export const quitarLetraDelOrden = (orden: string, letra: string): string => {
  const letras = letrasDelOrden(orden).filter((l) => l !== letra);
  return ordenDesdeLetras(letras.length > 0 ? letras : letrasDelOrden(orden));
};

// ── Perfiles dentro del manifiesto ───────────────────────────────────────────

/** Perfiles guardados del proyecto (vacío si el proyecto nunca creó uno). */
export const perfilesDelManifiesto = (manifest: GrammarManifest): PerfilLengua[] =>
  manifest.clauseProfiles ?? [];

/** Agrega un perfil nuevo en blanco al manifiesto. El nombre debe ser único. */
export const agregarPerfilAlManifiesto = (manifest: GrammarManifest, nombre: string): GrammarManifest => {
  const perfil = crearPerfilEnBlanco(nombre);
  if (perfilesDelManifiesto(manifest).some((p) => p.nombre === perfil.nombre)) {
    throw new Error(`Ya existe un perfil llamado «${perfil.nombre}».`);
  }
  return { ...manifest, clauseProfiles: [...perfilesDelManifiesto(manifest), perfil] };
};

/**
 * Reemplaza el perfil identificado por `nombreOriginal` con la versión
 * editada (permite renombrarlo sin perder su lugar). Si el nuevo nombre ya
 * lo usa OTRO perfil, es error: nada se sobrescribe en silencio.
 */
export const reemplazarPerfilEnManifiesto = (
  manifest: GrammarManifest,
  nombreOriginal: string,
  perfil: PerfilLengua,
): GrammarManifest => {
  const perfiles = perfilesDelManifiesto(manifest);
  const indice = perfiles.findIndex((p) => p.nombre === nombreOriginal);
  if (indice < 0) throw new Error(`El perfil «${nombreOriginal}» no existe.`);
  if (perfil.nombre !== nombreOriginal && perfiles.some((p) => p.nombre === perfil.nombre)) {
    throw new Error(`Ya existe un perfil llamado «${perfil.nombre}».`);
  }
  const copia = [...perfiles];
  copia[indice] = perfil;
  return { ...manifest, clauseProfiles: copia };
};

/** Quita un perfil del manifiesto (la UI pide confirmación antes de llamar). */
export const quitarPerfilDelManifiesto = (manifest: GrammarManifest, nombre: string): GrammarManifest => {
  const perfiles = perfilesDelManifiesto(manifest);
  if (!perfiles.some((p) => p.nombre === nombre)) {
    throw new Error(`El perfil «${nombre}» no existe.`);
  }
  return { ...manifest, clauseProfiles: perfiles.filter((p) => p.nombre !== nombre) };
};
