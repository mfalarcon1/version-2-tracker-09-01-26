"use client";

import {
    Area,
    AreaChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { formatCurrency } from "@/lib/utils/format";

interface PortfolioChartProps {
    data: Array<{
        date: string;
        value: number;
    }>;
    valueChange: number;
}

export function PortfolioChart({ data, valueChange }: PortfolioChartProps) {
    const isPositive = valueChange >= 0;
    const gradientId = "portfolioGradient";
    const strokeColor = isPositive ? "#10b981" : "#ef4444";
    const fillColor = isPositive ? "#10b981" : "#ef4444";

    if (data.length === 0) {
        return (
            <div className="h-[300px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                <p className="text-slate-500">
                    Add more transactions to see your portfolio chart
                </p>
            </div>
        );
    }

    return (
        <div className="h-[300px] w-full">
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
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        dy={10}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`}
                        dx={-10}
                        width={60}
                    />
                    <Tooltip
                        content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                                return (
                                    <div className="rounded-lg border border-slate-700 bg-slate-800 p-3 shadow-lg">
                                        <p className="text-xs text-slate-400">
                                            {payload[0].payload.date}
                                        </p>
                                        <p className="text-lg font-bold text-slate-100">
                                            {formatCurrency(payload[0].value as number)}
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
        </div>
    );
}
