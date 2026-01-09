import { NextRequest, NextResponse } from "next/server";
import { getCachedHistoricalPrices } from "@/lib/services/price-service";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const symbol = searchParams.get("symbol");
    const assetType = searchParams.get("type") || "stock";

    if (!symbol) {
        return NextResponse.json(
            { error: "Symbol parameter is required" },
            { status: 400 }
        );
    }

    try {
        const data = await getCachedHistoricalPrices(
            symbol.toUpperCase(),
            assetType
        );

        return NextResponse.json({
            symbol: symbol.toUpperCase(),
            prices: data.prices,
            lastUpdated: data.lastUpdated,
            fromCache: data.fromCache,
            count: data.prices.length,
        });
    } catch (error) {
        console.error(`[API] Error fetching history for ${symbol}:`, error);
        return NextResponse.json(
            { error: "Failed to fetch historical prices" },
            { status: 500 }
        );
    }
}
