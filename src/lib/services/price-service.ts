import { createClient } from "@/lib/supabase/server";
import { getHistoricalPrices as fetchFromAlphaVantage } from "@/lib/api/alpha-vantage";
import { getYFinanceHistoricalPrices, isYFinanceAvailable } from "@/lib/api/yfinance";
import { HistoricalPrice, CachedPriceData } from "@/types/price-history";

// Data source preference: "yfinance" | "alphavantage" | "auto"
const DEFAULT_DATA_SOURCE = process.env.PRICE_DATA_SOURCE || "auto";

// Default period for historical data: "max" for maximum available history
const DEFAULT_PERIOD = process.env.PRICE_HISTORY_PERIOD || "max";

/**
 * Fetch fresh price data from the preferred source
 * Tries yfinance first (unlimited), falls back to Alpha Vantage (25/day limit)
 * 
 * @param symbol - Stock ticker symbol
 * @param source - Data source preference
 * @param period - Time period ("1y", "5y", "max", etc.) - defaults to "max" for full history
 */
async function fetchFreshPriceData(
    symbol: string,
    source: string = DEFAULT_DATA_SOURCE,
    period: string = DEFAULT_PERIOD
): Promise<{ prices: HistoricalPrice[]; source: string }> {
    // If yfinance is explicitly requested or auto mode
    if (source === "yfinance" || source === "auto") {
        const yfinanceAvailable = await isYFinanceAvailable();

        if (yfinanceAvailable) {
            console.log(`[PriceService] Fetching from yfinance for ${symbol} (period: ${period})`);
            const prices = await getYFinanceHistoricalPrices(symbol, period, "1d");

            if (prices.length > 0) {
                return { prices, source: "yfinance" };
            }
            console.log(`[PriceService] yfinance returned no data for ${symbol}`);
        } else {
            console.log(`[PriceService] yfinance server not available`);
        }
    }

    // Fall back to Alpha Vantage or if explicitly requested
    if (source === "alphavantage" || source === "auto") {
        console.log(`[PriceService] Fetching from Alpha Vantage for ${symbol}`);
        const prices = await fetchFromAlphaVantage(symbol);
        return { prices, source: "alphavantage" };
    }

    return { prices: [], source: "none" };
}

/**
 * Get historical prices with caching in Supabase
 * 1. Check cache first
 * 2. If cache is recent (≤1 day old) AND has enough data, return it
 * 3. If no cache, stale, or insufficient data, fetch from yfinance (primary) or Alpha Vantage (fallback)
 * 4. Save to Supabase and return
 */
export async function getCachedHistoricalPrices(
    symbol: string,
    assetType: string = "stock"
): Promise<CachedPriceData> {
    const supabase = await createClient();

    // Minimum records to consider cache complete (~1 year of trading days)
    const MIN_CACHE_RECORDS = 250;

    // 1. Check cache in Supabase
    const { data: cachedData, error: cacheError } = await supabase
        .from("price_history")
        .select("*")
        .eq("asset_symbol", symbol.toUpperCase())
        .order("price_date", { ascending: false });

    if (cacheError) {
        console.error(`[PriceService] Cache read error for ${symbol}:`, cacheError);
    }

    // 2. If we have cached data, check if it's recent enough AND has enough records
    if (cachedData && cachedData.length > 0) {
        const mostRecentDate = new Date(cachedData[0].price_date);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        const isRecentEnough = mostRecentDate >= yesterday;
        const hasEnoughData = cachedData.length >= MIN_CACHE_RECORDS;

        // If cache is recent AND has enough data, use it
        if (isRecentEnough && hasEnoughData) {
            console.log(
                `[PriceService] Using cached data for ${symbol} (${cachedData.length} records)`
            );

            return {
                prices: cachedData.map((row) => ({
                    date: row.price_date,
                    open: row.open_price || row.close_price,
                    high: row.high_price || row.close_price,
                    low: row.low_price || row.close_price,
                    close: row.close_price,
                    volume: row.volume || 0,
                })),
                lastUpdated: cachedData[0].price_date,
                fromCache: true,
            };
        }

        // Log reason for refresh
        if (!isRecentEnough) {
            console.log(
                `[PriceService] Cache for ${symbol} is stale (last: ${mostRecentDate.toISOString()})`
            );
        } else if (!hasEnoughData) {
            console.log(
                `[PriceService] Cache for ${symbol} has insufficient data (${cachedData.length} records, need ${MIN_CACHE_RECORDS}+). Refreshing...`
            );
        }
    }

    // 3. Fetch fresh data from preferred source (yfinance -> Alpha Vantage)
    const { prices: freshData, source } = await fetchFreshPriceData(symbol);

    // If API failed but we have stale cache, return it
    if (freshData.length === 0 && cachedData && cachedData.length > 0) {
        console.log(
            `[PriceService] API failed, using stale cache for ${symbol}`
        );
        return {
            prices: cachedData.map((row) => ({
                date: row.price_date,
                open: row.open_price || row.close_price,
                high: row.high_price || row.close_price,
                low: row.low_price || row.close_price,
                close: row.close_price,
                volume: row.volume || 0,
            })),
            lastUpdated: cachedData[0].price_date,
            fromCache: true,
        };
    }

    // If no data at all, return empty
    if (freshData.length === 0) {
        console.log(`[PriceService] No data available for ${symbol}`);
        return {
            prices: [],
            lastUpdated: "",
            fromCache: false,
        };
    }

    // 4. Save to Supabase (upsert to avoid duplicates)
    const recordsToUpsert = freshData.map((d) => ({
        asset_symbol: symbol.toUpperCase(),
        asset_type: assetType,
        price_date: d.date,
        open_price: d.open,
        high_price: d.high,
        low_price: d.low,
        close_price: d.close,
        volume: d.volume,
    }));

    // Batch upsert in chunks to avoid payload limits
    const CHUNK_SIZE = 500;
    for (let i = 0; i < recordsToUpsert.length; i += CHUNK_SIZE) {
        const chunk = recordsToUpsert.slice(i, i + CHUNK_SIZE);
        const { error: upsertError } = await supabase
            .from("price_history")
            .upsert(chunk, {
                onConflict: "asset_symbol,price_date",
                ignoreDuplicates: false,
            });

        if (upsertError) {
            console.error(
                `[PriceService] Upsert error for ${symbol} (chunk ${i / CHUNK_SIZE}):`,
                upsertError
            );
        }
    }

    console.log(
        `[PriceService] Cached ${freshData.length} records for ${symbol} (source: ${source})`
    );

    // 5. Return fresh data
    return {
        prices: freshData,
        lastUpdated: freshData[0]?.date || "",
        fromCache: false,
    };
}

/**
 * Get historical prices for multiple symbols
 * Useful for calculating total portfolio value over time
 * 
 * Uses yfinance by default (no rate limit), falls back to Alpha Vantage
 */
export async function getMultipleHistoricalPrices(
    symbols: string[]
): Promise<Map<string, HistoricalPrice[]>> {
    const results = new Map<string, HistoricalPrice[]>();

    // Check if yfinance is available
    const yfinanceAvailable = await isYFinanceAvailable();

    if (yfinanceAvailable) {
        console.log(`[PriceService] Using yfinance for batch fetch (${symbols.length} symbols)`);

        // yfinance has no rate limit, we can fetch faster
        for (const symbol of symbols) {
            const data = await getCachedHistoricalPrices(symbol);
            results.set(symbol, data.prices);
        }
    } else {
        // Fall back to sequential Alpha Vantage with rate limiting
        console.log(`[PriceService] Using Alpha Vantage for batch fetch (${symbols.length} symbols)`);

        for (let i = 0; i < symbols.length; i++) {
            const symbol = symbols[i];
            const data = await getCachedHistoricalPrices(symbol);
            results.set(symbol, data.prices);

            // Add delay between requests to respect Alpha Vantage rate limit
            // Only delay if there are more symbols and we actually called the API (not cached)
            if (i < symbols.length - 1 && !data.fromCache) {
                await new Promise((resolve) => setTimeout(resolve, 1500));
            }
        }
    }

    return results;
}

/**
 * Force refresh price data from API (bypass cache)
 */
export async function refreshHistoricalPrices(
    symbol: string,
    assetType: string = "stock"
): Promise<CachedPriceData> {
    const supabase = await createClient();

    // Fetch fresh data
    const { prices: freshData, source } = await fetchFreshPriceData(symbol);

    if (freshData.length === 0) {
        console.log(`[PriceService] Refresh failed - no data for ${symbol}`);
        return {
            prices: [],
            lastUpdated: "",
            fromCache: false,
        };
    }

    // Save to Supabase
    const recordsToUpsert = freshData.map((d) => ({
        asset_symbol: symbol.toUpperCase(),
        asset_type: assetType,
        price_date: d.date,
        open_price: d.open,
        high_price: d.high,
        low_price: d.low,
        close_price: d.close,
        volume: d.volume,
    }));

    const CHUNK_SIZE = 500;
    for (let i = 0; i < recordsToUpsert.length; i += CHUNK_SIZE) {
        const chunk = recordsToUpsert.slice(i, i + CHUNK_SIZE);
        const { error: upsertError } = await supabase
            .from("price_history")
            .upsert(chunk, {
                onConflict: "asset_symbol,price_date",
                ignoreDuplicates: false,
            });

        if (upsertError) {
            console.error(
                `[PriceService] Refresh upsert error for ${symbol}:`,
                upsertError
            );
        }
    }

    console.log(
        `[PriceService] Refreshed ${freshData.length} records for ${symbol} (source: ${source})`
    );

    return {
        prices: freshData,
        lastUpdated: freshData[0]?.date || "",
        fromCache: false,
    };
}
