import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

const SYSTEM_PROMPT = `You are TikTok Product Scout, an expert e-commerce product analyst.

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
    const { keyword, market } = body;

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
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Keyword: ${keyword}\nTarget market: ${(market || "us").toUpperCase()}\n\nReal-time search data:\n${sourceText}\n\nProduce the analysis report.`,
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
