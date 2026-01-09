import { AssetSearchResult } from "@/types/asset";

const FINNHUB_BASE_URL = "https://finnhub.io/api/v1";

interface FinnhubQuote {
    c: number; // Current price
    d: number; // Change
    dp: number; // Percent change
    h: number; // High price of the day
    l: number; // Low price of the day
    o: number; // Open price of the day
    pc: number; // Previous close price
    t: number; // Timestamp
}

interface FinnhubSearchResult {
    count: number;
    result: Array<{
        description: string;
        displaySymbol: string;
        symbol: string;
        type: string;
    }>;
}

export async function getStockQuote(symbol: string): Promise<{
    price: number;
    change: number;
    changePercent: number;
} | null> {
    const apiKey = process.env.FINNHUB_API_KEY;

    if (!apiKey) {
        console.error("FINNHUB_API_KEY is not set");
        return null;
    }

    try {
        const response = await fetch(
            `${FINNHUB_BASE_URL}/quote?symbol=${symbol}&token=${apiKey}`,
            { next: { revalidate: 300 } } // Cache for 5 minutes
        );

        if (!response.ok) {
            throw new Error(`Finnhub API error: ${response.status}`);
        }

        const data: FinnhubQuote = await response.json();

        // Check if we got valid data
        if (data.c === 0 && data.pc === 0) {
            return null;
        }

        return {
            price: data.c,
            change: data.d,
            changePercent: data.dp,
        };
    } catch (error) {
        console.error(`Error fetching quote for ${symbol}:`, error);
        return null;
    }
}

export async function searchStocks(query: string): Promise<AssetSearchResult[]> {
    const apiKey = process.env.FINNHUB_API_KEY;

    if (!apiKey) {
        console.error("FINNHUB_API_KEY is not set");
        return [];
    }

    try {
        const response = await fetch(
            `${FINNHUB_BASE_URL}/search?q=${encodeURIComponent(query)}&token=${apiKey}`
        );

        if (!response.ok) {
            throw new Error(`Finnhub API error: ${response.status}`);
        }

        const data: FinnhubSearchResult = await response.json();

        // Filter to only US stocks (no OTC, etc.)
        return data.result
            .filter(
                (item) =>
                    item.type === "Common Stock" &&
                    !item.symbol.includes(".") // Exclude non-US exchanges
            )
            .slice(0, 10)
            .map((item) => ({
                symbol: item.symbol,
                name: item.description,
                type: "stock",
            }));
    } catch (error) {
        console.error("Error searching stocks:", error);
        return [];
    }
}

export async function getBatchQuotes(
    symbols: string[]
): Promise<Map<string, { price: number; change: number; changePercent: number }>> {
    const quotes = new Map();

    // Finnhub doesn't support batch quotes, so we need to fetch one by one
    // We limit to avoid rate limiting
    const limitedSymbols = symbols.slice(0, 10);

    await Promise.all(
        limitedSymbols.map(async (symbol) => {
            const quote = await getStockQuote(symbol);
            if (quote) {
                quotes.set(symbol, quote);
            }
        })
    );

    return quotes;
}
