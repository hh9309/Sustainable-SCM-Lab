export type LlmProviderOption = 'gemini-3-flash' | 'deepseek-v4-pro';

export interface LlmConfig {
  provider: LlmProviderOption;
  modelId: string;
  apiKey: string;
  confirmed: boolean;
}

export const MODEL_PRESETS: Record<
  LlmProviderOption,
  {
    label: string;
    defaultModelId: string;
    endpointHint: string;
    description: string;
  }
> = {
  'gemini-3-flash': {
    label: 'Gemini 3 Flash',
    defaultModelId: 'gemini-3-flash-preview',
    endpointHint: 'Google Generative Language REST API',
    description: '高响应速度与结构化推理能力，支持原生 JSON Schema 绿色诊断输出。',
  },
  'deepseek-v4-pro': {
    label: 'DeepSeek-V4-Pro',
    defaultModelId: 'deepseek-chat',
    endpointHint: 'https://api.deepseek.com/chat/completions',
    description: '深度中文供应链分析与运筹逻辑推演（接口默认映射 deepseek-chat，可自定义）。',
  },
};

export interface DiagnosisResult {
  overallAssessment?: string;
  riskLevel?: string;
  hotspots?: { stage: string; severity: string; finding: string }[];
  opportunities?: {
    title: string;
    potentialReductionPct: number;
    costImpact: string;
    actionPlan: string;
  }[];
  knowledgeTip?: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

async function callGeminiRest(
  config: LlmConfig,
  systemInstruction: string,
  contents: { role: 'user' | 'model'; parts: { text: string }[] }[],
  expectJson: boolean
): Promise<string> {
  const model = config.modelId.trim() || MODEL_PRESETS['gemini-3-flash'].defaultModelId;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
  };

  if (expectJson) {
    body.generationConfig = {
      responseMimeType: 'application/json',
    };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': config.apiKey.trim(),
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`Gemini 调用失败：${msg}`);
  }

  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini 未返回有效内容，请检查模型名称或 API Key 权限。');
  }
  return text;
}

async function callDeepSeekRest(
  config: LlmConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  expectJson: boolean
): Promise<string> {
  const model = config.modelId.trim() || MODEL_PRESETS['deepseek-v4-pro'].defaultModelId;
  const body: Record<string, unknown> = {
    model,
    messages,
    stream: false,
  };

  if (expectJson) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `HTTP ${res.status}`;
    throw new Error(`DeepSeek 调用失败：${msg}`);
  }

  const text = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('DeepSeek 未返回有效内容，请检查 API Key 或模型名称。');
  }
  return text;
}

export async function runBrowserGreenDiagnosis(
  config: LlmConfig,
  contextSnapshot: Record<string, unknown>
): Promise<DiagnosisResult> {
  const systemInstruction = `你是「供应链可持续发展WebApp实验室」的资深绿色供应链与ESG首席诊断专家。
请严格输出合法的 JSON 对象（不要输出额外说明文字），包含以下字段：
{
  "overallAssessment": "对当前供应链绿色转型与碳排表现的总体诊断摘要（80-120字）",
  "riskLevel": "低风险 / 中等风险 / 较高风险 / 高风险",
  "hotspots": [{ "stage": "热点环节名称", "severity": "高/中/低", "finding": "具体量化问题发现" }],
  "opportunities": [{ "title": "减排措施名称", "potentialReductionPct": 15, "costImpact": "经济性与回收期说明", "actionPlan": "具体实施路径" }],
  "knowledgeTip": "关联的标准或理论指引（如 GHG Protocol、ISO 14040、CBAM）"
}`;

  const userPrompt = `请基于以下供应链实验台的实时参数与核算数据，给出中文简体结构化绿色诊断与减排建议：\n${JSON.stringify(
    contextSnapshot,
    null,
    2
  )}`;

  let rawText = '';
  if (config.provider === 'gemini-3-flash') {
    rawText = await callGeminiRest(
      config,
      systemInstruction,
      [{ role: 'user', parts: [{ text: userPrompt }] }],
      true
    );
  } else {
    rawText = await callDeepSeekRest(
      config,
      [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
      true
    );
  }

  return JSON.parse(stripJsonFences(rawText)) as DiagnosisResult;
}

export async function runBrowserAssistantChat(
  config: LlmConfig,
  contextSnapshot: Record<string, unknown>,
  history: ChatTurn[],
  question: string
): Promise<string> {
  const systemInstruction = `你是「供应链可持续发展WebApp实验室」的AI智能助手与绿色供应链专家。
请基于用户实验台当前的实时碳排、成本、LCA与循环经济参数回答研究者的问题。
要求：中文简体、逻辑清晰、结合实验数据给出具体可落地的分析与计算思路。

【当前实验台实时状态】
${JSON.stringify(contextSnapshot, null, 2)}`;

  if (config.provider === 'gemini-3-flash') {
    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [
      ...history.slice(-8).map((m) => ({
        role: (m.role === 'user' ? 'user' : 'model') as 'user' | 'model',
        parts: [{ text: m.text }],
      })),
      { role: 'user', parts: [{ text: question }] },
    ];
    return callGeminiRest(config, systemInstruction, contents, false);
  }

  const messages: { role: 'system' | 'user' | 'assistant'; content: string }[] = [
    { role: 'system', content: systemInstruction },
    ...history.slice(-8).map((m) => ({
      role: m.role,
      content: m.text,
    })),
    { role: 'user', content: question },
  ];
  return callDeepSeekRest(config, messages, false);
}

export interface ReportSynthesisResult {
  executiveSummary?: string;
  esgHighlights?: string[];
  roadmap?: { phase: string; goal: string; measures: string }[];
  policyComplianceNote?: string;
}

export async function runBrowserReportSynthesis(
  config: LlmConfig,
  payload: {
    companyName: string;
    industryName: string;
    reportType: string;
    params: unknown;
    metrics: unknown;
  }
): Promise<ReportSynthesisResult> {
  const systemInstruction = `你是企业ESG与可持续发展报告撰写顾问，文风严谨、客观、符合GRI与ISSB披露规范，使用中文简体。
请严格输出合法的 JSON 对象，结构如下：
{
  "executiveSummary": "执行摘要（150字内）",
  "esgHighlights": ["亮点或改进点1", "亮点或改进点2", "亮点或改进点3"],
  "roadmap": [
    { "phase": "近期（0-12个月）", "goal": "阶段目标", "measures": "具体措施" },
    { "phase": "中期（1-3年）", "goal": "阶段目标", "measures": "具体措施" },
    { "phase": "长期（3-5年）", "goal": "阶段目标", "measures": "具体措施" }
  ],
  "policyComplianceNote": "对双碳目标及国际碳关税CBAM/CSRD的合规评估"
}`;

  const prompt = `请为「${payload.companyName}」（行业：${payload.industryName}）撰写「${
    payload.reportType
  }」的执行摘要与战略决策建议。\n实时实验核算数据：\n${JSON.stringify(
    { params: payload.params, metrics: payload.metrics },
    null,
    2
  )}`;

  let rawText = '';
  if (config.provider === 'gemini-3-flash') {
    rawText = await callGeminiRest(
      config,
      systemInstruction,
      [{ role: 'user', parts: [{ text: prompt }] }],
      true
    );
  } else {
    rawText = await callDeepSeekRest(
      config,
      [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: prompt },
      ],
      true
    );
  }

  return JSON.parse(stripJsonFences(rawText)) as ReportSynthesisResult;
}
