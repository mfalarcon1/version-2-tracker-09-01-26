"use client";

import { useState, useEffect, useMemo } from "react";
import {
    Area,
    AreaChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { TrendingUp, TrendingDown } from "lucide-react";
import {
    formatCurrency,
    formatPercent,
    getValueColorClass,
} from "@/lib/utils/format";
import { cn } from "@/lib/utils";
import { HistoricalPrice } from "@/types/price-history";

type TimeRange = "1D" | "1W" | "1M" | "3M" | "YTD" | "1Y" | "3Y" | "5Y" | "MAX";

interface Transaction {
    date: string;
    type: "buy" | "sell";
    quantity: number;
    pricePerUnit: number;
    totalAmount: number;
    symbol: string;
}

interface PortfolioValueChartProps {
    currentValue: number;
    investedValue: number;
    transactions: Transaction[];
    currentPrices: Record<string, number>;
    historicalPrices?: Record<string, HistoricalPrice[]>;
}

const timeRanges: { key: TimeRange; label: string }[] = [
    { key: "1W", label: "1W" },
    { key: "1M", label: "1M" },
    { key: "3M", label: "3M" },
    { key: "YTD", label: "YTD" },
    { key: "1Y", label: "1Y" },
    { key: "3Y", label: "3Y" },
    { key: "5Y", label: "5Y" },
    { key: "MAX", label: "MAX" },
];

// Calculate portfolio value at each point based on real transactions and historical prices
function calculatePortfolioHistory(
    transactions: Transaction[],
    currentPrices: Record<string, number>,
    historicalPrices: Record<string, HistoricalPrice[]>,
    range: TimeRange,
    currentValue: number
): { date: string; value: number; invested: number; rawDate: Date }[] {
    if (transactions.length === 0) return [];

    const now = new Date();
    let startDate: Date;

    // Determine start date based on range
    switch (range) {
        case "1D":
            startDate = new Date(now);
            startDate.setDate(startDate.getDate() - 1);
            break;
        case "1W":
            startDate = new Date(now);
            startDate.setDate(startDate.getDate() - 7);
            break;
        case "1M":
            startDate = new Date(now);
            startDate.setMonth(startDate.getMonth() - 1);
            break;
        case "3M":
            startDate = new Date(now);
            startDate.setMonth(startDate.getMonth() - 3);
            break;
        case "YTD":
            startDate = new Date(now.getFullYear(), 0, 1);
            break;
        case "1Y":
            startDate = new Date(now);
            startDate.setFullYear(startDate.getFullYear() - 1);
            break;
        case "3Y":
            startDate = new Date(now);
            startDate.setFullYear(startDate.getFullYear() - 3);
            break;
        case "5Y":
            startDate = new Date(now);
            startDate.setFullYear(startDate.getFullYear() - 5);
            break;
        case "MAX":
            // Start from the first transaction date OR the earliest available historical data
            const firstTxDate = new Date(transactions[0].date);

            // Find the earliest date we have historical data for
            let earliestHistoricalDate = firstTxDate;
            for (const [, prices] of Object.entries(historicalPrices)) {
                if (prices.length > 0) {
                    const firstPriceDate = new Date(prices[prices.length - 1].date);
                    if (firstPriceDate < earliestHistoricalDate) {
                        earliestHistoricalDate = firstPriceDate;
                    }
                }
            }

            // Use the earlier of first transaction or earliest historical data
            startDate = firstTxDate < earliestHistoricalDate ? firstTxDate : earliestHistoricalDate;
            break;
    }

    // Build a price lookup map by date for each symbol
    const priceLookup: Record<string, Map<string, number>> = {};
    for (const [symbol, prices] of Object.entries(historicalPrices)) {
        priceLookup[symbol] = new Map();
        for (const p of prices) {
            priceLookup[symbol].set(p.date, p.close);
        }
    }

    // Sort transactions chronologically
    const sortedTx = [...transactions].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
    );

    // Calculate holdings at each transaction point
    const holdingsHistory: {
        date: Date;
        holdings: Record<string, number>;
        invested: number;
    }[] = [];
    const currentHoldings: Record<string, number> = {};
    let totalInvested = 0;

    sortedTx.forEach((tx) => {
        const txDate = new Date(tx.date);

        if (tx.type === "buy") {
            currentHoldings[tx.symbol] =
                (currentHoldings[tx.symbol] || 0) + tx.quantity;
            totalInvested += tx.totalAmount;
        } else {
            currentHoldings[tx.symbol] =
                (currentHoldings[tx.symbol] || 0) - tx.quantity;
            // For sells, reduce invested proportionally
            const totalQty = Object.values(currentHoldings).reduce(
                (a, b) => a + Math.max(0, b),
                0
            );
            const avgCostBasis = totalQty > 0 ? totalInvested / totalQty : 0;
            totalInvested -= tx.quantity * avgCostBasis;
        }

        holdingsHistory.push({
            date: txDate,
            holdings: { ...currentHoldings },
            invested: totalInvested,
        });
    });

    // Generate daily data points
    const data: { date: string; value: number; invested: number; rawDate: Date }[] = [];
    const oneDayMs = 24 * 60 * 60 * 1000;

    // Determine the interval based on range
    let intervalMs: number;
    switch (range) {
        case "1D":
            intervalMs = 60 * 60 * 1000; // hourly
            break;
        case "1W":
            intervalMs = oneDayMs; // daily
            break;
        case "1M":
            intervalMs = oneDayMs; // daily
            break;
        case "3M":
            intervalMs = 2 * oneDayMs; // every 2 days
            break;
        case "YTD":
        case "1Y":
            intervalMs = 7 * oneDayMs; // weekly
            break;
        case "3Y":
            intervalMs = 14 * oneDayMs; // bi-weekly
            break;
        case "5Y":
            intervalMs = 30 * oneDayMs; // monthly
            break;
        case "MAX":
            const totalDays = Math.ceil(
                (now.getTime() - startDate.getTime()) / oneDayMs
            );
            if (totalDays > 365 * 3) {
                intervalMs = 30 * oneDayMs; // monthly for very long ranges
            } else if (totalDays > 365) {
                intervalMs = 14 * oneDayMs; // bi-weekly for multi-year
            } else if (totalDays > 90) {
                intervalMs = 7 * oneDayMs; // weekly
            } else {
                intervalMs = oneDayMs; // daily
            }
            break;
    }

    // Helper to get price for a symbol on a specific date
    const getPriceForDate = (symbol: string, date: Date): number => {
        const dateStr = date.toISOString().split("T")[0];
        const symbolPrices = priceLookup[symbol];

        if (!symbolPrices || symbolPrices.size === 0) {
            return currentPrices[symbol] || 0;
        }

        // Try exact date
        if (symbolPrices.has(dateStr)) {
            return symbolPrices.get(dateStr)!;
        }

        // Find closest previous date
        const allDates = Array.from(symbolPrices.keys()).sort();
        for (let i = allDates.length - 1; i >= 0; i--) {
            if (allDates[i] <= dateStr) {
                return symbolPrices.get(allDates[i])!;
            }
        }

        // If no previous date, use first available or current
        return symbolPrices.get(allDates[0]) || currentPrices[symbol] || 0;
    };

    // Generate data points
    for (
        let pointTime = startDate.getTime();
        pointTime <= now.getTime();
        pointTime += intervalMs
    ) {
        const pointDate = new Date(pointTime);

        // Find holdings state at this point in time
        let holdingsAtPoint: Record<string, number> = {};
        let investedAtPoint = 0;

        for (const h of holdingsHistory) {
            if (h.date <= pointDate) {
                holdingsAtPoint = h.holdings;
                investedAtPoint = h.invested;
            } else {
                break;
            }
        }

        // Calculate portfolio value using historical prices
        let portfolioValue = 0;
        const hasHistoricalData = Object.keys(historicalPrices).length > 0;

        for (const [symbol, qty] of Object.entries(holdingsAtPoint)) {
            if (qty > 0) {
                const price = hasHistoricalData
                    ? getPriceForDate(symbol, pointDate)
                    : currentPrices[symbol] || 0;
                portfolioValue += qty * price;
            }
        }

        // Format date label
        let dateLabel: string;
        if (range === "1D") {
            dateLabel = pointDate.toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: false,
            });
        } else if (range === "1W") {
            dateLabel = pointDate.toLocaleDateString("en-US", {
                weekday: "short",
                day: "numeric",
            });
        } else if (range === "1M") {
            dateLabel = pointDate.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
            });
        } else if (range === "YTD" || range === "1Y") {
            dateLabel = pointDate.toLocaleDateString("en-US", { month: "short" });
        } else {
            dateLabel = pointDate.toLocaleDateString("en-US", {
                month: "short",
                year: "2-digit",
            });
        }

        data.push({
            date: dateLabel,
            value: portfolioValue,
            invested: investedAtPoint,
            rawDate: pointDate,
        });
    }

    // Ensure the last point matches current value exactly
    if (data.length > 0) {
        data[data.length - 1].value = currentValue;
    }

    return data;
}

export function PortfolioValueChart({
    currentValue,
    investedValue,
    transactions,
    currentPrices,
    historicalPrices = {},
}: PortfolioValueChartProps) {
    const [selectedRange, setSelectedRange] = useState<TimeRange>("1M");
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        setIsClient(true);
    }, []);

    const hasHistoricalData = Object.keys(historicalPrices).length > 0;

    const data = useMemo(() => {
        if (!isClient) return [];
        return calculatePortfolioHistory(
            transactions,
            currentPrices,
            historicalPrices,
            selectedRange,
            currentValue
        );
    }, [
        transactions,
        currentPrices,
        historicalPrices,
        selectedRange,
        currentValue,
        isClient,
    ]);

    // Calculate change for the selected period
    const startValue = data.length > 0 ? data[0].value : 0;
    const change = currentValue - startValue;
    const changePercent = startValue > 0 ? (change / startValue) * 100 : 0;
    const isPositive = change >= 0;

    // Total gain/loss from invested value
    const totalGainLoss = currentValue - investedValue;
    const totalGainLossPercent =
        investedValue > 0 ? (totalGainLoss / investedValue) * 100 : 0;
    const isTotalPositive = totalGainLoss >= 0;

    const gradientId = "portfolioValueGradient";
    const strokeColor = isPositive ? "#10b981" : "#ef4444";
    const fillColor = isPositive ? "#10b981" : "#ef4444";

    const getDateRangeText = () => {
        if (selectedRange === "MAX" && transactions.length > 0) {
            const firstDate = new Date(transactions[0].date);
            return `since ${firstDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}`;
        }
        switch (selectedRange) {
            case "1D":
                return "today";
            case "1W":
                return "this week";
            case "1M":
                return "this month";
            case "3M":
                return "past 3 months";
            case "YTD":
                return "year to date";
            case "1Y":
                return "past year";
            case "3Y":
                return "past 3 years";
            case "5Y":
                return "past 5 years";
            case "MAX":
                return "all time";
        }
    };

    return (
        <div className="space-y-4">
            {/* Value Header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <p className="text-sm text-slate-400 mb-1">Total Portfolio Value</p>
                    <p className="text-3xl sm:text-4xl font-bold text-slate-100">
                        {formatCurrency(currentValue)}
                    </p>
                    <div
                        className={cn(
                            "flex items-center gap-2 mt-1 flex-wrap",
                            getValueColorClass(totalGainLoss)
                        )}
                    >
                        {isTotalPositive ? (
                            <TrendingUp className="h-4 w-4" />
                        ) : (
                            <TrendingDown className="h-4 w-4" />
                        )}
                        <span className="font-medium">
                            {isTotalPositive ? "+" : ""}
                            {formatCurrency(totalGainLoss)}
                        </span>
                        <span className="text-sm">({formatPercent(totalGainLossPercent)})</span>
                        <span className="text-sm text-slate-500">total return</span>
                    </div>
                </div>

                {/* Time Range Selector */}
                <div className="flex gap-1 bg-slate-800/50 p-1 rounded-lg">
                    {timeRanges.map((range) => (
                        <button
                            key={range.key}
                            onClick={() => setSelectedRange(range.key)}
                            className={cn(
                                "px-3 py-1.5 text-sm font-medium rounded-md transition-all duration-200",
                                selectedRange === range.key
                                    ? "bg-slate-700 text-slate-100"
                                    : "text-slate-400 hover:text-slate-300"
                            )}
                        >
                            {range.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Period Change Info */}
            {isClient && data.length > 1 && (
                <div
                    className={cn(
                        "flex items-center gap-2 text-sm",
                        getValueColorClass(change)
                    )}
                >
                    <span className="text-slate-400">Period change:</span>
                    <span className="font-medium">
                        {isPositive ? "+" : ""}
                        {formatCurrency(change)}
                    </span>
                    <span>({formatPercent(changePercent)})</span>
                    <span className="text-slate-500">{getDateRangeText()}</span>
                </div>
            )}

            {/* Chart */}
            <div className="h-[300px] w-full">
                {currentValue > 0 && isClient && data.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                            data={data}
                            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                        >
                            <defs>
                                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={fillColor} stopOpacity={0.3} />
                                    <stop offset="100%" stopColor={fillColor} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <XAxis
                                dataKey="date"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "#64748b", fontSize: 11 }}
                                dy={10}
                                interval="preserveStartEnd"
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: "#64748b", fontSize: 11 }}
                                tickFormatter={(value) => {
                                    if (value >= 1000000) return `$${(value / 1000000).toFixed(1)}M`;
                                    if (value >= 1000) return `$${(value / 1000).toFixed(0)}k`;
                                    return `$${value.toFixed(0)}`;
                                }}
                                dx={-5}
                                width={55}
                                domain={["dataMin * 0.95", "dataMax * 1.05"]}
                            />
                            <Tooltip
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const value = payload[0].value as number;
                                        const invested = payload[0].payload.invested as number;
                                        const pointGainLoss = value - invested;
                                        const pointGainLossPercent =
                                            invested > 0 ? (pointGainLoss / invested) * 100 : 0;
                                        const pointIsPositive = pointGainLoss >= 0;

                                        return (
                                            <div className="rounded-lg border border-slate-700 bg-slate-800 p-3 shadow-xl">
                                                <p className="text-xs text-slate-400 mb-1">
                                                    {payload[0].payload.date}
                                                </p>
                                                <p className="text-lg font-bold text-slate-100">
                                                    {formatCurrency(value)}
                                                </p>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    Invested: {formatCurrency(invested)}
                                                </p>
                                                <p
                                                    className={cn(
                                                        "text-xs",
                                                        pointIsPositive ? "text-emerald-500" : "text-red-500"
                                                    )}
                                                >
                                                    P&L: {pointIsPositive ? "+" : ""}
                                                    {formatCurrency(pointGainLoss)} (
                                                    {formatPercent(pointGainLossPercent)})
                                                </p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Area
                                type="monotone"
                                dataKey="value"
                                stroke={strokeColor}
                                strokeWidth={2}
                                fill={`url(#${gradientId})`}
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                ) : currentValue > 0 && !isClient ? (
                    <div className="h-full flex items-center justify-center">
                        <div className="animate-pulse text-slate-500">Loading chart...</div>
                    </div>
                ) : (
                    <div className="h-full flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                        <p className="text-slate-500">
                            Add transactions to see your portfolio performance
                        </p>
                    </div>
                )}
            </div>

            {/* Note about data source */}
            {isClient && data.length > 0 && (
                <p className="text-xs text-slate-500 text-center">
                    {hasHistoricalData
                        ? "* Chart uses historical market prices"
                        : "* Chart shows portfolio composition valued at current prices"}
                </p>
            )}
        </div>
    );
}
