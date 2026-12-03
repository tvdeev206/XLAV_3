import React, { useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Loader2,
  Server,
  Wifi,
  X,
} from 'lucide-react';
import { ClassifierSettings, CustomApiConfig } from '../types/classification';

interface ApiSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ClassifierSettings;
  onSaveSettings: (next: ClassifierSettings) => void;
}

const FASTAPI_SNIPPET = `from fastapi import FastAPI, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    image = Image.open(io.BytesIO(await file.read())).convert("RGB")
    # Replace below with your PyTorch / TensorFlow / ONNX model inference:
    return {
        "predictions": [
            {"label": "Golden Retriever", "confidence": 0.942},
            {"label": "Labrador Retriever", "confidence": 0.041},
            {"label": "Cocker Spaniel", "confidence": 0.012}
        ]
    }`;

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}) => {
  const [engine, setEngine] = useState(settings.engine);
  const [apiConfig, setApiConfig] = useState<CustomApiConfig>(settings.customApi);
  const [showSnippet, setShowSnippet] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [pingState, setPingState] = useState<{
    status: 'idle' | 'testing' | 'ok' | 'error';
    message?: string;
  }>({ status: 'idle' });

  if (!isOpen) return null;

  const handleTestEndpoint = async () => {
    if (!apiConfig.endpointUrl.trim()) {
      setPingState({ status: 'error', message: 'Please enter an endpoint URL first.' });
      return;
    }
    setPingState({ status: 'testing', message: 'Sending test 1×1 JPEG frame…' });
    try {
      const c = document.createElement('canvas');
      c.width = 16;
      c.height = 16;
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg'));
      const headers: Record<string, string> = {};
      if (apiConfig.apiKey.trim()) {
        headers['Authorization'] = `Bearer ${apiConfig.apiKey.trim()}`;
      }

      let body: BodyInit;
      if (apiConfig.payloadFormat === 'json-base64') {
        headers['Content-Type'] = 'application/json';
        const base64 = c.toDataURL('image/jpeg').split(',')[1];
        body = JSON.stringify({ image: base64, top_k: settings.topK });
      } else {
        const fd = new FormData();
        if (blob) fd.append(apiConfig.fieldName || 'file', blob, 'ping.jpg');
        body = fd;
      }

      const start = performance.now();
      const res = await fetch(apiConfig.endpointUrl.trim(), {
        method: 'POST',
        headers,
        body,
      });
      const ms = Math.round(performance.now() - start);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      setPingState({
        status: 'ok',
        message: `Connected! Endpoint responded with HTTP 200 in ${ms} ms.`,
      });
    } catch (err) {
      setPingState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to reach endpoint (check CORS/URL).',
      });
    }
  };

  const handleSave = () => {
    onSaveSettings({
      ...settings,
      engine,
      customApi: apiConfig,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 dark:bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl shadow-sky-900/10 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Classification Engine & Custom API Configuration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Switch between local WebGL neural inference or connect your own Python / Cloud model.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Engine Mode Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setEngine('mobilenet')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                engine === 'mobilenet'
                  ? 'border-indigo-500 bg-indigo-500/8 ring-2 ring-indigo-500/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-semibold">
                  Zero Setup
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                In-Browser AI (MobileNet v2)
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Runs locally via TensorFlow.js WebGL across 1,000 ImageNet classes. Private & fast.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setEngine('custom-api')}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                engine === 'custom-api'
                  ? 'border-cyan-500 bg-cyan-500/8 ring-2 ring-cyan-500/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 text-cyan-500 flex items-center justify-center">
                  <Server className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-500 font-semibold">
                  Custom Model
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Custom REST API Endpoint
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Connect your FastAPI, Flask, PyTorch, TensorFlow, ONNX, or HuggingFace endpoint.
              </p>
            </button>
          </div>

          {/* Custom API Configuration Form */}
          {engine === 'custom-api' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  POST Endpoint URL
                </label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={apiConfig.endpointUrl}
                    onChange={(e) =>
                      setApiConfig({ ...apiConfig, endpointUrl: e.target.value })
                    }
                    placeholder="http://localhost:8000/predict"
                    className="flex-1 px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={handleTestEndpoint}
                    disabled={pingState.status === 'testing'}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-700 cursor-pointer"
                  >
                    {pingState.status === 'testing' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wifi className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>Test Ping</span>
                  </button>
                </div>
                {pingState.status !== 'idle' && (
                  <p
                    className={`text-xs mt-1.5 ${
                      pingState.status === 'ok'
                        ? 'text-emerald-500'
                        : pingState.status === 'error'
                          ? 'text-rose-500'
                          : 'text-slate-400'
                    }`}
                  >
                    {pingState.message}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payload Encoding
                  </label>
                  <select
                    value={apiConfig.payloadFormat}
                    onChange={(e) =>
                      setApiConfig({
                        ...apiConfig,
                        payloadFormat: e.target.value as 'multipart' | 'json-base64',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                  >
                    <option value="multipart">Multipart FormData</option>
                    <option value="json-base64">JSON Base64</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Form Field Name
                  </label>
                  <input
                    type="text"
                    value={apiConfig.fieldName}
                    onChange={(e) => setApiConfig({ ...apiConfig, fieldName: e.target.value })}
                    placeholder="file"
                    disabled={apiConfig.payloadFormat === 'json-base64'}
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 disabled:opacity-40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Timeout (ms)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    max={60000}
                    step={1000}
                    value={apiConfig.timeoutMs}
                    onChange={(e) =>
                      setApiConfig({ ...apiConfig, timeoutMs: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Bearer API Key (Optional)
                </label>
                <input
                  type="password"
                  value={apiConfig.apiKey}
                  onChange={(e) => setApiConfig({ ...apiConfig, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full px-3 py-2 rounded-xl text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>

              {/* FastAPI Starter Code Helper */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowSnippet((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:text-indigo-400 cursor-pointer"
                >
                  <Code2 className="w-4 h-4" />
                  <span>
                    {showSnippet
                      ? 'Hide Python FastAPI Backend Template'
                      : 'View Python FastAPI Backend Starter Snippet'}
                  </span>
                </button>

                {showSnippet && (
                  <div className="mt-2.5 relative rounded-xl bg-slate-950 border border-slate-800 p-3.5 text-[11px] font-mono text-slate-200 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(FASTAPI_SNIPPET);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1600);
                      }}
                      className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-200 cursor-pointer"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <pre className="leading-relaxed">{FASTAPI_SNIPPET}</pre>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm cursor-pointer"
          >
            Apply Engine Settings
          </button>
        </div>
      </div>
    </div>
  );
};
