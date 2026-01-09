"use client";

import { useState, useEffect } from "react";
import { formatCurrency } from "@/lib/utils/format";

interface AllocationChartProps {
    data: Array<{
        symbol: string;
        name: string;
        value: number;
        percent: number;
    }>;
}

const COLORS = [
    "#10b981", // emerald
    "#3b82f6", // blue
    "#8b5cf6", // violet
    "#f59e0b", // amber
    "#ec4899", // pink
    "#14b8a6", // teal
    "#f97316", // orange
    "#6366f1", // indigo
];

export function AllocationChart({ data }: AllocationChartProps) {
    const [isClient, setIsClient] = useState(false);
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

    useEffect(() => {
        setIsClient(true);
    }, []);

    if (data.length === 0) {
        return (
            <div className="h-[200px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                <p className="text-slate-500">No holdings to display</p>
            </div>
        );
    }

    if (!isClient) {
        return (
            <div className="h-[200px] flex items-center justify-center">
                <div className="animate-pulse text-slate-500">Loading chart...</div>
            </div>
        );
    }

    // Calculate SVG paths for pie chart
    const total = data.reduce((sum, d) => sum + d.value, 0);
    const size = 180;
    const center = size / 2;
    const outerRadius = 80;
    const innerRadius = 50;

    let currentAngle = -90; // Start from top

    const slices = data.map((item, index) => {
        const percentage = total > 0 ? (item.value / total) * 100 : 0;
        const angle = (percentage / 100) * 360;
        const startAngle = currentAngle;
        const endAngle = currentAngle + angle;
        currentAngle = endAngle;

        // For a full circle (single item at 100%), use a different approach
        if (percentage >= 99.9) {
            return {
                ...item,
                index,
                path: null, // Will render as full circle
                color: COLORS[index % COLORS.length],
                percentage,
            };
        }

        // Convert angles to radians
        const startRad = (startAngle * Math.PI) / 180;
        const endRad = (endAngle * Math.PI) / 180;

        // Calculate arc points
        const x1Outer = center + outerRadius * Math.cos(startRad);
        const y1Outer = center + outerRadius * Math.sin(startRad);
        const x2Outer = center + outerRadius * Math.cos(endRad);
        const y2Outer = center + outerRadius * Math.sin(endRad);
        const x1Inner = center + innerRadius * Math.cos(endRad);
        const y1Inner = center + innerRadius * Math.sin(endRad);
        const x2Inner = center + innerRadius * Math.cos(startRad);
        const y2Inner = center + innerRadius * Math.sin(startRad);

        const largeArcFlag = angle > 180 ? 1 : 0;

        const path = `
      M ${x1Outer} ${y1Outer}
      A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${x2Outer} ${y2Outer}
      L ${x1Inner} ${y1Inner}
      A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${x2Inner} ${y2Inner}
      Z
    `;

        return {
            ...item,
            index,
            path,
            color: COLORS[index % COLORS.length],
            percentage,
        };
    });

    return (
        <div className="flex flex-col md:flex-row items-center gap-6">
            {/* Custom SVG Pie Chart */}
            <div className="relative">
                <svg width={size} height={size} className="transform -rotate-0">
                    {slices.map((slice, i) => {
                        if (slice.path === null) {
                            // Full circle for single item at 100%
                            return (
                                <g key={`slice-${slice.symbol}-${i}`}>
                                    <circle
                                        cx={center}
                                        cy={center}
                                        r={outerRadius}
                                        fill={slice.color}
                                        className="transition-opacity duration-200"
                                        style={{ opacity: hoveredIndex === null || hoveredIndex === i ? 1 : 0.5 }}
                                        onMouseEnter={() => setHoveredIndex(i)}
                                        onMouseLeave={() => setHoveredIndex(null)}
                                    />
                                    <circle
                                        cx={center}
                                        cy={center}
                                        r={innerRadius}
                                        fill="#0f172a"
                                    />
                                </g>
                            );
                        }
                        return (
                            <path
                                key={`slice-${slice.symbol}-${i}`}
                                d={slice.path}
                                fill={slice.color}
                                className="transition-opacity duration-200 cursor-pointer"
                                style={{ opacity: hoveredIndex === null || hoveredIndex === i ? 1 : 0.5 }}
                                onMouseEnter={() => setHoveredIndex(i)}
                                onMouseLeave={() => setHoveredIndex(null)}
                            />
                        );
                    })}
                </svg>

                {/* Tooltip - Safari compatible */}
                {hoveredIndex !== null && slices[hoveredIndex] && (
                    <div
                        className="absolute text-center pointer-events-none"
                        style={{
                            top: '50%',
                            left: '50%',
                            marginTop: -20,
                            marginLeft: -40,
                            width: 80,
                        }}
                    >
                        <p className="text-lg font-bold text-slate-100">{slices[hoveredIndex].symbol}</p>
                        <p className="text-sm text-slate-400">{slices[hoveredIndex].percentage.toFixed(1)}%</p>
                    </div>
                )}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-3 justify-center md:flex-col md:gap-2">
                {data.slice(0, 6).map((item, index) => (
                    <div
                        key={`legend-${item.symbol}`}
                        className="flex items-center gap-2 cursor-pointer transition-opacity duration-200"
                        style={{ opacity: hoveredIndex === null || hoveredIndex === index ? 1 : 0.5 }}
                        onMouseEnter={() => setHoveredIndex(index)}
                        onMouseLeave={() => setHoveredIndex(null)}
                    >
                        <div
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: COLORS[index % COLORS.length] }}
                        />
                        <span className="text-sm text-slate-300 font-medium">{item.symbol}</span>
                        <span className="text-sm text-slate-500">
                            {item.percent.toFixed(1)}%
                        </span>
                    </div>
                ))}
                {data.length > 6 && (
                    <span className="text-sm text-slate-500">
                        +{data.length - 6} more
                    </span>
                )}
            </div>
        </div>
    );
}
