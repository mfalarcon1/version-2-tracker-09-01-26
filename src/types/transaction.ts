export interface Transaction {
    id: string;
    portfolio_id: string;
    asset_id: string;
    type: "buy" | "sell";
    quantity: number;
    price_per_unit: number;
    total_amount: number;
    fees: number;
    transaction_date: string;
    notes?: string;
    created_at: string;
}

export interface TransactionWithAsset extends Transaction {
    asset: {
        symbol: string;
        name: string;
        asset_type: string;
    };
}

export interface Holding {
    portfolio_id: string;
    asset_id: string;
    symbol: string;
    name: string;
    asset_type: string;
    total_quantity: number;
    average_cost: number;
    currentPrice?: number;
    currentValue?: number;
    gainLoss?: number;
    gainLossPercent?: number;
}
