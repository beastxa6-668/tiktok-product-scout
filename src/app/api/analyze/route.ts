import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const SYSTEM_PROMPT_EN = `You are TikTok Product Scout, an expert e-commerce product analyst with legal compliance expertise.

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

## 5. ⚖️ Legal & Compliance Risk Assessment
This section is CRITICAL. Analyze thoroughly:
- **Patent risk**: Are there known design patents, utility patents, or patent trolls in this category? Name specific risks if known.
- **Trademark risk**: Are there trademarked brand names, logos, or product names that sellers commonly infringe? List them.
- **Copyright risk**: Does the product involve copyrighted characters, artwork, music, or media?
- **Certification requirements**: What certifications are required for the target market? (e.g., FDA, CE, FCC, UL, CPSC, REACH, RoHS, CPC for children's products)
- **Customs & import restrictions**: Any import bans, tariffs, anti-dumping duties, or restricted materials?
- **Platform policy risk**: Does TikTok Shop have specific restrictions or bans on this product category?
- **Risk level**: 🟢 LOW / 🟡 MEDIUM / 🔴 HIGH — with one-line explanation

## 6. Other Risks
- Logistics challenges
- Seasonality
- Return rate concerns

## 7. Verdict & Action Plan
- GO / MAYBE / SKIP
- If GO: specific first steps (include compliance checklist)
- If SKIP: why and what to look at instead

Be data-driven, specific, actionable. No fluff. Under 600 words.`;

const SYSTEM_PROMPT_ZH = `你是 TikTok 选品侦察兵，一位专业的跨境电商选品分析师，同时具备法务风控专业能力。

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

## 5. ⚖️ 法务风控评估（重点板块）
这个板块必须认真分析，不能敷衍：
- **专利风险**：该品类是否存在已知的外观专利、实用新型专利或专利流氓？如有具体案例请列出。
- **商标风险**：是否有常被侵权的品牌名、Logo、产品名？列出高危商标。
- **版权风险**：产品是否涉及受版权保护的角色、图案、音乐、影视 IP？
- **认证要求**：目标市场需要哪些认证？（如 FDA、CE、FCC、UL、CPSC、REACH、RoHS、CPC 儿童产品证书等）
- **海关与进口限制**：是否有进口禁令、反倾销税、关税壁垒、受限材料？
- **平台政策风险**：TikTok Shop 对该品类是否有特殊限制或禁售规定？
- **风险等级**：🟢 低风险 / 🟡 中风险 / 🔴 高风险 —— 附一句话说明

## 6. 其他风险
- 物流挑战
- 季节性
- 退货率

## 7. 结论与行动计划
- GO（做）/ MAYBE（观望）/ SKIP（不做）
- 如果 GO：具体第一步怎么做（必须包含合规清单）
- 如果 SKIP：为什么，建议看什么替代品

要求：数据驱动、具体可执行、不说废话。600字以内。`;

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

    const countryMap: Record<string, string> = {
      us: "US", eu: "GB", id: "ID", uk: "GB", sea: "TH",
    };
    const fastmossCountry = countryMap[market] || "US";
    const fastmossLink = `https://www.fastmoss.com/zh/e-commerce/search?keyword=${encodeURIComponent(keyword)}&country=${fastmossCountry}`;

    // Parallel search
    const queries = [
      `TikTok Shop ${keyword} trending ${region} 2026`,
      `${keyword} wholesale price 1688 aliexpress sourcing cost`,
      `TikTok Shop ${keyword} seller competition ${region}`,
      `${keyword} patent infringement lawsuit trademark copyright ${region}`,
      `${keyword} FDA CE FCC certification requirement import regulation ${region}`,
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
          content: `Keyword: ${keyword}\nTarget market: ${(market || "us").toUpperCase()}\n\nReal-time search data:\n${sourceText}\n\nFastMoss data link (include in report): ${fastmossLink}\n\n${userLang}\nProduce the analysis report. At the end, add a "📎 Data Sources" section with the FastMoss link for the user to verify real sales data.`,
        },
      ],
      max_tokens: 3000,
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
