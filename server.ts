import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '10mb' }));

// Initialize GoogleGenAI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API routes
app.post('/api/gemini/analyze', async (req, res) => {
  try {
    const { indicatorName, unit, dataPoints, targetValue, standardDeviation, mean, trend, probability, correlation, lsc, lic } = req.body;

    if (!process.env.GEMINI_API_KEY) {
      return res.status(400).json({ 
        error: 'Chave API do Gemini não configurada. Configure a chave GEMINI_API_KEY nas Configurações do AI Studio.' 
      });
    }

    const dataPointsStr = dataPoints.map((dp: any) => `- Período: ${dp.month}, Valor: ${dp.value} ${unit}`).join('\n');

    let fullPrompt = `Você é um Cientista de Dados Sênior e Especialista em Controle Estatístico de Processo (CEP).
Analise estatisticamente o seguinte indicador corporativo e ofereça insights estratégicos profundos, fáceis de entender para gestores de negócios.

Nome do Indicador: ${indicatorName}
Unidade de Medida: ${unit}
Meta Estipulada: ${targetValue} ${unit}

Métricas Estatísticas Calculadas:
- Média Geral: ${mean.toFixed(2)} ${unit}
- Desvio Padrão: ${standardDeviation.toFixed(2)} ${unit}
- Limite Superior de Controle (LSC): ${lsc !== null && lsc !== undefined ? lsc.toFixed(2) : 'N/A'} ${unit}
- Limite Inferior de Controle (LIC): ${lic !== null && lic !== undefined ? lic.toFixed(2) : 'N/A'} ${unit}
- Tendência Encontrada: ${trend}
- Probabilidade Estatística de Atingir/Superar a Meta: ${(probability * 100).toFixed(1)}%

Histórico de Dados Recentes:
${dataPointsStr}
`;

    if (correlation) {
      fullPrompt += `
Análise de Correlação Adicional:
O usuário solicitou uma correlação com o indicador: "${correlation.otherIndicatorName}".
- Coeficiente de Correlação de Pearson (r): ${correlation.coefficient.toFixed(3)}
- Força e Direção: ${correlation.interpretation}
`;
    }

    fullPrompt += `
Por favor, forneça uma resposta formatada em Markdown elegante contendo:
1. **Sumário Estatístico Executivo**: Uma interpretação resumida da saúde geral do indicador baseada nas métricas apresentadas.
2. **Análise de Variabilidade e Limites de Controle**: Interpretação do Desvio Padrão e dos Limites de Controle (LIC/LSC). Explique se o processo está sob controle estatístico.
3. **Tendência e Previsibilidade**: O que a análise de tendência linear e a probabilidade de atingimento revelam sobre o futuro deste indicador?
4. **Insights e Recomendações Estratégicas**: Ações práticas recomendadas para manter o indicador sob controle ou reverter desvios. Se houver correlação, forneça interpretação sobre a dinâmica entre esses dois KPIs.

Responda em português (PT-BR) de forma extremamente clara, profissional, objetiva e elegante, sem usar termos técnicos excessivamente complicados sem explicação.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: fullPrompt,
    });

    res.json({ analysis: response.text });
  } catch (error: any) {
    console.error('Erro na análise do Gemini:', error);
    res.status(500).json({ error: error.message || 'Erro interno ao processar insights de IA.' });
  }
});

// Vite middleware for development
if (process.env.NODE_ENV !== "production") {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
