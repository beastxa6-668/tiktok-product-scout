"use client";
import { useState, useEffect, useCallback } from "react";

const FREE_LIMIT = 3;

const LANGS = [
  { value: "zh", label: "🇨🇳 中文" },
  { value: "en", label: "🇺🇸 English" },
];

const MARKETS = [
  { value: "us", label: "🇺🇸 United States" },
  { value: "eu", label: "🇪🇺 Europe" },
  { value: "id", label: "🇮🇩 Indonesia" },
  { value: "uk", label: "🇬🇧 United Kingdom" },
  { value: "sea", label: "🌏 Southeast Asia" },
];

const T: Record<string, Record<string, string>> = {
  zh: {
    title: "🔍 TikTok 选品侦察兵",
    subtitle: "AI 驱动的 TikTok Shop 选品分析，输入关键词，秒出报告",
    keyword: "产品关键词",
    placeholder: "例如：便携榨汁机、LED灯带、手机壳...",
    market: "目标市场",
    analyze: "开始分析 →",
    analyzing: "分析中...",
    report: "📊 分析报告",
    footer: "AI 驱动 · 每日 3 次免费 · 超出后 $1.50/次 · BeastXA 出品",
    lang: "语言",
    freeLeft: "今日免费次数剩余",
    payBtn: "付费分析 $1.50 →",
    paidSuccess: "✅ 付费成功，正在生成报告...",
    cancelled: "❌ 付费已取消",
  },
  en: {
    title: "🔍 TikTok Product Scout",
    subtitle: "AI-powered TikTok Shop product analysis. Enter a keyword, get your report.",
    keyword: "Product Keyword",
    placeholder: "e.g. portable blender, LED strip lights, phone case...",
    market: "Target Market",
    analyze: "Analyze Product →",
    analyzing: "Analyzing...",
    report: "📊 Analysis Report",
    footer: "Powered by AI · 3 free/day · $1.50/analysis after · Built by BeastXA",
    lang: "Language",
    freeLeft: "Free analyses left today",
    payBtn: "Pay & Analyze $1.50 →",
    paidSuccess: "✅ Payment successful, generating report...",
    cancelled: "❌ Payment cancelled",
  },
};

function getTodayKey() {
  return `scout_uses_${new Date().toISOString().slice(0, 10)}`;
}

function getUsesToday(): number {
  if (typeof window === "undefined") return 0;
  return parseInt(localStorage.getItem(getTodayKey()) || "0", 10);
}

function incrementUses() {
  const key = getTodayKey();
  const cur = parseInt(localStorage.getItem(key) || "0", 10);
  localStorage.setItem(key, String(cur + 1));
}

export default function Home() {
  const [lang, setLang] = useState("zh");
  const [keyword, setKeyword] = useState("");
  const [market, setMarket] = useState("us");
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [usesToday, setUsesToday] = useState(0);
  const t = T[lang];

  const freeLeft = Math.max(0, FREE_LIMIT - usesToday);
  const needsPay = freeLeft <= 0;

  const runAnalysis = useCallback(async (kw: string, mkt: string, ln: string) => {
    setLoading(true);
    setError("");
    setReport("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: kw, market: mkt, lang: ln }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setReport(data.report);
      incrementUses();
      setUsesToday(getUsesToday());
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setUsesToday(getUsesToday());
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") === "true") {
      const kw = params.get("keyword") || "";
      const mkt = params.get("market") || "us";
      const ln = params.get("lang") || "zh";
      if (kw) {
        setKeyword(kw);
        setMarket(mkt);
        setLang(ln);
        runAnalysis(kw, mkt, ln);
      }
      window.history.replaceState({}, "", "/");
    }
    if (params.get("cancelled") === "true") {
      setError(T[lang].cancelled);
      window.history.replaceState({}, "", "/");
    }
  }, [lang, runAnalysis]);

  async function handleAnalyze() {
    if (!keyword.trim()) return;
    if (needsPay) {
      await handlePay();
      return;
    }
    runAnalysis(keyword.trim(), market, lang);
  }

  async function handlePay() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: keyword.trim(), market, lang }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || "Checkout failed");
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Checkout error");
      setLoading(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold mb-2">{t.title}</h1>
        <p className="text-gray-400">{t.subtitle}</p>
      </div>

      <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-800">
        <div className="flex flex-col gap-4">
          <div className="flex gap-4">
            <div className="flex-1">
              <label htmlFor="lang" className="block text-sm font-medium text-gray-300 mb-1">{t.lang}</label>
              <select
                id="lang"
                value={lang}
                onChange={(e) => setLang(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {LANGS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label htmlFor="market" className="block text-sm font-medium text-gray-300 mb-1">{t.market}</label>
              <select
                id="market"
                value={market}
                onChange={(e) => setMarket(e.target.value)}
                className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                disabled={loading}
              >
                {MARKETS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="keyword" className="block text-sm font-medium text-gray-300 mb-1">{t.keyword}</label>
            <input
              id="keyword"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
              placeholder={t.placeholder}
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>

          <div className="flex items-center justify-between text-sm">
            <span className={`${freeLeft > 0 ? "text-green-400" : "text-yellow-400"}`}>
              {t.freeLeft}: {freeLeft}/{FREE_LIMIT}
            </span>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={loading || !keyword.trim()}
            className={`w-full py-3 rounded-xl font-semibold transition-colors ${
              needsPay
                ? "bg-yellow-600 hover:bg-yellow-700 disabled:bg-gray-700"
                : "bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700"
            } disabled:cursor-not-allowed`}
          >
            {loading ? t.analyzing : needsPay ? t.payBtn : t.analyze}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-700 rounded-xl p-4 mb-6 text-red-300">{error}</div>
      )}

      {report && (
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h2 className="text-xl font-bold mb-4">{t.report}</h2>
          <div className="prose prose-invert max-w-none whitespace-pre-wrap text-gray-300 leading-relaxed">{report}</div>
        </div>
      )}

      <footer className="text-center text-gray-600 text-sm mt-12">
        <p>{t.footer}</p>
      </footer>
    </main>
  );
}
