import React, { useEffect, useState } from 'react';
import { LlmConfig, LlmProviderOption, MODEL_PRESETS } from '../../utils/llmClient';
import { Check, Eye, EyeOff, Settings, ShieldAlert, X } from 'lucide-react';

export const SESSION_LLM_KEY = 'gsc_lab_llm_config_session';

export function loadSessionLlmConfig(): LlmConfig {
  try {
    const raw = sessionStorage.getItem(SESSION_LLM_KEY);
    if (raw) {
      return JSON.parse(raw) as LlmConfig;
    }
  } catch {
    // ignore
  }
  return {
    provider: 'gemini-3-flash',
    modelId: MODEL_PRESETS['gemini-3-flash'].defaultModelId,
    apiKey: '',
    confirmed: false,
  };
}

export function saveSessionLlmConfig(cfg: LlmConfig) {
  try {
    sessionStorage.setItem(SESSION_LLM_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

interface LlmSettingsModalProps {
  open: boolean;
  config: LlmConfig;
  onClose: () => void;
  onConfirm: (nextConfig: LlmConfig) => void;
}

export const LlmSettingsModal: React.FC<LlmSettingsModalProps> = ({
  open,
  config,
  onClose,
  onConfirm,
}) => {
  const [draftProvider, setDraftProvider] = useState<LlmProviderOption>(config.provider);
  const [draftModelId, setDraftModelId] = useState<string>(config.modelId);
  const [draftApiKey, setDraftApiKey] = useState<string>(config.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftProvider(config.provider);
      setDraftModelId(config.modelId || MODEL_PRESETS[config.provider].defaultModelId);
      setDraftApiKey(config.apiKey);
      setError(null);
    }
  }, [open, config]);

  if (!open) return null;

  const handleSelectProvider = (provider: LlmProviderOption) => {
    setDraftProvider(provider);
    setDraftModelId(MODEL_PRESETS[provider].defaultModelId);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftApiKey.trim()) {
      setError('请先手工输入有效的 API Key，否则无法从浏览器直接调用大模型。');
      return;
    }
    const next: LlmConfig = {
      provider: draftProvider,
      modelId: draftModelId.trim() || MODEL_PRESETS[draftProvider].defaultModelId,
      apiKey: draftApiKey.trim(),
      confirmed: true,
    };
    saveSessionLlmConfig(next);
    onConfirm(next);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14231D]/35 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#E2E8E5] rounded-xl w-full max-w-lg shadow-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8E5] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#0D7A5F]" />
            <h3 className="text-sm font-semibold text-[#14231D]">大模型与 API Key 设置</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-[#5D6E67] hover:bg-[#F2F5F3] cursor-pointer"
            aria-label="关闭设置"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div className="space-y-1.5">
            <label htmlFor="llm-api-key" className="block text-xs font-semibold text-[#14231D]">
              1. 手工输入 API Key（必填）
            </label>
            <div className="relative">
              <input
                id="llm-api-key"
                type={showKey ? 'text' : 'password'}
                value={draftApiKey}
                onChange={(e) => setDraftApiKey(e.target.value)}
                placeholder={
                  draftProvider === 'gemini-3-flash'
                    ? '输入您的 Gemini API Key (AIza...)'
                    : '输入您的 DeepSeek API Key (sk-...)'
                }
                className="w-full pr-10 pl-3 py-2 text-xs font-mono bg-[#F7F9F8] border border-[#DCE4E0] rounded-lg focus:outline-none focus:border-[#0D7A5F]"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5D6E67] hover:text-[#14231D] cursor-pointer"
                aria-label={showKey ? '隐藏密钥' : '显示密钥'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-[#6E7F78]">
              部署到 GitHub 静态站点后由浏览器直接发起请求；密钥仅保存在当前浏览器会话内存（sessionStorage）中，关闭标签页后自动清除。
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#14231D]">2. 选择调用大模型</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['gemini-3-flash', 'deepseek-v4-pro'] as LlmProviderOption[]).map((key) => {
                const preset = MODEL_PRESETS[key];
                const selected = draftProvider === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleSelectProvider(key)}
                    className={`p-3.5 rounded-lg border text-left transition-all cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#F2F7F5] border-[#0D7A5F] ring-1 ring-[#0D7A5F]/20'
                        : 'bg-white border-[#E2E8E5] hover:border-[#B6C7BF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#14231D]">{preset.label}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-[#0D7A5F]" />}
                    </div>
                    <p className="text-[11px] text-[#5D6E67] leading-snug">{preset.description}</p>
                  </button>
                );
              })}
            </div>

            <div className="pt-1 space-y-1">
              <label htmlFor="llm-model-id" className="block text-[11px] text-[#5D6E67]">
                接口请求模型 ID（已自动匹配，可根据服务商要求微调）
              </label>
              <input
                id="llm-model-id"
                type="text"
                value={draftModelId}
                onChange={(e) => setDraftModelId(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono bg-[#FAFBFB] border border-[#E2E8E5] rounded-lg focus:outline-none focus:border-[#0D7A5F]"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] flex items-start gap-2 leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              安全提示：纯前端浏览器直连模式下，请勿在公共设备或录屏共享场景下输入高权限密钥，建议为公开演示设置独立限额密钥。
            </span>
          </div>

          {error && (
            <div className="p-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          <div className="pt-2 border-t border-[#EEF2F0] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#DCE4E0] bg-white text-xs font-medium text-[#52645D] hover:text-[#14231D] cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0D7A5F] text-white text-xs font-medium hover:bg-[#0A624C] cursor-pointer"
            >
              3. 确认大模型选择
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
