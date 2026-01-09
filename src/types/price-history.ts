export interface HistoricalPrice {
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export interface PriceHistoryRecord {
    id: string;
    asset_symbol: string;
    asset_type: string;
    price_date: string;
    open_price: number | null;
    high_price: number | null;
    low_price: number | null;
    close_price: number;
    volume: number | null;
    created_at: string;
}

export interface CachedPriceData {
    prices: HistoricalPrice[];
    lastUpdated: string;
    fromCache: boolean;
}
