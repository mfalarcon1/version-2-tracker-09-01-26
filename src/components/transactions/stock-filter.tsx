"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface StockFilterProps {
    stocks: Array<{
        symbol: string;
        name: string;
        transactionCount: number;
    }>;
    selectedSymbol: string | null;
    onSelectSymbol: (symbol: string | null) => void;
}

export function StockFilter({
    stocks,
    selectedSymbol,
    onSelectSymbol,
}: StockFilterProps) {
    if (stocks.length === 0) {
        return null;
    }

    return (
        <div className="flex flex-wrap gap-2">
            <button
                onClick={() => onSelectSymbol(null)}
                className={cn(
                    "px-3 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 border",
                    selectedSymbol === null
                        ? "bg-emerald-500/10 border-emerald-500 text-emerald-500"
                        : "bg-slate-800/50 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                )}
            >
                All ({stocks.reduce((sum, s) => sum + s.transactionCount, 0)})
            </button>
            {stocks.map((stock) => (
                <button
                    key={stock.symbol}
                    onClick={() => onSelectSymbol(stock.symbol)}
                    className={cn(
                        "px-3 py-1.5 text-sm font-medium rounded-lg transition-all duration-200 border flex items-center gap-2",
                        selectedSymbol === stock.symbol
                            ? "bg-emerald-500/10 border-emerald-500 text-emerald-500"
                            : "bg-slate-800/50 border-slate-700 text-slate-400 hover:border-slate-600 hover:text-slate-300"
                    )}
                >
                    <span className="font-bold">{stock.symbol}</span>
                    <span className="text-xs opacity-70">({stock.transactionCount})</span>
                </button>
            ))}
        </div>
    );
}
