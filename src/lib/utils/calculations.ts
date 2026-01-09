import { Holding } from "@/types/transaction";

/**
 * Calculate total portfolio value from holdings with current prices
 */
export function calculatePortfolioValue(holdings: Holding[]): number {
    return holdings.reduce((sum, holding) => {
        return sum + (holding.currentValue || 0);
    }, 0);
}

/**
 * Calculate total invested (cost basis) from holdings
 */
export function calculateTotalInvested(holdings: Holding[]): number {
    return holdings.reduce((sum, holding) => {
        return sum + holding.total_quantity * holding.average_cost;
    }, 0);
}

/**
 * Calculate total gain/loss from holdings
 */
export function calculateTotalGainLoss(holdings: Holding[]): {
    amount: number;
    percent: number;
} {
    const totalValue = calculatePortfolioValue(holdings);
    const totalInvested = calculateTotalInvested(holdings);
    const amount = totalValue - totalInvested;
    const percent = totalInvested > 0 ? (amount / totalInvested) * 100 : 0;

    return { amount, percent };
}

/**
 * Calculate gain/loss for a single holding
 */
export function calculateHoldingGainLoss(
    quantity: number,
    averageCost: number,
    currentPrice: number
): { amount: number; percent: number } {
    const costBasis = quantity * averageCost;
    const currentValue = quantity * currentPrice;
    const amount = currentValue - costBasis;
    const percent = costBasis > 0 ? (amount / costBasis) * 100 : 0;

    return { amount, percent };
}

/**
 * Calculate portfolio allocation percentages
 */
export function calculateAllocation(
    holdings: Holding[]
): Map<string, { symbol: string; value: number; percent: number }> {
    const totalValue = calculatePortfolioValue(holdings);
    const allocation = new Map();

    holdings.forEach((holding) => {
        const value = holding.currentValue || 0;
        const percent = totalValue > 0 ? (value / totalValue) * 100 : 0;
        allocation.set(holding.asset_id, {
            symbol: holding.symbol,
            value,
            percent,
        });
    });

    return allocation;
}
