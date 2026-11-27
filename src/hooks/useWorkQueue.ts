import { useState, useCallback, useMemo } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { LexiconEntry, WorkQueueItem, GenerationMode, MissingWord, GenerativeProfile, InflectionProfile } from '../types';
import type { AppTabId } from '../utils/appTabs';
import { generateRootAndLexeme } from '../services/geminiService';
import { generateWordPool } from '../services/phoneticGenerator';
import { loadCoreLexicon, assignSemantics } from '../data/coreLexicon';
import type { AssignedWord } from '../types/coreLexicon';

type GeneratedBatchEntry = { Significado: string; Categoría: string; Raíz: string; Léxema: string[] };

export function useWorkQueue(options: {
    getLexiconSample: (count: number) => LexiconEntry[];
    activeInflectionProfile: InflectionProfile;
    activeLexicon: LexiconEntry[];
    generativeProfile: GenerativeProfile;
    showNotification: (message: string, type: 'success' | 'error') => void;
    setActiveTab: Dispatch<SetStateAction<AppTabId>>;
    setAiStatus: (status: 'idle' | 'working' | 'complete' | 'error') => void;
}) {
    const { getLexiconSample, activeLexicon, generativeProfile, showNotification, setActiveTab, setAiStatus } = options;

    const [workQueue, setWorkQueue] = useState<WorkQueueItem[]>([]);
    const [queueCursor, setQueueCursor] = useState(0);
    const [auditPreview, setAuditPreview] = useState<AssignedWord[]>([]);
    const [isGeneratingPool, setIsGeneratingPool] = useState(false);
    const [poolGenerated, setPoolGenerated] = useState(0);

    const queueActive = workQueue.length > 0;
    const currentQueueItem = queueActive ? workQueue[Math.min(queueCursor, workQueue.length - 1)] : null;

    const enqueueItems = useCallback((items: { Significado: string; Categoría: string; Raíz?: string; Léxema?: string[] }[]) => {
        if (items.length === 0) return;
        setWorkQueue(prev => {
            const wasEmpty = prev.length === 0;
            const newItems: WorkQueueItem[] = items.map(it => ({
                key: `wq-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                ...it,
            }));
            if (wasEmpty) setQueueCursor(0);
            return [...prev, ...newItems];
        });
    }, []);

    const queueAdvance = useCallback(() => {
        setQueueCursor(prev => Math.min(prev + 1, Math.max(0, workQueue.length - 1)));
    }, [workQueue.length]);

    const queuePrev = useCallback(() => setQueueCursor(prev => Math.max(0, prev - 1)), []);

    const queueTogglePending = useCallback((key: string) => {
        setWorkQueue(prev => prev.map(it => it.key === key ? { ...it, pending: !it.pending } : it));
    }, []);

    const queueRemoveCurrent = useCallback(() => {
        setWorkQueue(prev => {
            const idx = Math.min(queueCursor, prev.length - 1);
            const next = prev.filter((_, i) => i !== idx);
            setQueueCursor(c => Math.min(c, Math.max(0, next.length - 1)));
            return next;
        });
    }, [queueCursor]);

    const queueClear = useCallback(() => {
        setWorkQueue([]);
        setQueueCursor(0);
    }, []);

    const handleEnqueue = useCallback((items: MissingWord[]) => {
        enqueueItems(items.map(it => ({ Significado: it.Significado, Categoría: it.Categoría || 'desconocida' })));
        setActiveTab('workbench');
    }, [enqueueItems, setActiveTab]);

    const handleGenerateBatch = useCallback(async (items: MissingWord[], modes: GenerationMode[]) => {
        if (items.length === 0) return;
        setAiStatus('working');
        try {
            const sample = getLexiconSample(30);
            const CHUNK = 10;
            const results: GeneratedBatchEntry[] = [];
            let failures = 0;
            for (let i = 0; i < items.length; i += CHUNK) {
                const chunk = items.slice(i, i + CHUNK);
                const chunkRes = await Promise.all(chunk.map(async (w): Promise<GeneratedBatchEntry | null> => {
                    const cat = w.Categoría || 'desconocida';
                    try {
                        const r = await generateRootAndLexeme(w.Significado, cat, sample, generativeProfile, modes, activeLexicon);
                        if (!r || (!r.raiz && !r.lexema)) {
                            failures++;
                            return null;
                        }
                        return { Significado: w.Significado, Categoría: cat, Raíz: r.raiz || '', Léxema: r.lexema ? [r.lexema] : [] };
                    } catch {
                        failures++;
                        return null;
                    }
                }));
                results.push(...chunkRes.filter((r): r is GeneratedBatchEntry => r !== null));
            }
            if (results.length === 0) {
                setAiStatus('error');
                showNotification(`No se pudo generar el lote: ${failures} palabra(s) sin resultado. Revisá la configuración del proveedor.`, 'error');
                return;
            }
            setAiStatus('complete');
            enqueueItems(results);
            showNotification(failures > 0
                ? `Lote generado: ${results.length} palabra(s); ${failures} fallaron.`
                : `Lote generado: ${results.length} palabra(s) en la cola de trabajo.`, 'success');
            setActiveTab('workbench');
        } catch (e) {
            setAiStatus('error');
            showNotification('Error generando el lote.', 'error');
        }
    }, [getLexiconSample, generativeProfile, activeLexicon, enqueueItems, showNotification, setActiveTab, setAiStatus]);

    const queueInitialData = useMemo(() => {
        if (!currentQueueItem) return null;
        return {
            Significado: [currentQueueItem.Significado],
            Categoría: currentQueueItem.Categoría,
            Raíz: currentQueueItem.Raíz || '',
            Léxema: currentQueueItem.Léxema && currentQueueItem.Léxema.length ? currentQueueItem.Léxema : [],
        };
    }, [currentQueueItem]);

    // ── Flujo estocástico: Generación → Asignación Semántica → Auditoría ──

    const handleGeneratePool = useCallback(async (count: number) => {
        setIsGeneratingPool(true);
        try {
            // 1. Generar pool fonotáctico estocástico
            const pool = generateWordPool(generativeProfile, count);
            const words = pool.words.map(w => w.form);
            setPoolGenerated(pool.generated);

            // 2. Cargar core lexicon (lazy)
            const coreLexicon = await loadCoreLexicon();

            // 3. Asignar semánticamente
            const assigned = assignSemantics(words, coreLexicon, generativeProfile);

            // 4. Presentar para auditoría
            setAuditPreview(assigned);
            // 'audit' nunca fue un tab valido de `AppTabId`; el pool se revisa en el workbench.
            setActiveTab('workbench');
            showNotification(
                `Pool generado: ${pool.generated} palabras con asignaciones semánticas`,
                'success'
            );
        } catch (e) {
            showNotification(
                e instanceof Error ? e.message : 'Error generando el pool',
                'error'
            );
        } finally {
            setIsGeneratingPool(false);
        }
    }, [generativeProfile, setActiveTab, showNotification]);

    const handleAuditApprove = useCallback((approved: AssignedWord[]) => {
        // Aprobar todas las palabras y encolarlas en el workbench
        const items = approved.map(a => ({
            Significado: a.concept,
            Categoría: a.category,
            Raíz: a.form,
            Léxema: [a.form],
        }));
        enqueueItems(items);
        setAuditPreview([]);
        showNotification(`${approved.length} palabras aprobadas y encoladas en el léxico`, 'success');
        setActiveTab('workbench');
    }, [enqueueItems, setActiveTab, showNotification]);

    const handleAuditReject = useCallback((index: number) => {
        setAuditPreview(prev => prev.map((a, i) =>
            i === index ? { ...a, status: 'rejected' as const } : a
        ));
    }, []);

    const handleAuditEdit = useCallback((index: number, edits: Partial<AssignedWord>) => {
        setAuditPreview(prev => prev.map((a, i) =>
            i === index ? { ...a, ...edits } : a
        ));
    }, []);

    const clearAuditPreview = useCallback(() => {
        setAuditPreview([]);
    }, []);

    return {
        workQueue,
        queueCursor,
        queueActive,
        currentQueueItem,
        enqueueItems,
        queueAdvance,
        queuePrev,
        queueTogglePending,
        queueRemoveCurrent,
        queueClear,
        handleEnqueue,
        handleGenerateBatch,
        handleGeneratePool,
        handleAuditApprove,
        handleAuditReject,
        handleAuditEdit,
        clearAuditPreview,
        queueInitialData,
        setWorkQueue,
        setQueueCursor,
        auditPreview,
        isGeneratingPool,
        poolGenerated,
    };
};
