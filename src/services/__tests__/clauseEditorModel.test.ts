import { describe, expect, it } from 'vitest';
import {
    LEXICO_EJEMPLO,
    PERFIL_EJEMPLO,
    actualizarPieza,
    adaptarLexico,
    agregarCalificador,
    agregarPieza,
    clausulaDesdeEstado,
    crearEstadoInicial,
    exportarClausulaMd,
    fijarAccion,
    fijarFormaVerbal,
    fijarPerfil,
    importarClausulaMd,
    perfilAMarkdown,
    perfilDesdeMarkdown,
    quitarPieza,
    realizarDesdeEstado,
    type ClauseEditorState,
} from '../clauseEditorModel';
import type { LexiconEntry } from '../../types';

const entradaApp = (lexema: string, significado: string, raiz = ''): LexiconEntry => ({
    ID: `id-${lexema}`,
    Raíz: raiz,
    Léxema: lexema ? [lexema] : [],
    Categoría: 'sustantivo',
    Significado: significado ? [significado] : [],
    extraData: {},
});

/** Estado con la cláusula de ejemplo armada por selección de piezas. */
const estadoArmado = (): ClauseEditorState => {
    let estado = crearEstadoInicial();
    // La pieza inicial es el primer enchufe (Nominativo).
    estado = actualizarPieza(estado, estado.piezas[0].id, { lex: 'sol' });
    estado = agregarPieza(estado, 'Acusativo');
    const acusativo = estado.piezas[estado.piezas.length - 1];
    estado = actualizarPieza(estado, acusativo.id, { lex: 'luna' });
    estado = fijarAccion(estado, 'mira');
    return estado;
};

describe('adaptarLexico: del formato de la app al del motor', () => {
    it('toma el primer léxema y el primer significado, con línea de origen', () => {
        const adaptado = adaptarLexico([entradaApp('sol', 'sol'), entradaApp('luna', 'luna')]);
        expect(adaptado).toHaveLength(2);
        expect(adaptado[0]).toMatchObject({ forma: 'sol', significado: 'sol', line: 1 });
        expect(adaptado[1]).toMatchObject({ forma: 'luna', significado: 'luna', line: 2 });
    });

    it('sin léxema usa la raíz; sin forma alguna, la entrada se omite', () => {
        const adaptado = adaptarLexico([
            { ...entradaApp('', 'raíz sola'), Raíz: 'kor' },
            { ...entradaApp('', ''), Raíz: '  ' },
        ]);
        expect(adaptado).toHaveLength(1);
        expect(adaptado[0].forma).toBe('kor');
    });
});

describe('flujo del editor: selección de piezas → cláusula → realización', () => {
    it('sin forma verbal declarada, el verbo es un hueco honesto y no se emite', () => {
        const r = realizarDesdeEstado(estadoArmado(), LEXICO_EJEMPLO);
        // Nominativo cero: «sol» tal cual. Acusativo -[a]r sobre «luna»
        // (termina en vocal: la vocal de enlace no aparece) → «lunar».
        expect(r.texto).toBe('sol lunar.');
        expect(r.huecos.some((h) => h.falta.includes('forma verbal'))).toBe(true);
    });

    it('con forma verbal declarada, la oración sale completa y sin huecos', () => {
        const estado = fijarFormaVerbal(estadoArmado(), 'miró');
        const r = realizarDesdeEstado(estado, LEXICO_EJEMPLO);
        expect(r.texto).toBe('sol miró lunar.');
        expect(r.huecos).toHaveLength(0);
        expect(r.preguntas).toHaveLength(0);
    });

    it('el calificador concuerda: hereda el caso de su pieza', () => {
        let estado = estadoArmado();
        const acusativo = estado.piezas.find((p) => p.enchufe === 'Acusativo')!;
        estado = agregarCalificador(estado, acusativo.id, 'grande');
        const r = realizarDesdeEstado(estado, LEXICO_EJEMPLO);
        expect(r.texto).toContain('grander');
        expect(r.glosa.some((g) => g.glosa.includes('concuerda en Acusativo'))).toBe(true);
    });

    it('las piezas sin palabra no se enchufan a la cláusula', () => {
        let estado = estadoArmado();
        estado = agregarPieza(estado, 'Locativo'); // queda sin lex
        const clausula = clausulaDesdeEstado(estado);
        expect(clausula.piezas).toHaveLength(2);
    });

    it('quitar una pieza la saca de la realización', () => {
        let estado = estadoArmado();
        const acusativo = estado.piezas.find((p) => p.enchufe === 'Acusativo')!;
        estado = quitarPieza(estado, acusativo.id);
        const r = realizarDesdeEstado(estado, LEXICO_EJEMPLO);
        expect(r.texto).toBe('sol.');
    });

    it('un enchufe que el perfil nuevo ya no tiene se vuelve pregunta, no silencio', () => {
        let estado = estadoArmado();
        estado = fijarPerfil(estado, {
            nombre: 'Otra',
            orden: 'A V P C',
            enchufes: { Nominativo: PERFIL_EJEMPLO.enchufes.Nominativo },
        });
        const r = realizarDesdeEstado(estado, LEXICO_EJEMPLO);
        expect(r.preguntas.some((p) => p.kind === 'enchufe-inexistente')).toBe(true);
    });
});

describe('ida y vuelta por la capa de estado', () => {
    it('la cláusula exportada a Markdown se reimporta al mismo estado', () => {
        let estado = fijarFormaVerbal(estadoArmado(), 'miró');
        const acusativo = estado.piezas.find((p) => p.enchufe === 'Acusativo')!;
        estado = agregarCalificador(estado, acusativo.id, 'grande');

        const md = exportarClausulaMd(estado);
        const reimportado = importarClausulaMd(md, estado.perfil);

        expect(reimportado.accion).toBe(estado.accion);
        expect(reimportado.formaVerbal).toBe(estado.formaVerbal);
        expect(clausulaDesdeEstado(reimportado)).toEqual(clausulaDesdeEstado(estado));
        expect(realizarDesdeEstado(reimportado, LEXICO_EJEMPLO).texto).toBe(
            realizarDesdeEstado(estado, LEXICO_EJEMPLO).texto,
        );
    });

    it('el perfil va y vuelve por Markdown sin perder enchufes', () => {
        const estado = crearEstadoInicial();
        const reimportado = perfilDesdeMarkdown(perfilAMarkdown(estado));
        expect(reimportado).toEqual(PERFIL_EJEMPLO);
    });
});
