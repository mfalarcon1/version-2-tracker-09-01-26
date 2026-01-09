import { HistoricalPrice } from "@/types/price-history";

const YFINANCE_API_URL = process.env.YFINANCE_API_URL || "http://localhost:8000";

interface YFinanceHistoricalResponse {
    symbol: string;
    period: string;
    interval: string;
    count: number;
    prices: Array<{
        date: string;
        open: number;
        high: number;
        low: number;
        close: number;
        volume: number;
    }>;
}

interface YFinanceQuoteResponse {
    ticker: string;
    price: number;
    change: number;
    change_percent: number;
    volume: number;
    timestamp: string;
}

/**
 * Get historical prices from yfinance API
 * This uses a local Python FastAPI server that wraps yfinance
 */
export async function getYFinanceHistoricalPrices(
    symbol: string,
    period: string = "1y",
    interval: string = "1d"
): Promise<HistoricalPrice[]> {
    try {
        const url = `${YFINANCE_API_URL}/api/historical/${symbol}?period=${period}&interval=${interval}`;

        console.log(`[yfinance] Fetching historical prices for ${symbol}`);

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            // Don't cache yfinance data too aggressively
            next: { revalidate: 300 }, // 5 minutes
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            console.error(`[yfinance] Error fetching ${symbol}:`, error);
            return [];
        }

        const data: YFinanceHistoricalResponse = await response.json();

        // Convert to HistoricalPrice format
        const prices: HistoricalPrice[] = data.prices.map((p) => ({
            date: p.date,
            open: p.open,
            high: p.high,
            low: p.low,
            close: p.close,
            volume: p.volume,
        }));

        console.log(`[yfinance] Retrieved ${prices.length} data points for ${symbol}`);

        return prices;

    } catch (error) {
        console.error(`[yfinance] Error fetching ${symbol}:`, error);
        return [];
    }
}

/**
 * Get latest quote from yfinance API
 */
export async function getYFinanceQuote(symbol: string): Promise<{
    price: number;
    change: number;
    changePercent: number;
} | null> {
    try {
        const url = `${YFINANCE_API_URL}/api/quote/${symbol}`;

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            next: { revalidate: 60 }, // 1 minute cache
        });

        if (!response.ok) {
            return null;
        }

        const data: YFinanceQuoteResponse = await response.json();

        return {
            price: data.price,
            change: data.change,
            changePercent: data.change_percent,
        };

    } catch (error) {
        console.error(`[yfinance] Error fetching quote for ${symbol}:`, error);
        return null;
    }
}

/**
 * Get historical prices for multiple symbols
 */
export async function getYFinanceBatchHistorical(
    symbols: string[],
    period: string = "1y",
    interval: string = "1d"
): Promise<Map<string, HistoricalPrice[]>> {
    const results = new Map<string, HistoricalPrice[]>();

    try {
        const symbolsParam = symbols.join(",");
        const url = `${YFINANCE_API_URL}/api/batch?symbols=${symbolsParam}&period=${period}&interval=${interval}`;

        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Content-Type": "application/json",
            },
            next: { revalidate: 300 },
        });

        if (!response.ok) {
            console.error("[yfinance] Batch fetch failed");
            return results;
        }

        const data = await response.json();

        for (const [symbol, symbolData] of Object.entries(data.data)) {
            if (symbolData && (symbolData as { prices: unknown[] }).prices) {
                const prices: HistoricalPrice[] = (symbolData as {
                    prices: Array<{
                        date: string;
                        open: number;
                        high: number;
                        low: number;
                        close: number;
                        volume: number;
                    }>
                }).prices.map((p) => ({
                    date: p.date,
                    open: p.open,
                    high: p.high,
                    low: p.low,
                    close: p.close,
                    volume: p.volume,
                }));
                results.set(symbol, prices);
            }
        }

        return results;

    } catch (error) {
        console.error("[yfinance] Batch fetch error:", error);
        return results;
    }
}

/**
 * Check if yfinance API server is available
 */
export async function isYFinanceAvailable(): Promise<boolean> {
    try {
        const response = await fetch(`${YFINANCE_API_URL}/`, {
            method: "GET",
            next: { revalidate: 0 },
        });
        return response.ok;
    } catch {
        return false;
    }
}
