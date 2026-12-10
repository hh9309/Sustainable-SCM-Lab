import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Module 10: AI Green Diagnosis & Knowledge Guidance
  app.post('/api/ai/diagnose', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在系统 Secrets 面板配置后再调用 AI 诊断服务。',
      });
      return;
    }

    try {
      const { params, metrics, industryName, question, history } = req.body ?? {};

      const systemInstruction = `你是「供应链可持续发展WebApp实验室」的资深绿色供应链与ESG首席诊断专家。
你的任务是基于用户当前实验台上的实时供应链参数与核算结果，进行专业、精炼、可落地的中文简体诊断。
请聚焦以下维度：
1. 识别主要碳排放热点（Scope 1/2/3 与 LCA 阶段）与环境风险。
2. 给出量化可行的减排优化路径（绿色采购、清洁能源替代、多式联运、逆向循环再制造）。
3. 兼顾经济成本与碳税/碳交易政策下的综合收益平衡。
要求：语言简练专业、条目清晰、结合输入中的实际数字作答，不要输出空洞套话或多余格式噪音。`;

      const contextSnapshot = JSON.stringify(
        {
          行业场景: industryName,
          核心配置参数: params,
          实时核算指标: metrics,
        },
        null,
        2
      );

      if (question && typeof question === 'string') {
        const conversationText = Array.isArray(history)
          ? history
              .slice(-6)
              .map((m: { role: string; text: string }) => `${m.role === 'user' ? '研究者' : 'AI专家'}: ${m.text}`)
              .join('\n')
          : '';

        const prompt = `【当前实验台实时状态】\n${contextSnapshot}\n\n${
          conversationText ? `【近期对话脉络】\n${conversationText}\n\n` : ''
        }【研究者问题】\n${question}`;

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction,
          },
        });

        res.json({
          mode: 'qa',
          answer: response.text ?? '未收到有效回复，请重试。',
        });
        return;
      }

      // Structured comprehensive diagnosis
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `请基于以下供应链实验台的实时参数与核算数据，输出一份结构化的绿色诊断与减排优化建议：\n${contextSnapshot}`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallAssessment: {
                type: Type.STRING,
                description: '对当前供应链绿色转型与碳排表现的总体诊断摘要（80-120字）。',
              },
              riskLevel: {
                type: Type.STRING,
                description: '风险等级：低风险 / 中等风险 / 较高风险 / 高风险',
              },
              hotspots: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    stage: { type: Type.STRING, description: '热点环节名称' },
                    severity: { type: Type.STRING, description: '高 / 中 / 低' },
                    finding: { type: Type.STRING, description: '具体量化问题发现' },
                  },
                },
              },
              opportunities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: '减排与优化措施名称' },
                    potentialReductionPct: { type: Type.NUMBER, description: '预估可实现减排潜力百分比(0-100)' },
                    costImpact: { type: Type.STRING, description: '经济与投资回收说明' },
                    actionPlan: { type: Type.STRING, description: '具体实施路径' },
                  },
                },
              },
              knowledgeTip: {
                type: Type.STRING,
                description: '关联的供应链可持续发展核心理论或标准指引（如GHG Protocol、ISO 14040、CBAM等）。',
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ mode: 'structured', diagnosis: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI 诊断请求失败';
      res.status(500).json({ error: `AI 服务调用异常：${message}` });
    }
  });

  // Module 11: Sustainability Report Center AI Executive Synthesis
  app.post('/api/ai/report', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: '未检测到有效的 GEMINI_API_KEY，请在系统 Secrets 面板配置后再生成 AI 报告摘要。',
      });
      return;
    }

    try {
      const { params, metrics, industryName, companyName, reportType } = req.body ?? {};
      const prompt = `请为「${companyName || '示范企业'}」（行业：${industryName || '制造业'}）撰写「${
        reportType || '供应链碳排放与ESG可持续发展综合评估报告'
      }」的执行摘要与战略决策建议。
实时实验核算数据如下：
${JSON.stringify({ params, metrics }, null, 2)}

要求：
1. 返回结构化 JSON，包含 executiveSummary（执行摘要，150字内）、esgHighlights（3条ESG亮点或改进点）、roadmap（短中长期减排路线图，3阶段）、policyComplianceNote（对双碳目标及国际碳关税CBAM/CSRD的合规评估）。
2. 数据引用必须准确对应传入指标。`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction: '你是企业ESG与可持续发展报告撰写顾问，文风严谨、客观、符合GRI与ISSB披露规范，使用中文简体。',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              executiveSummary: { type: Type.STRING },
              esgHighlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              roadmap: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    phase: { type: Type.STRING },
                    goal: { type: Type.STRING },
                    measures: { type: Type.STRING },
                  },
                },
              },
              policyComplianceNote: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json({ reportInsight: parsed });
    } catch (err) {
      const message = err instanceof Error ? err.message : '报告生成失败';
      res.status(500).json({ error: `报告生成异常：${message}` });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Green Supply Chain Lab server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
