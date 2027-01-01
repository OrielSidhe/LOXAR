/**
 * Motor de cláusulas con enchufes nombrados por la lengua.
 *
 * Base: núcleo gramatical propuesto por Mistral (cláusula = acción + piezas
 * que se enchufan; realización determinista con huecos honestos), con el
 * parche de Orfy verificado contra los archivos reales de Arturo el
 * 2026-12-23: los casos de la lengua SON los enchufes, con su nombre y su
 * glosa tal cual el archivo (QUAVANOL 42, KWZVAZGOR 9, GARDIM 7), en vez
 * de un máximo de 4 casos genéricos, uno por rol.
 *
 * Reglas duras:
 * - Nunca inventa formas: lo que falta es un hueco declarado.
 * - Un enchufe que no existe en el inventario es pregunta inmediata.
 * - La declinación sale de la regla (sufijo del inventario + eufonía),
 *   no de formas guardadas palabra por palabra; `formas` en la entrada
 *   queda solo para excepciones declaradas.
 * - El calificador hereda el caso de su núcleo por concordancia.
 * - Léxico, sistema de casos y paradigma pronominal son tres inventarios
 *   separados; el resumen devuelve el triple real de la lengua.
 */

import type { ConlangCase, ConlangDocument, ConlangLexiconEntry } from './conlangDocImporter';

export type RolBase = 'actor' | 'paciente' | 'calificador' | 'circunstancia';
export type MarcadoEnchufe = 'caso' | 'particula' | 'orden' | 'fusion' | 'concordancia' | 'cero';

export interface EnchufeDef {
    /** Nombre del caso en la lengua, tal cual su archivo (p. ej. "ABLATIVO 2"). */
    nombre: string;
    /** Glosa en lenguaje llano, del archivo de la lengua (p. ej. "desde"). */
    glosa: string;
    /** Rol base, solo para la plantilla de orden de la cláusula. */
    rolBase: RolBase;
    /** Cómo se marca ESTE enchufe (no todo el rol). */
    marcado: MarcadoEnchufe;
    /** Sufijo del inventario tal cual el archivo (p. ej. "-[a]r"), si marcado='caso'. */
    sufijo?: string;
    /** Partícula del inventario (p. ej. "ar"), si marcado='particula'. */
    particula?: string;
}

export interface PerfilLengua {
    nombre: string;
    /** Plantilla de orden con letras A V P C Q (actor, verbo, paciente, circunstancia, calificador). */
    orden: string;
    /** Clave = nombre del caso en la lengua. Los que la lengua tenga, sin tope. */
    enchufes: Record<string, EnchufeDef>;
}

export interface PiezaClausula {
    id: string;
    /** Nombre del caso en la lengua; debe existir en perfil.enchufes. */
    enchufe: string;
    /** Forma o significado exacto de una entrada del léxico. */
    lex: string;
    /** Calificadores: concuerdan con esta pieza, heredan su caso. */
    calificadores?: { lex: string }[];
    /** Cláusula anidada que califica a esta pieza (relativa, etc.). */
    anidada?: Clausula;
}

export interface Clausula {
    /** Forma o significado exacto del verbo en el léxico. */
    accion: string;
    /** Forma verbal declarada (excepción); si falta, hueco honesto. */
    formaVerbal?: string;
    piezas: PiezaClausula[];
}

export interface Hueco {
    falta: string;
    detalle: string;
}

export interface Pregunta {
    kind: 'enchufe-inexistente' | 'forma-duplicada' | 'entrada-duplicada';
    detail: string;
    opciones: string[];
}

export const OPCIONES_CLASIFICACION = ['error', 'excepción válida', 'homofonía intencional'];

export interface Realizacion {
    tokens: string[];
    texto: string;
    glosa: { palabra: string; glosa: string }[];
    huecos: Hueco[];
    preguntas: Pregunta[];
}

/** Los tres inventarios de la lengua, contados por separado: el triple real. */
export function resumenInventarios(doc: ConlangDocument): {
    entradas: number;
    casos: number;
    pronombres: number;
} {
    return {
        entradas: doc.lexicon.length,
        casos: doc.cases.length,
        pronombres: doc.pronouns.length,
    };
}

/** ¿Caben todos los casos reales de la lengua en el perfil, sin colapsar? */
export function validarInventario(casosReales: string[], perfil: PerfilLengua) {
    const enPerfil = Object.keys(perfil.enchufes);
    const faltan = casosReales.filter((c) => !perfil.enchufes[c]);
    const sobran = enPerfil.filter((c) => !casosReales.includes(c));
    return {
        casosReales: casosReales.length,
        enchufesEnPerfil: enPerfil.length,
        faltan,
        sobran,
        cabenTodos: faltan.length === 0 && sobran.length === 0,
    };
}

const SIN_MARCA = /sin\s+(sufijo|marca)|^-?[ø∅]$|^—$|^-$/i;

/**
 * Construye el perfil desde el inventario de casos del documento importado:
 * un enchufe por caso nombrado, con su glosa y su sufijo del archivo.
 * El rol base y las partículas las declara quien conoce la lengua; por
 * defecto todo caso no actor/paciente es circunstancia, y un singular
 * «sin sufijo» se marca cero (la palabra tal cual, sin hueco falso).
 */
export function perfilDesdeDocumento(
    nombre: string,
    orden: string,
    doc: ConlangDocument,
    opciones: {
        rolDe?: (caso: ConlangCase) => RolBase;
        particulaDe?: (caso: ConlangCase) => string | undefined;
    } = {},
): PerfilLengua {
    const enchufes: Record<string, EnchufeDef> = {};
    for (const caso of doc.cases) {
        const particula = opciones.particulaDe?.(caso);
        const marcado: MarcadoEnchufe = particula
            ? 'particula'
            : SIN_MARCA.test(caso.singular.trim())
              ? 'cero'
              : 'caso';
        enchufes[caso.nombre] = {
            nombre: caso.nombre,
            glosa: caso.glosa,
            rolBase: opciones.rolDe?.(caso) ?? 'circunstancia',
            marcado,
            sufijo: marcado === 'caso' ? caso.singular : undefined,
            particula,
        };
    }
    return { nombre, orden, enchufes };
}

const VOCALES = 'aeiouáéíóúàèìòùäëïöüâêîôûæœ';

/**
 * Declina desde la regla: aplica el sufijo del inventario con eufonía
 * mínima y determinista. Notación del archivo: «-[a]r» = sufijo -r con
 * vocal de enlace [a], que solo aparece si la raíz termina en consonante;
 * si la raíz termina en la misma vocal del sufijo, se elide una.
 * «[v]» es la vocal armónica de QUAVANOL: no es una v literal, es una
 * copia de la última vocal de la raíz (p. ej. alor + -[v]vai → alorovai).
 * Devuelve null si el sufijo no es aplicable como regla (hueco honesto).
 * La marca cero se reconoce con el mismo criterio SIN_MARCA que usa
 * perfilDesdeDocumento: «-∅», «sin sufijo», «—» o «-» no pegan nada y la
 * forma es la raíz tal cual. Antes esta ruta pública no lo reconocía y
 * declinarPorRegla('fo', '-∅') devolvía «fo∅» (gauntlet de Hermes).
 */
export function declinarPorRegla(raiz: string, sufijo: string): string | null {
    if (SIN_MARCA.test(sufijo.trim())) return raiz;
    const limpio = sufijo.trim().replace(/^-/, '');
    if (!limpio || /\s/.test(limpio)) return null;
    const enlace = limpio.match(/^\[([^\]]+)\](.*)$/);
    const terminaEnVocal = VOCALES.includes(raiz.slice(-1).toLowerCase());
    let cuerpo: string;
    if (enlace) {
        let vocalEnlace = enlace[1];
        if (vocalEnlace.toLowerCase() === 'v') {
            const ultimaVocal = [...raiz.toLowerCase()].reverse().find((c) => VOCALES.includes(c));
            if (!ultimaVocal) return null;
            vocalEnlace = ultimaVocal;
        }
        cuerpo = (terminaEnVocal ? '' : vocalEnlace) + enlace[2];
    } else {
        cuerpo = limpio.replace(/[[\]]/g, '');
    }
    if (!cuerpo) return raiz;
    // Elisión: raíz y sufijo comparten vocal en la junta.
    if (
        terminaEnVocal &&
        VOCALES.includes(cuerpo[0].toLowerCase()) &&
        raiz.slice(-1).toLowerCase() === cuerpo[0].toLowerCase()
    ) {
        cuerpo = cuerpo.slice(1);
    }
    return raiz + cuerpo;
}

function buscar(lexico: ConlangLexiconEntry[], ref: string): ConlangLexiconEntry[] {
    return lexico.filter((e) => e.forma === ref || e.significado === ref);
}

const LETRA: Record<RolBase, string> = {
    actor: 'A',
    paciente: 'P',
    circunstancia: 'C',
    calificador: 'Q',
};

/**
 * Realiza una cláusula: ordena las piezas según la plantilla, declina por
 * regla o por excepción declarada, hereda la concordancia del calificador
 * y reporta huecos y preguntas sin inventar ninguna forma.
 */
export function realizarClausula(
    clausula: Clausula,
    perfil: PerfilLengua,
    lexico: ConlangLexiconEntry[],
    formasExcepcion: Record<string, Record<string, string>> = {},
): Realizacion {
    const tokens: string[] = [];
    const glosa: { palabra: string; glosa: string }[] = [];
    const huecos: Hueco[] = [];
    const preguntas: Pregunta[] = [];
    const emitir = (palabra: string, g: string) => {
        tokens.push(palabra);
        glosa.push({ palabra, glosa: g });
    };

    const verbos = buscar(lexico, clausula.accion);
    const verbo = verbos[0];
    if (verbos.length > 1) {
        preguntas.push({
            kind: 'forma-duplicada',
            detail: `«${clausula.accion}» coincide con ${verbos.length} entradas; se usa la primera (${verbo.forma}: ${verbo.significado}).`,
            opciones: OPCIONES_CLASIFICACION,
        });
    }
    let formaVerbal: string | null = clausula.formaVerbal ?? null;
    if (!verbo) {
        huecos.push({ falta: `no hay entrada para la acción «${clausula.accion}»`, detalle: 'no se inventa' });
    } else if (!formaVerbal) {
        huecos.push({
            falta: `falta la forma verbal de «${verbo.forma}» (${verbo.significado})`,
            detalle: 'el archivo guarda raíz + regla; declara la forma o la regla de tiempo/persona',
        });
    }

    const formaDe = (
        entrada: ConlangLexiconEntry,
        def: EnchufeDef,
    ): { forma: string; porRegla: boolean } | null => {
        const excepcion = formasExcepcion[entrada.forma]?.[def.nombre];
        if (excepcion) return { forma: excepcion, porRegla: false };
        if (def.marcado === 'cero' || def.marcado === 'particula' || def.marcado === 'orden') {
            return { forma: entrada.forma, porRegla: false };
        }
        if (def.sufijo) {
            const derivada = declinarPorRegla(entrada.forma.replace(/-$/, ''), def.sufijo);
            if (derivada) return { forma: derivada, porRegla: true };
        }
        return null;
    };

    const emitirPieza = (pieza: PiezaClausula) => {
        const def = perfil.enchufes[pieza.enchufe];
        if (!def) {
            preguntas.push({
                kind: 'enchufe-inexistente',
                detail: `el enchufe «${pieza.enchufe}» no existe en el inventario de ${perfil.nombre}`,
                opciones: OPCIONES_CLASIFICACION,
            });
            return;
        }
        const candidatas = buscar(lexico, pieza.lex);
        const entrada = candidatas[0];
        if (!entrada) {
            huecos.push({ falta: `no hay entrada para «${pieza.lex}»`, detalle: `enchufe ${def.nombre}` });
            return;
        }
        if (candidatas.length > 1) {
            preguntas.push({
                kind: 'forma-duplicada',
                detail: `«${pieza.lex}» coincide con ${candidatas.length} entradas (${candidatas
                    .map((c) => `${c.forma}: ${c.significado}`)
                    .join('; ')}); se usa la primera.`,
                opciones: OPCIONES_CLASIFICACION,
            });
        }
        if (def.marcado === 'particula') {
            if (def.particula) emitir(def.particula, `marca de ${def.nombre} (${def.glosa})`);
            else
                huecos.push({
                    falta: `el enchufe ${def.nombre} marca con partícula pero el perfil no dice cuál`,
                    detalle: pieza.id,
                });
        }
        const resuelta = formaDe(entrada, def);
        if (resuelta) {
            emitir(
                resuelta.forma,
                `${entrada.significado} [${def.nombre}: ${def.glosa}${resuelta.porRegla ? ', por regla' : ''}]`,
            );
        } else {
            huecos.push({
                falta: `falta la forma de caso «${def.nombre}» de «${entrada.forma}» (${entrada.significado})`,
                detalle: 'sin sufijo aplicable en el inventario ni excepción declarada; no se inventa',
            });
            emitir(entrada.forma, `${entrada.significado} [${def.nombre}: ${def.glosa}, sin marca]`);
        }
        for (const cal of pieza.calificadores ?? []) {
            const calEntrada = buscar(lexico, cal.lex)[0];
            if (!calEntrada) {
                huecos.push({ falta: `no hay entrada para el calificador «${cal.lex}»`, detalle: pieza.id });
                continue;
            }
            // Concordancia: hereda el caso del núcleo, declarado una vez.
            const calResuelta = formaDe(calEntrada, def);
            if (calResuelta) {
                emitir(
                    calResuelta.forma,
                    `${calEntrada.significado} [concuerda en ${def.nombre} con ${entrada.significado}${calResuelta.porRegla ? ', por regla' : ''}]`,
                );
            } else {
                huecos.push({
                    falta: `falta la forma de concordancia «${def.nombre}» de «${calEntrada.forma}» (${calEntrada.significado})`,
                    detalle: `heredaría el caso de «${entrada.forma}»; no se inventa`,
                });
                emitir(calEntrada.forma, `${calEntrada.significado} [concordancia ${def.nombre} heredada, sin marca]`);
            }
        }
        if (pieza.anidada) {
            const sub = realizarClausula(pieza.anidada, perfil, lexico, formasExcepcion);
            for (const g of sub.glosa) emitir(g.palabra, g.glosa);
            huecos.push(...sub.huecos);
            preguntas.push(...sub.preguntas);
        }
    };

    // La plantilla puede venir compacta («AVPC») o espaciada («A V P C»):
    // se recorre letra a letra para que la realización una los tokens con
    // espacios en ambos casos. El perfil guarda el orden tal cual se
    // declaró; su ida y vuelta Markdown no cambia.
    for (const letra of perfil.orden.replace(/\s+/g, '')) {
        if (letra === 'V') {
            if (formaVerbal && verbo) emitir(formaVerbal, `${verbo.significado} (acción)`);
            continue;
        }
        for (const pieza of clausula.piezas) {
            const def = perfil.enchufes[pieza.enchufe];
            if (def && LETRA[def.rolBase] === letra) emitirPieza(pieza);
        }
    }
    // Piezas cuyo enchufe no existe: pregunta inmediata, nunca silencio.
    for (const pieza of clausula.piezas) {
        if (!perfil.enchufes[pieza.enchufe]) emitirPieza(pieza);
    }

    return { tokens, texto: tokens.join(' ') + '.', glosa, huecos, preguntas };
}

/**
 * Auditoría de formas duplicadas. Una forma no colisiona consigo misma:
 * solo se pregunta cuando la misma forma aparece en entradas distintas
 * (corrección al auditar() de Mistral, que marcaba su propio pronombre
 * demo contra su nominativo).
 */
export function auditarFormas(lexico: ConlangLexiconEntry[]): Pregunta[] {
    const porForma = new Map<string, ConlangLexiconEntry[]>();
    for (const entrada of lexico) {
        const lista = porForma.get(entrada.forma) ?? [];
        lista.push(entrada);
        porForma.set(entrada.forma, lista);
    }
    const preguntas: Pregunta[] = [];
    for (const [forma, entradas] of porForma) {
        if (entradas.length < 2) continue;
        const significados = new Set(entradas.map((e) => e.significado));
        preguntas.push({
            kind: significados.size === 1 ? 'entrada-duplicada' : 'forma-duplicada',
            detail: `«${forma}» aparece ${entradas.length} veces (${entradas
                .map((e) => `${e.significado}, línea ${e.line}`)
                .join('; ')}).`,
            opciones: OPCIONES_CLASIFICACION,
        });
    }
    return preguntas;
}

/** Serializa el perfil a Markdown legible: enchufes nombrados, ida y vuelta. */
export function exportarPerfilMd(perfil: PerfilLengua): string {
    const lineas = [`# Perfil: ${perfil.nombre}`, `Orden: ${perfil.orden}`, '', '## Enchufes'];
    for (const def of Object.values(perfil.enchufes)) {
        const extra = def.sufijo ? ` | sufijo: ${def.sufijo}` : def.particula ? ` | partícula: ${def.particula}` : '';
        lineas.push(`- ${def.nombre} (${def.glosa}) | rol: ${def.rolBase} | marcado: ${def.marcado}${extra}`);
    }
    return lineas.join('\n') + '\n';
}

/** Reimporta el Markdown de exportarPerfilMd; la ida y vuelta es idéntica. */
export function importarPerfilMd(md: string): PerfilLengua {
    const nombre = md.match(/^# Perfil: (.+)$/m)?.[1] ?? '';
    const orden = md.match(/^Orden: (.+)$/m)?.[1] ?? '';
    const enchufes: Record<string, EnchufeDef> = {};
    for (const linea of md.split('\n')) {
        if (!linea.startsWith('- ')) continue;
        // Parseo estructural: la glosa real puede contener paréntesis
        // (p. ej. «Posesión, relación ('de')» u «Objeto indirecto
        // (a/para)»), así que la línea se corta por los separadores
        // « | rol: » / « | marcado: » y la glosa es lo que va entre el
        // primer « (» tras el nombre y el «)» final de la cabecera.
        // Cortar en el primer ')' perdía esos enchufes en silencio
        // (auditoría con datos reales 2026-12-26: KWZVAZGOR 9→3,
        // GARDIM 7→2).
        const sepRol = linea.lastIndexOf(' | rol: ');
        if (sepRol < 0) continue;
        const cabecera = linea.slice(2, sepRol);
        const resto = linea.slice(sepRol + ' | rol: '.length);
        const mResto = resto.match(/^(\w+) \| marcado: (\w+)(?: \| (sufijo|partícula): (.+))?$/);
        const abre = cabecera.indexOf(' (');
        if (!mResto || abre < 0 || !cabecera.endsWith(')')) continue;
        const [, rolBase, marcado, tipoExtra, valorExtra] = mResto;
        const nombreCaso = cabecera.slice(0, abre);
        enchufes[nombreCaso] = {
            nombre: nombreCaso,
            glosa: cabecera.slice(abre + 2, -1),
            rolBase: rolBase as RolBase,
            marcado: marcado as MarcadoEnchufe,
            sufijo: tipoExtra === 'sufijo' ? valorExtra : undefined,
            particula: tipoExtra === 'partícula' ? valorExtra : undefined,
        };
    }
    return { nombre, orden, enchufes };
}
