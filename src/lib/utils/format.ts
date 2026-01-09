/**
 * Format a number as USD currency
 */
export function formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(value);
}

/**
 * Format a number as a percentage
 */
export function formatPercent(value: number): string {
    const sign = value >= 0 ? "+" : "";
    return `${sign}${value.toFixed(2)}%`;
}

/**
 * Format a number with sign
 */
export function formatChange(value: number): string {
    const sign = value >= 0 ? "+" : "";
    return `${sign}${formatCurrency(value)}`;
}

/**
 * Format a date for display
 */
export function formatDate(date: string | Date): string {
    return new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
    }).format(new Date(date));
}

/**
 * Format a date for input fields (YYYY-MM-DD)
 */
export function formatDateForInput(date: Date): string {
    return date.toISOString().split("T")[0];
}

/**
 * Get color class based on value (positive = green, negative = red)
 */
export function getValueColorClass(value: number): string {
    if (value > 0) return "text-emerald-500";
    if (value < 0) return "text-red-500";
    return "text-slate-400";
}
