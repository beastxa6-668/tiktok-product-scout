import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";

export async function POST(req: NextRequest) {
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 500 });
  }

  const stripe = new Stripe(stripeKey);
  const body = await req.json();
  const { keyword, market, lang } = body;

  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: lang === "zh" ? "TikTok 选品分析报告" : "TikTok Product Analysis Report",
              description: `${keyword} - ${(market || "us").toUpperCase()}`,
            },
            unit_amount: 150, // $1.50
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${req.nextUrl.origin}/?paid=true&keyword=${encodeURIComponent(keyword)}&market=${encodeURIComponent(market)}&lang=${encodeURIComponent(lang)}`,
      cancel_url: `${req.nextUrl.origin}/?cancelled=true`,
      metadata: { keyword, market, lang },
    });

    return NextResponse.json({ url: session.url });
  } catch (e: unknown) {
    console.error("Checkout error:", e);
    const msg = e instanceof Error ? e.message : "Checkout failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
