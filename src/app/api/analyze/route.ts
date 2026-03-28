import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const SYSTEM_PROMPT_EN = `You are TikTok Product Scout, an expert e-commerce product analyst.

Given a product keyword and target market, produce a concise analysis report with these sections:

## 1. Market Heat
- Search volume trend (rising/stable/declining)
- TikTok Shop presence (many sellers / few sellers / emerging)

## 2. Competition
- Estimated number of active sellers
- Top seller concentration (monopolized / fragmented)
- Entry barrier (high / medium / low)

## 3. Profit Estimate
- Typical selling price range on TikTok Shop
- Estimated sourcing cost (1688/AliExpress)
- Gross margin estimate

## 4. Target Market Fit
- Best market for this product (US/EU/Southeast Asia)
- Why this market fits

## 5. Risks
- Compliance/regulatory risks
- Logistics challenges
- Seasonality

## 6. Verdict & Action Plan
- GO / MAYBE / SKIP
- If GO: specific first steps
- If SKIP: why and what to look at instead

Be data-driven, specific, actionable. No fluff. Under 500 words.`;

const SYSTEM_PROMPT_ZH = `你是 TikTok 选品侦察兵，一位专业的跨境电商选品分析师。

根据产品关键词和目标市场，生成一份简洁的选品分析报告，包含以下板块：

## 1. 市场热度
- 搜索量趋势（上升/稳定/下降）
- TikTok Shop 卖家数量（多/少/新兴）

## 2. 竞争格局
- 预估活跃卖家数量
- 头部卖家集中度（垄断/分散）
- 入场门槛（高/中/低）

## 3. 利润预估
- TikTok Shop 典型售价区间
- 预估采购成本（1688/速卖通）
- 毛利率预估

## 4. 市场匹配度
- 最适合的市场（美国/欧洲/东南亚）
- 为什么适合

## 5. 风险提示
- 合规/法规风险
- 物流挑战
- 季节性

## 6. 结论与行动计划
- GO（做）/ MAYBE（观望）/ SKIP（不做）
- 如果 GO：具体第一步怎么做
- 如果 SKIP：为什么，建议看什么替代品

要求：数据驱动、具体可执行、不说废话。500字以内。`;

async function searchDDG(query: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      }
    );
    const html = await res.text();
    const snippets: string[] = [];
    const regex = /class="result__snippet"[^>]*>(.*?)<\/a>/gs;
    let match;
    while ((match = regex.exec(html)) !== null && snippets.length < 5) {
      snippets.push(match[1].replace(/<[^>]*>/g, "").trim());
    }
    return snippets;
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { keyword, market, lang } = body;

    if (!keyword || typeof keyword !== "string") {
      return NextResponse.json({ error: "keyword is required" }, { status: 400 });
    }

    const apiKey = process.env.OPENAI_API_KEY;
    const baseURL = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    if (!apiKey) {
      return NextResponse.json({ error: "API key not configured" }, { status: 500 });
    }

    const marketMap: Record<string, string> = {
      us: "USA America",
      eu: "Europe UK",
      id: "Indonesia",
    };
    const region = marketMap[market] || "global";

    const systemPrompt = lang === "zh" ? SYSTEM_PROMPT_ZH : SYSTEM_PROMPT_EN;
    const userLang = lang === "zh" ? "请用中文回复。" : "Reply in English.";

    // Parallel search
    const queries = [
      `TikTok Shop ${keyword} trending ${region} 2026`,
      `${keyword} wholesale price 1688 aliexpress sourcing cost`,
      `TikTok Shop ${keyword} seller competition ${region}`,
    ];

    const searchResults = await Promise.all(queries.map(searchDDG));
    const allSnippets = searchResults.flat();

    const sourceText = allSnippets.length > 0
      ? allSnippets.map((s, i) => `${i + 1}. ${s}`).join("\n")
      : "No real-time search data available. Use your training knowledge.";

    const client = new OpenAI({ apiKey, baseURL });

    const completion = await client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `Keyword: ${keyword}\nTarget market: ${(market || "us").toUpperCase()}\n\nReal-time search data:\n${sourceText}\n\n${userLang}\nProduce the analysis report.`,
        },
      ],
      max_tokens: 2000,
      temperature: 0.3,
    });

    const report = completion.choices[0]?.message?.content || "No report generated.";

    return NextResponse.json({ report, keyword, market });
  } catch (e: unknown) {
    console.error("Analyze error:", e);
    const msg = e instanceof Error ? e.message : "Internal error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
