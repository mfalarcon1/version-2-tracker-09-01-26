import { NextRequest, NextResponse } from "next/server";
import { getYFinanceHistoricalPrices, isYFinanceAvailable } from "@/lib/api/yfinance";
import { getHistoricalPrices as getAlphaVantageHistoricalPrices } from "@/lib/api/alpha-vantage";

/**
 * GET /api/prices/yfinance?symbol=TSLA&period=1y&interval=1d
 * 
 * Fetches historical prices using yfinance (primary) with Alpha Vantage as fallback.
 * This endpoint tries yfinance first, then falls back to Alpha Vantage if unavailable.
 */
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const symbol = searchParams.get("symbol");
    const period = searchParams.get("period") || "1y";
    const interval = searchParams.get("interval") || "1d";
    const source = searchParams.get("source") || "auto"; // "yfinance", "alphavantage", or "auto"

    if (!symbol) {
        return NextResponse.json(
            { error: "Symbol parameter is required" },
            { status: 400 }
        );
    }

    try {
        let prices: Array<{ date: string; open: number; high: number; low: number; close: number; volume: number }> = [];
        let dataSource = "";

        // Determine which source to use
        if (source === "alphavantage") {
            // Force Alpha Vantage
            prices = await getAlphaVantageHistoricalPrices(symbol);
            dataSource = "alphavantage";
        } else if (source === "yfinance") {
            // Force yfinance
            prices = await getYFinanceHistoricalPrices(symbol, period, interval);
            dataSource = "yfinance";
        } else {
            // Auto mode: try yfinance first, fall back to Alpha Vantage
            const yfinanceAvailable = await isYFinanceAvailable();

            if (yfinanceAvailable) {
                prices = await getYFinanceHistoricalPrices(symbol, period, interval);
                dataSource = "yfinance";
            }

            // If yfinance failed or returned empty, try Alpha Vantage
            if (prices.length === 0) {
                console.log(`[API] yfinance returned no data, falling back to Alpha Vantage for ${symbol}`);
                prices = await getAlphaVantageHistoricalPrices(symbol);
                dataSource = "alphavantage";
            }
        }

        if (prices.length === 0) {
            return NextResponse.json(
                {
                    error: `No historical data found for ${symbol}`,
                    symbol: symbol.toUpperCase(),
                    source: dataSource
                },
                { status: 404 }
            );
        }

        return NextResponse.json({
            symbol: symbol.toUpperCase(),
            source: dataSource,
            period,
            interval,
            count: prices.length,
            prices,
        });

    } catch (error) {
        console.error(`[API] Error fetching historical prices for ${symbol}:`, error);
        return NextResponse.json(
            { error: "Failed to fetch historical prices" },
            { status: 500 }
        );
    }
}
