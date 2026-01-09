export interface Portfolio {
    id: string;
    user_id: string;
    name: string;
    is_default: boolean;
    created_at: string;
    updated_at: string;
}

export interface PortfolioSummary {
    totalValue: number;
    totalInvested: number;
    totalGainLoss: number;
    totalGainLossPercent: number;
    todayChange: number;
    todayChangePercent: number;
}
