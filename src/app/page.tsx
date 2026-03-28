"use client";
import { useState } from "react";

const MARKETS = [
  { value: "us", label: "🇺🇸 United States" },
  { value: "eu", label: "🇪🇺 Europe" },
  { value: "id", label: "🇮🇩 Indonesia" },
];

export default function Home() {
  const [keyword, setKeyword] = useState("");
  const [market, setMarket] = useState("us");
  const [report, setReport] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleAnalyze() {
    if (!keyword.trim()) return;
    setLoading(true);
    setError("");
    setReport("");
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: keyword.trim(), market }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setReport(data.report);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <h1 className="text-4xl font-bold mb-2">🔍 TikTok Product Scout</h1>
        <p className="text-gray-400">AI-powered TikTok Shop product analysis. Enter a keyword, get your report.</p>
      </div>

      <div className="bg-gray-900 rounded-2xl p-6 mb-8 border border-gray-800">
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="keyword" className="block text-sm font-medium text-gray-300 mb-1">Product Keyword</label>
            <input
              id="keyword"
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
              placeholder="e.g. portable blender, LED strip lights, phone case..."
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              disabled={loading}
            />
          </div>
          <div>
            <label htmlFor="market" className="block text-sm font-medium text-gray-300 mb-1">Target Market</label>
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
          <button
            onClick={handleAnalyze}
            disabled={loading || !keyword.trim()}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 disabled:cursor-not-allowed rounded-xl font-semibold transition-colors"
          >
            {loading ? "Analyzing..." : "Analyze Product →"}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-700 rounded-xl p-4 mb-6 text-red-300">{error}</div>
      )}

      {report && (
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800">
          <h2 className="text-xl font-bold mb-4">📊 Analysis Report</h2>
          <div className="prose prose-invert max-w-none whitespace-pre-wrap text-gray-300 leading-relaxed">{report}</div>
        </div>
      )}

      <footer className="text-center text-gray-600 text-sm mt-12">
        <p>Powered by AI · $1.50 per analysis · Built by BeastXA</p>
      </footer>
    </main>
  );
}
