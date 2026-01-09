import { HistoricalPrice } from "@/types/price-history";

const ALPHA_VANTAGE_BASE_URL = "https://www.alphavantage.co/query";

interface AlphaVantageTimeSeriesResponse {
    "Meta Data"?: {
        "1. Information": string;
        "2. Symbol": string;
        "3. Last Refreshed": string;
        "4. Output Size": string;
        "5. Time Zone": string;
    };
    "Time Series (Daily)"?: Record<
        string,
        {
            "1. open": string;
            "2. high": string;
            "3. low": string;
            "4. close": string;
            "5. volume": string;
        }
    >;
    Note?: string;
    "Error Message"?: string;
}

/**
 * Get historical daily prices from Alpha Vantage
 * Note: Free tier = 25 calls/day
 */
export async function getHistoricalPrices(
    symbol: string
): Promise<HistoricalPrice[]> {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;

    if (!apiKey) {
        console.error("Alpha Vantage API key not configured");
        return [];
    }

    // Use compact for free tier (last 100 data points, ~5 months)
    // Use full for premium (20+ years of data)
    const url = `${ALPHA_VANTAGE_BASE_URL}?function=TIME_SERIES_DAILY&symbol=${symbol}&outputsize=compact&apikey=${apiKey}`;

    console.log(`[Alpha Vantage] Fetching historical prices for ${symbol}`);

    try {
        const response = await fetch(url, {
            next: { revalidate: 86400 }, // Cache for 24 hours
        });

        if (!response.ok) {
            console.error(`[Alpha Vantage] HTTP error: ${response.status}`);
            return [];
        }

        const data: AlphaVantageTimeSeriesResponse = await response.json();

        // Debug: log raw response keys
        console.log(`[Alpha Vantage] Response keys for ${symbol}:`, Object.keys(data));

        // Check for rate limit
        if (data.Note) {
            console.warn(`[Alpha Vantage] Rate limit reached: ${data.Note}`);
            return [];
        }

        // Check for error
        if (data["Error Message"]) {
            console.error(`[Alpha Vantage] Error: ${data["Error Message"]}`);
            return [];
        }

        const timeSeries = data["Time Series (Daily)"];
        if (!timeSeries) {
            console.warn(`[Alpha Vantage] No time series data for ${symbol}. Full response:`, JSON.stringify(data).slice(0, 500));
            return [];
        }

        // Parse and sort by date descending (most recent first)
        const prices: HistoricalPrice[] = Object.entries(timeSeries)
            .map(([date, values]) => ({
                date,
                open: parseFloat(values["1. open"]),
                high: parseFloat(values["2. high"]),
                low: parseFloat(values["3. low"]),
                close: parseFloat(values["4. close"]),
                volume: parseInt(values["5. volume"], 10),
            }))
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        console.log(
            `[Alpha Vantage] Retrieved ${prices.length} data points for ${symbol}`
        );

        return prices;
    } catch (error) {
        console.error(`[Alpha Vantage] Error fetching ${symbol}:`, error);
        return [];
    }
}
