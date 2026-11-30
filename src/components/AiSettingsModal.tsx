import { useState, useEffect } from 'react';
import XCircleIcon from './icons/XCircleIcon';
import CheckCircleIcon from './icons/CheckCircleIcon';
import AlertTriangleIcon from './icons/AlertTriangleIcon';
import SparkleIcon from './icons/SparkleIcon';
import InfoIcon from './icons/InfoIcon';
import { testAiConnection, loadAIConfig, saveAIConfig, DEFAULT_GEMINI_MODEL, DEFAULT_OLLAMA_MODEL, APP_NAME, APP_VERSION, getDebugLog, clearDebugLog } from '../services/geminiService';
import { PRESET_PROVIDERS, DEFAULT_PROVIDERS, type AIProviderConfig, type ProviderEndpointStyle, type ReasoningEffort, getProviderKeyPrefix } from '../services/aiProviderRegistry';
import { discoverModels } from '../services/modelDiscovery';
import { buildTestProviderConfig, classifyConnectionError, hintFromTestResult } from '../services/connectionTestHints';
import EyeIcon from './icons/EyeIcon';
import EyeOffIcon from './icons/EyeOffIcon';

const ENDPOINT_STYLES: { value: ProviderEndpointStyle; label: string }[] = [
  { value: 'openai-chat', label: 'OpenAI-compatible chat (/v1/chat/completions)' },
  { value: 'openai-completion', label: 'OpenAI-compatible completion (/v1/completions)' },
  { value: 'anthropic-messages', label: 'Anthropic Messages API' },
  { value: 'ollama', label: 'Ollama (/api/generate)' },
  { value: 'gemini', label: 'Google Gemini SDK' },
  { value: 'custom', label: 'Custom (request/response mappers)' },
];


type TestResultState = {
    status: 'idle' | 'success' | 'error';
    message: string;
    details?: string;
};

interface ProviderFormData {
    id: string;
    name: string;
    baseURL: string;
    apiKey: string;
    authHeader: string;
    endpointStyle: ProviderEndpointStyle;
    defaultModel: string;
    models: string[];
    reasoningEffort: ReasoningEffort;
    extraBody: Record<string, unknown>;
    requestTimeoutMs: number;
}

const DEFAULT_REQUEST_TIMEOUT_MS = 180_000;

const emptyProvider = (): ProviderFormData => ({
    id: '',
    name: '',
    baseURL: '',
    apiKey: '',
    authHeader: 'Authorization',
    endpointStyle: 'openai-chat',
    defaultModel: '',
    models: [],
    reasoningEffort: 'off',
    extraBody: {},
    requestTimeoutMs: DEFAULT_REQUEST_TIMEOUT_MS,
});

const AiSettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [providers, setProviders] = useState<AIProviderConfig[]>([]);
    const [activeProviderId, setActiveProviderId] = useState<string>('');
    const [editingProvider, setEditingProvider] = useState<ProviderFormData | null>(null);
    const [isCreating, setIsCreating] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [testResult, setTestResult] = useState<TestResultState>({ status: 'idle', message: '' });
    const [showDebug, setShowDebug] = useState(false);
    const [debugEntries, setDebugEntries] = useState<ReturnType<typeof getDebugLog>>([]);
    const [showApiKey, setShowApiKey] = useState(false);
    const [extraBodyDraft, setExtraBodyDraft] = useState('{}');
    const [extraBodyError, setExtraBodyError] = useState<string | null>(null);
    const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
    const [discovering, setDiscovering] = useState(false);
    const [discoveryError, setDiscoveryError] = useState<string | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);

    const refreshDebug = () => setDebugEntries([...getDebugLog()]);

    useEffect(() => {
        let active = true;
        loadAIConfig().then(config => {
            if (!active) return;
            setProviders(config.providers);
            setActiveProviderId(config.activeProviderId || config.providers[0]?.id || '');
        });
        return () => { active = false; };
    }, []);

    const activeProvider = providers.find(p => p.id === activeProviderId) || null;

    const handleSave = async () => {
        setSaveError(null);
        try {
            const result = await saveAIConfig({
                activeProviderId,
                providers,
            });
            if (result?.ok === true) {
                onClose();
                return;
            }
            setSaveError(result && 'reason' in result ? result.reason : 'No se confirmó el guardado de la configuración.');
        } catch (e: unknown) {
            const error = e instanceof Error ? e : new Error('Error desconocido');
            setSaveError(error.message);
        }
    };

    const handleTest = async () => {
        if (!activeProvider) return;
        setIsTesting(true);
        setTestResult({ status: 'idle', message: '' });
        try {
            const result = await testAiConnection({ providerConfig: activeProvider });
            if (result.success) {
                setTestResult({ status: 'success', message: 'Conexion exitosa.' });
                refreshDebug();
            } else {
                const hint = hintFromTestResult(result);
                setTestResult({
                    status: 'error',
                    message: hint.hint,
                    details: [result.error, result.details].filter(Boolean).join('\n'),
                });
                refreshDebug();
            }
        } catch (e: unknown) {
            const error = e instanceof Error ? e : new Error('Error desconocido');
            setTestResult({
                status: 'error',
                message: classifyConnectionError(error.message).hint,
                details: error.stack,
            });
        } finally {
            setIsTesting(false);
        }
    };

    /**
     * FASE T: probe the *form* configuration without saving it. The config is a
     * fresh copy, so `providers` and the draft itself are never mutated; the
     * per-provider reasoning policy is applied only to this probe.
     */
    const handleTestForm = async () => {
        if (!editingProvider || isTesting || extraBodyError) return;
        setIsTesting(true);
        setTestResult({ status: 'idle', message: '' });
        try {
            const result = await testAiConnection({ providerConfig: buildTestProviderConfig(editingProvider) });
            if (result.success) {
                setTestResult({ status: 'success', message: 'Conexión exitosa (configuración del formulario, sin guardar).' });
            } else {
                const hint = hintFromTestResult(result);
                setTestResult({
                    status: 'error',
                    message: hint.hint,
                    details: [result.error, result.details].filter(Boolean).join('\n'),
                });
            }
            refreshDebug();
        } catch (e: unknown) {
            const error = e instanceof Error ? e : new Error('Error desconocido');
            setTestResult({
                status: 'error',
                message: classifyConnectionError(error.message).hint,
                details: error.stack,
            });
        } finally {
            setIsTesting(false);
        }
    };

    const handleClearDebug = () => {
        clearDebugLog();
        refreshDebug();
    };

    const openForm = (data: ProviderFormData, creating: boolean) => {
        setEditingProvider(data);
        setExtraBodyDraft(JSON.stringify(data.extraBody ?? {}, null, 2));
        setExtraBodyError(null);
        setIsCreating(creating);
        setTestResult({ status: 'idle', message: '' });
        setDiscoveredModels([]);
        setDiscoveryError(null);
        setDiscovering(false);
    };

    const startCreateProvider = () => {
        openForm(emptyProvider(), true);
    };

    const startEditProvider = (provider: AIProviderConfig) => {
        openForm({
            id: provider.id,
            name: provider.name,
            baseURL: provider.baseURL,
            apiKey: provider.apiKey,
            authHeader: provider.authHeader,
            endpointStyle: provider.endpointStyle,
            defaultModel: provider.defaultModel,
            models: provider.models,
            reasoningEffort: provider.reasoningEffort || 'off',
            extraBody: provider.extraBody ?? {},
            requestTimeoutMs: provider.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS,
        }, false);
    };

    const closeForm = () => {
        setEditingProvider(null);
        setIsCreating(false);
        setExtraBodyDraft('{}');
        setExtraBodyError(null);
        setDiscoveredModels([]);
        setDiscoveryError(null);
        setDiscovering(false);
    };

    const handleDiscoverModels = async () => {
        if (!editingProvider || discovering) return;
        setDiscovering(true);
        setDiscoveryError(null);
        const result = await discoverModels({
            id: editingProvider.id || 'form-preview',
            name: editingProvider.name,
            baseURL: editingProvider.baseURL,
            apiKey: editingProvider.apiKey,
            authHeader: editingProvider.authHeader,
            endpointStyle: editingProvider.endpointStyle,
            defaultModel: editingProvider.defaultModel,
            models: editingProvider.models,
            reasoningEffort: editingProvider.reasoningEffort,
            extraBody: editingProvider.extraBody,
            requestTimeoutMs: editingProvider.requestTimeoutMs,
        });
        setDiscovering(false);
        if (result.error) {
            setDiscoveryError(result.error);
            return;
        }
        setDiscoveredModels(result.models);
        if (result.models.length) {
            setEditingProvider(current => {
                if (!current) return current;
                const keep = current.defaultModel && result.models.includes(current.defaultModel);
                return {
                    ...current,
                    models: result.models,
                    defaultModel: keep ? current.defaultModel : result.models[0],
                };
            });
        }
    };

    const saveEditingProvider = () => {
        if (!editingProvider || extraBodyError) return;
        const saved: AIProviderConfig = {
            ...editingProvider,
            id: editingProvider.id || `custom-${Date.now()}`,
            extraBody: editingProvider.extraBody,
            requestTimeoutMs: editingProvider.requestTimeoutMs,
        };
        setProviders(prev => {
            const exists = prev.find(p => p.id === saved.id);
            return exists
                ? prev.map(p => p.id === saved.id ? saved : p)
                : [...prev, saved];
        });
        closeForm();
    };

    const handleReasoningEffortChange = (value: ReasoningEffort) => {
        if (editingProvider) {
            updateEditingProvider({ reasoningEffort: value });
        } else if (activeProvider) {
            updateActiveProvider({ reasoningEffort: value });
        }
    };

    const deleteProvider = (id: string) => {
        setProviders(prev => prev.filter(p => p.id !== id));
        setActiveProviderId(prev => prev === id ? (providers[0]?.id || '') : prev);
    };

    const applyPreset = (preset: AIProviderConfig) => {
        const exists = providers.find(p => p.id === preset.id);
        const newProvider: AIProviderConfig = exists
            ? { ...preset, apiKey: exists.apiKey }
            : { ...preset, apiKey: '' };
        setProviders(prev => {
            if (exists) {
                return prev.map(p => p.id === preset.id ? newProvider : p);
            }
            return [...prev, newProvider];
        });
        setActiveProviderId(preset.id);
    };

    const updateActiveProvider = (patch: Partial<AIProviderConfig>) => {
        if (!activeProvider) return;
        setProviders(prev => prev.map(p => p.id === activeProvider.id ? { ...p, ...patch } : p));
    };

    // --- Live validation helpers for the active provider's API Key ---
    const INVALID_KEY_CHARS = /["'`\s\r\n]/;

    const getApiKeyWarnings = (apiKey: string): string[] => {
        const warnings: string[] = [];
        if (!apiKey) return warnings;

        // 1. Invalid characters (quotes, spaces, newlines)
        if (INVALID_KEY_CHARS.test(apiKey)) {
            warnings.push('Se limpiarán caracteres inválidos al guardar');
        }

        // 2. Wrong provider prefix (non-blocking hint)
        const expectedPrefix = getProviderKeyPrefix(activeProvider?.id || '');
        if (expectedPrefix && apiKey && !apiKey.startsWith(expectedPrefix)) {
            const providerLabel = activeProvider?.name || activeProvider?.id || 'este proveedor';
            warnings.push(`Esta key parece de otro proveedor (se espera prefijo "${expectedPrefix}" para ${providerLabel})`);
        }

        return warnings;
    };

    const updateEditingProvider = (patch: Partial<ProviderFormData>) => {
        if (!editingProvider) return;
        setEditingProvider({ ...editingProvider, ...patch });
    };

    const updateExtraBodyDraft = (text: string) => {
        setExtraBodyDraft(text);
        try {
            const parsed: unknown = JSON.parse(text);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                throw new Error('Debe ser un objeto JSON');
            }
            // JSON.parse returns an unshaped object; provider bodies accept arbitrary keys.
            updateEditingProvider({ extraBody: parsed as Record<string, unknown> });
            setExtraBodyError(null);
        } catch (error) {
            setExtraBodyError(error instanceof Error ? error.message : 'JSON inválido');
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background-dark/80 backdrop-blur-sm p-4">
            <div className="bg-surface-dark border border-border-dark rounded-xl shadow-glow w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden animate-scale-in">

                {/* Header */}
                <div className="flex items-center justify-between p-4 border-b border-border-dark bg-surface-dark/50">
                    <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
                        <SparkleIcon className="w-6 h-6 text-accent" />
                        Configuracion de IA
                    </h2>
                    <button onClick={onClose} className="p-1 rounded-full text-text-secondary hover:text-white hover:bg-white/5 transition-colors">
                        <XCircleIcon className="w-6 h-6" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6">
                    <div className="text-xs text-text-secondary bg-background/50 p-2 rounded border border-subtle">
                        {APP_NAME} v{APP_VERSION} — Las llamadas a la API incluyen identificacion de aplicacion.
                    </div>

                    {/* Providers list */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <label className="block text-sm font-medium text-text-secondary">Proveedores</label>
                            <button onClick={startCreateProvider} className="text-xs px-2 py-1 rounded-md bg-accent/20 text-accent hover:bg-accent/30 transition-colors">
                                + Agregar proveedor
                            </button>
                        </div>
                        <div className="space-y-2">
                            {providers.map(provider => (
                                <div key={provider.id} className={`flex items-center gap-2 p-2 rounded-md border ${activeProviderId === provider.id ? 'border-accent bg-accent/10' : 'border-subtle bg-background/50'}`}>
                                    <button onClick={() => setActiveProviderId(provider.id)} className="flex-1 text-left text-sm text-text-primary">
                                        <div className="font-medium">{provider.name}</div>
                                        <div className="text-xs text-text-secondary">{provider.baseURL} · {provider.defaultModel}</div>
                                    </button>
                                    <button onClick={() => startEditProvider(provider)} className="text-text-secondary hover:text-text-primary text-xs px-2 py-1 rounded hover:bg-white/5">
                                        Editar
                                    </button>
                                    <button onClick={() => deleteProvider(provider.id)} className="text-text-secondary hover:text-danger text-xs px-2 py-1 rounded hover:bg-white/5">
                                        Eliminar
                                    </button>
                                </div>
                            ))}
                            {providers.length === 0 && (
                                <p className="text-xs text-text-secondary italic">No hay proveedores configurados. Agrega uno o elige un preset.</p>
                            )}
                        </div>
                    </div>

                    {/* Presets */}
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-text-secondary">Presets</label>
                        <div className="flex flex-wrap gap-2">
                            {PRESET_PROVIDERS.map(preset => (
                                <button key={preset.id} onClick={() => applyPreset(preset)} className="text-xs px-2 py-1 rounded-md border border-subtle text-text-secondary hover:text-text-primary hover:border-accent transition-colors">
                                    {preset.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Provider form (create / edit) */}
                    {editingProvider && (
                        <div className="space-y-4 animate-fade-in border border-accent/40 rounded-md p-4 bg-background/30" data-testid="provider-form">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-text-primary">
                                    {isCreating ? 'Nuevo proveedor' : 'Editar proveedor'}
                                </h3>
                                <span className="text-xs text-text-secondary">Editar no cambia el proveedor activo</span>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-name" className="block text-sm font-medium text-text-secondary">Nombre</label>
                                <input id="form-provider-name" aria-label="Nombre" type="text" value={editingProvider.name}
                                    onChange={e => updateEditingProvider({ name: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-baseurl" className="block text-sm font-medium text-text-secondary">Base URL</label>
                                <input id="form-provider-baseurl" aria-label="Base URL" type="text" value={editingProvider.baseURL}
                                    onChange={e => updateEditingProvider({ baseURL: e.target.value })}
                                    placeholder="https://..."
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-endpoint" className="block text-sm font-medium text-text-secondary">Endpoint style</label>
                                <select id="form-provider-endpoint" aria-label="Endpoint style" value={editingProvider.endpointStyle}
                                    onChange={e => updateEditingProvider({ endpointStyle: e.target.value as ProviderEndpointStyle })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent">
                                    {ENDPOINT_STYLES.map(style => (
                                        <option key={style.value} value={style.value}>{style.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-authheader" className="block text-sm font-medium text-text-secondary">Auth header</label>
                                <input id="form-provider-authheader" aria-label="Auth header" type="text" value={editingProvider.authHeader}
                                    onChange={e => updateEditingProvider({ authHeader: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-apikey" className="block text-sm font-medium text-text-secondary">API Key</label>
                                <div className="relative">
                                    <input id="form-provider-apikey" aria-label="API Key" type={showApiKey ? 'text' : 'password'}
                                        value={editingProvider.apiKey}
                                        onChange={e => updateEditingProvider({ apiKey: e.target.value })}
                                        placeholder="sk-..."
                                        className="w-full bg-background border border-subtle rounded-md px-3 py-2 pr-10 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                                    <button type="button" onClick={() => setShowApiKey(v => !v)}
                                        aria-label={showApiKey ? 'Ocultar API key' : 'Mostrar API key'}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary">
                                        {showApiKey ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-model" className="block text-sm font-medium text-text-secondary">Modelo</label>
                                <input id="form-provider-model" aria-label="Modelo" type="text" value={editingProvider.defaultModel} list="form-provider-discovered-models"
                                    onChange={e => updateEditingProvider({ defaultModel: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                                <datalist id="form-provider-discovered-models">
                                    {discoveredModels.map(model => <option key={model} value={model} />)}
                                </datalist>
                                <button type="button" onClick={() => void handleDiscoverModels()} disabled={discovering || !editingProvider.baseURL.trim()}
                                    className="text-xs px-3 py-1 rounded-md border border-accent text-accent hover:bg-accent/10 transition-colors disabled:opacity-50">
                                    {discovering ? 'Obteniendo modelos…' : 'Obtener modelos'}
                                </button>
                                {discoveryError && <p className="text-xs text-danger" role="alert">{discoveryError}</p>}
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-models" className="block text-sm font-medium text-text-secondary">Modelos (separados por coma)</label>
                                <input id="form-provider-models" aria-label="Modelos" type="text" value={editingProvider.models.join(', ')} list="form-provider-discovered-models"
                                    onChange={e => updateEditingProvider({ models: e.target.value.split(',').map(m => m.trim()).filter(Boolean) })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-reasoning" className="block text-sm font-medium text-text-secondary">Reasoning effort</label>
                                <select id="form-provider-reasoning" aria-label="Reasoning effort" value={editingProvider.reasoningEffort}
                                    onChange={e => handleReasoningEffortChange(e.target.value as ReasoningEffort)}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent">
                                    <option value="off">Off (no reasoning parameter sent)</option>
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-extrabody" className="block text-sm font-medium text-text-secondary">extraBody (JSON)</label>
                                <textarea id="form-provider-extrabody" aria-label="extraBody" rows={4} value={extraBodyDraft}
                                    onChange={e => updateExtraBodyDraft(e.target.value)}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 font-mono text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                                {extraBodyError && (
                                    <p className="text-xs text-danger" role="alert">JSON inválido: {extraBodyError}</p>
                                )}
                            </div>
                            <div className="space-y-2">
                                <label htmlFor="form-provider-timeout" className="block text-sm font-medium text-text-secondary">Timeout de petición (ms)</label>
                                <input id="form-provider-timeout" aria-label="Timeout" type="number" min={1} value={editingProvider.requestTimeoutMs}
                                    onChange={e => {
                                        const value = Number(e.target.value);
                                        updateEditingProvider({ requestTimeoutMs: Number.isFinite(value) && value > 0 ? value : DEFAULT_REQUEST_TIMEOUT_MS });
                                    }}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent" />
                            </div>
                            <div className="flex justify-between items-center gap-3 pt-2">
                                <button type="button" onClick={() => void handleTestForm()}
                                    title="Prueba la configuración actual del formulario sin guardarla"
                                    disabled={isTesting || Boolean(extraBodyError) || !editingProvider.baseURL.trim() || !editingProvider.defaultModel.trim()}
                                    className="px-4 py-2 bg-background border border-accent text-accent rounded-md hover:bg-accent/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
                                    {isTesting ? 'Probando…' : 'Probar sin guardar'}
                                </button>
                                <div className="flex gap-3">
                                    <button onClick={closeForm} className="px-4 py-2 text-text-secondary hover:text-white transition-colors">
                                        Cancelar edición
                                    </button>
                                    <button onClick={saveEditingProvider} disabled={Boolean(extraBodyError) || !editingProvider.name.trim()}
                                        className="px-6 py-2 bg-accent text-white font-semibold rounded-md hover:bg-accent-hover transition-colors shadow-glow-sm disabled:opacity-50 disabled:cursor-not-allowed">
                                        Guardar proveedor
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Active provider editor */}
                    {activeProvider && !editingProvider && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Nombre</label>
                                <input
                                    type="text"
                                    value={activeProvider.name}
                                    onChange={e => updateActiveProvider({ name: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Base URL</label>
                                <input
                                    type="text"
                                    value={activeProvider.baseURL}
                                    onChange={e => updateActiveProvider({ baseURL: e.target.value })}
                                    placeholder="https://..."
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Endpoint style</label>
                                <select
                                    value={activeProvider.endpointStyle}
                                    onChange={e => updateActiveProvider({ endpointStyle: e.target.value as ProviderEndpointStyle })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                >
                                    {ENDPOINT_STYLES.map(style => (
                                        <option key={style.value} value={style.value}>{style.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Auth header</label>
                                <input
                                    type="text"
                                    value={activeProvider.authHeader}
                                    onChange={e => updateActiveProvider({ authHeader: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">API Key</label>
                                <div className="relative">
                                    <input
                                        type={showApiKey ? 'text' : 'password'}
                                        value={activeProvider.apiKey}
                                        onChange={e => updateActiveProvider({ apiKey: e.target.value })}
                                        placeholder="sk-..."
                                        className={`w-full bg-background border rounded-md px-3 py-2 pr-10 text-text-primary focus:outline-none focus:ring-2 ${getApiKeyWarnings(activeProvider.apiKey).length > 0 ? 'border-warning' : 'border-subtle focus:ring-accent'}`}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowApiKey(v => !v)}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary"
                                        aria-label={showApiKey ? 'Ocultar API key' : 'Mostrar API key'}
                                    >
                                        {showApiKey ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                                    </button>
                                </div>
                                {/* Live warnings for the API key */}
                                {getApiKeyWarnings(activeProvider.apiKey).map((w, i) => (
                                    <div key={i} className="flex items-center gap-1 text-xs text-warning bg-warning/10 p-2 rounded-md border border-warning/20">
                                        <AlertTriangleIcon className="w-3 h-3 flex-shrink-0" />
                                        <span>{w}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Modelo</label>
                                <input
                                    type="text"
                                    value={activeProvider.defaultModel}
                                    onChange={e => updateActiveProvider({ defaultModel: e.target.value })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="block text-sm font-medium text-text-secondary">Reasoning effort</label>
                                <select
                                    value={activeProvider.reasoningEffort || 'off'}
                                    onChange={e => updateActiveProvider({ reasoningEffort: e.target.value as ReasoningEffort })}
                                    className="w-full bg-background border border-subtle rounded-md px-3 py-2 text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
                                >
                                    <option value="off">Off (no reasoning parameter sent)</option>
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                </select>
                                <p className="text-xs text-text-secondary">
                                    Cuando está desactivado, no se envía ningún parámetro de razonamiento (compatible con modelos que rechazan parámetros de reasoning como Nous free).
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Test Connection */}
                    <div className="pt-4 border-t border-border-dark flex flex-col gap-3">
                        <button
                            onClick={handleTest}
                            disabled={isTesting || !activeProvider || Boolean(editingProvider)}
                            className="w-full py-2 bg-background border border-accent text-accent rounded-md font-medium hover:bg-accent/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                            {isTesting ? (
                                <span className="animate-spin w-5 h-5 border-2 border-accent border-t-transparent rounded-full"></span>
                            ) : 'Probar Conexion'}
                        </button>

                        {testResult.status === 'success' && (
                            <div className="flex items-center gap-2 text-success text-sm bg-success/10 p-3 rounded-md">
                                <CheckCircleIcon className="w-5 h-5" />
                                <span>{testResult.message}</span>
                            </div>
                        )}
                        {testResult.status === 'error' && (
                            <div className="text-danger text-sm bg-danger/10 p-3 rounded-md space-y-2">
                                <div className="flex items-center gap-2">
                                    <AlertTriangleIcon className="w-5 h-5" />
                                    <span className="font-medium">{testResult.message}</span>
                                </div>
                                {testResult.details && (
                                    <details className="text-xs text-text-secondary">
                                        <summary className="cursor-pointer hover:text-text-primary">Detalles tecnicos</summary>
                                        <pre className="mt-1 whitespace-pre-wrap break-all font-mono bg-background/50 p-2 rounded max-h-40 overflow-y-auto">{testResult.details}</pre>
                                    </details>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Debug panel toggle */}
                    <div className="border-t border-border-dark pt-4">
                        <button onClick={() => { refreshDebug(); setShowDebug(v => !v); }} className="flex items-center gap-2 text-xs text-text-secondary hover:text-text-primary transition-colors">
                            <InfoIcon className="w-4 h-4" />
                            {showDebug ? 'Ocultar' : 'Mostrar'} depuracion de llamadas
                        </button>

                        {showDebug && (
                            <div className="mt-3 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-mono text-text-secondary">
                                        Registro de llamadas ({debugEntries.length})
                                    </span>
                                    <button onClick={handleClearDebug} className="text-xs text-accent hover:underline">
                                        Limpiar
                                    </button>
                                </div>
                                {debugEntries.length === 0 && (
                                    <p className="text-xs text-text-secondary italic">No hay llamadas registradas en esta sesion.</p>
                                )}
                                <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                                    {debugEntries.map((entry, idx) => (
                                        <div key={idx} className={`text-xs p-2 rounded border ${entry.status === 'ok' ? 'bg-success/5 border-success/20' : 'bg-danger/5 border-danger/20'}`}>
                                            <div className="flex items-center justify-between">
                                                <span className="font-mono font-medium">
                                                    {entry.provider} / {entry.model}
                                                </span>
                                                <span className={entry.status === 'ok' ? 'text-success' : 'text-danger'}>
                                                    {entry.status === 'ok' ? 'OK' : 'ERROR'}
                                                </span>
                                            </div>
                                            <div className="font-mono text-text-secondary mt-1 break-all">
                                                {entry.endpoint}
                                            </div>
                                            <div className="text-text-secondary mt-1">
                                                {entry.payloadPreview}
                                            </div>
                                            {entry.error && (
                                                <div className="text-danger mt-1">{entry.error}</div>
                                            )}
                                            {entry.responsePreview && (
                                                <details className="mt-1">
                                                    <summary className="cursor-pointer text-text-secondary hover:text-text-primary">Respuesta</summary>
                                                    <pre className="mt-1 whitespace-pre-wrap break-all font-mono bg-background/50 p-1 rounded max-h-32 overflow-y-auto">{entry.responsePreview}</pre>
                                                </details>
                                            )}
                                            <div className="text-text-secondary/60 mt-1">
                                                {new Date(entry.timestamp).toLocaleTimeString()}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-border-dark bg-surface-dark/50 flex justify-end gap-3">
                    {saveError && (
                        <p role="alert" className="mr-auto text-sm text-danger">{saveError}</p>
                    )}
                    <button onClick={onClose} className="px-4 py-2 text-text-secondary hover:text-white transition-colors">
                        Cancelar
                    </button>
                    <button onClick={handleSave} className="px-6 py-2 bg-accent text-white font-semibold rounded-md hover:bg-accent-hover transition-colors shadow-glow-sm">
                        Guardar Configuracion
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AiSettingsModal;
