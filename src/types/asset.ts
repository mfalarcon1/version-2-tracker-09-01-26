export interface Asset {
    id: string;
    symbol: string;
    name: string;
    asset_type: "stock" | "crypto" | "etf";
    logo_url?: string;
    created_at: string;
}

export interface AssetWithPrice extends Asset {
    currentPrice: number;
    priceChange: number;
    priceChangePercent: number;
}

export interface AssetSearchResult {
    symbol: string;
    name: string;
    type: string;
}
