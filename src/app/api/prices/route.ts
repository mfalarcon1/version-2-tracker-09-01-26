import { NextRequest, NextResponse } from "next/server";
import { getStockQuote, getBatchQuotes } from "@/lib/api/finnhub";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const symbol = searchParams.get("symbol");
    const symbols = searchParams.get("symbols");

    // Single symbol quote
    if (symbol) {
        try {
            const quote = await getStockQuote(symbol);
            if (!quote) {
                return NextResponse.json(
                    { error: "Quote not found" },
                    { status: 404 }
                );
            }
            return NextResponse.json(quote);
        } catch (error) {
            console.error("Price fetch error:", error);
            return NextResponse.json(
                { error: "Failed to fetch price" },
                { status: 500 }
            );
        }
    }

    // Batch quotes
    if (symbols) {
        try {
            const symbolList = symbols.split(",").map((s) => s.trim());
            const quotes = await getBatchQuotes(symbolList);

            // Convert Map to object for JSON serialization
            const quotesObj: Record<string, { price: number; change: number; changePercent: number }> = {};
            quotes.forEach((value, key) => {
                quotesObj[key] = value;
            });

            return NextResponse.json({ quotes: quotesObj });
        } catch (error) {
            console.error("Batch price fetch error:", error);
            return NextResponse.json(
                { error: "Failed to fetch prices" },
                { status: 500 }
            );
        }
    }

    return NextResponse.json(
        { error: "Symbol or symbols parameter required" },
        { status: 400 }
    );
}
