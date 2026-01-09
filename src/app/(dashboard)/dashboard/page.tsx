import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getBatchQuotes } from "@/lib/api/finnhub";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    TrendingUp,
    TrendingDown,
    DollarSign,
    BarChart3,
    Plus,
    ArrowUpCircle,
    ArrowDownCircle,
} from "lucide-react";
import {
    formatCurrency,
    formatPercent,
    formatDate,
    getValueColorClass,
} from "@/lib/utils/format";
import {
    calculateTotalInvested,
    calculateHoldingGainLoss,
} from "@/lib/utils/calculations";
import { Holding } from "@/types/transaction";
import { AllocationChart } from "@/components/charts/allocation-chart";

export default async function DashboardPage() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    // Get user's portfolio
    const { data: portfolio } = await supabase
        .from("portfolios")
        .select("id")
        .eq("user_id", user.id)
        .limit(1)
        .single();

    // Get holdings from the view
    const { data: holdingsData } = await supabase
        .from("holdings")
        .select("*")
        .eq("portfolio_id", portfolio?.id);

    // Get recent transactions
    const { data: recentTransactions } = await supabase
        .from("transactions")
        .select(
            `
      *,
      asset:assets (
        symbol,
        name,
        asset_type
      )
    `
        )
        .eq("portfolio_id", portfolio?.id)
        .order("transaction_date", { ascending: false })
        .limit(5);

    // Fetch current prices for holdings
    const holdings: Holding[] = holdingsData || [];
    const symbols = holdings.map((h) => h.symbol);
    const quotes = symbols.length > 0 ? await getBatchQuotes(symbols) : new Map();

    // Calculate holdings with current prices
    const holdingsWithPrices = holdings.map((holding) => {
        const quote = quotes.get(holding.symbol);
        const currentPrice = quote?.price || 0;
        const currentValue = holding.total_quantity * currentPrice;
        const gainLoss = calculateHoldingGainLoss(
            holding.total_quantity,
            holding.average_cost,
            currentPrice
        );

        return {
            ...holding,
            currentPrice,
            currentValue,
            gainLoss: gainLoss.amount,
            gainLossPercent: gainLoss.percent,
            priceChange: quote?.change || 0,
            priceChangePercent: quote?.changePercent || 0,
        };
    });

    // Calculate portfolio totals
    const totalValue = holdingsWithPrices.reduce(
        (sum, h) => sum + (h.currentValue || 0),
        0
    );
    const totalInvested = calculateTotalInvested(holdings);
    const totalGainLoss = totalValue - totalInvested;
    const totalGainLossPercent =
        totalInvested > 0 ? (totalGainLoss / totalInvested) * 100 : 0;
    const todayChange = holdingsWithPrices.reduce(
        (sum, h) => sum + h.total_quantity * (h.priceChange || 0),
        0
    );
    const todayChangePercent =
        totalValue > 0 ? (todayChange / (totalValue - todayChange)) * 100 : 0;

    // Prepare allocation data for pie chart
    const allocationData = holdingsWithPrices
        .map((h) => ({
            symbol: h.symbol,
            name: h.name,
            value: h.currentValue || 0,
            percent: totalValue > 0 ? ((h.currentValue || 0) / totalValue) * 100 : 0,
        }))
        .sort((a, b) => b.value - a.value);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-100">Dashboard</h1>
                    <p className="text-slate-400 mt-1 text-sm sm:text-base">
                        Track your investment portfolio performance
                    </p>
                </div>
                <Link href="/dashboard/transactions/new">
                    <Button className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Transaction
                    </Button>
                </Link>
            </div>

            {/* Stats Cards */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                <Card className="border-slate-800 bg-slate-900/50">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs sm:text-sm font-medium text-slate-400">
                            Portfolio Value
                        </CardTitle>
                        <DollarSign className="h-4 w-4 text-emerald-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg sm:text-2xl font-bold text-slate-100">
                            {formatCurrency(totalValue)}
                        </div>
                        <p
                            className={`text-xs flex items-center gap-1 mt-1 ${getValueColorClass(totalGainLoss)}`}
                        >
                            {totalGainLoss >= 0 ? (
                                <TrendingUp className="h-3 w-3" />
                            ) : (
                                <TrendingDown className="h-3 w-3" />
                            )}
                            <span>{formatPercent(totalGainLossPercent)}</span>
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900/50">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs sm:text-sm font-medium text-slate-400">
                            Invested
                        </CardTitle>
                        <BarChart3 className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-lg sm:text-2xl font-bold text-slate-100">
                            {formatCurrency(totalInvested)}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Cost basis</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900/50">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs sm:text-sm font-medium text-slate-400">
                            Gain/Loss
                        </CardTitle>
                        {totalGainLoss >= 0 ? (
                            <TrendingUp className="h-4 w-4 text-emerald-500" />
                        ) : (
                            <TrendingDown className="h-4 w-4 text-red-500" />
                        )}
                    </CardHeader>
                    <CardContent>
                        <div
                            className={`text-lg sm:text-2xl font-bold ${getValueColorClass(totalGainLoss)}`}
                        >
                            {totalGainLoss >= 0 ? "+" : ""}
                            {formatCurrency(totalGainLoss)}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Unrealized P&L</p>
                    </CardContent>
                </Card>

                <Card className="border-slate-800 bg-slate-900/50">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-xs sm:text-sm font-medium text-slate-400">
                            Today
                        </CardTitle>
                        {todayChange >= 0 ? (
                            <TrendingUp className="h-4 w-4 text-emerald-500" />
                        ) : (
                            <TrendingDown className="h-4 w-4 text-red-500" />
                        )}
                    </CardHeader>
                    <CardContent>
                        <div
                            className={`text-lg sm:text-2xl font-bold ${getValueColorClass(todayChange)}`}
                        >
                            {todayChange >= 0 ? "+" : ""}
                            {formatCurrency(todayChange)}
                        </div>
                        <p
                            className={`text-xs flex items-center gap-1 mt-1 ${getValueColorClass(todayChangePercent)}`}
                        >
                            <span>{formatPercent(todayChangePercent)}</span>
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Main Content */}
            <div className="grid gap-6 lg:grid-cols-7">
                {/* Holdings */}
                <Card className="lg:col-span-4 border-slate-800 bg-slate-900/50">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className="text-slate-100">Holdings</CardTitle>
                            <CardDescription className="text-slate-400">
                                Your current positions
                            </CardDescription>
                        </div>
                        <Link href="/dashboard/portfolio">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="text-slate-400 hover:text-slate-100"
                            >
                                View all
                            </Button>
                        </Link>
                    </CardHeader>
                    <CardContent>
                        {holdingsWithPrices.length > 0 ? (
                            <div className="space-y-3">
                                {holdingsWithPrices.slice(0, 5).map((holding) => (
                                    <div
                                        key={holding.asset_id}
                                        className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-700 font-bold text-emerald-500 text-sm">
                                                {holding.symbol.slice(0, 2)}
                                            </div>
                                            <div>
                                                <div className="font-medium text-slate-100">
                                                    {holding.symbol}
                                                </div>
                                                <div className="text-xs sm:text-sm text-slate-400">
                                                    {holding.total_quantity.toLocaleString(undefined, {
                                                        maximumFractionDigits: 4,
                                                    })}{" "}
                                                    shares
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-medium text-slate-100">
                                                {formatCurrency(holding.currentValue || 0)}
                                            </div>
                                            <div
                                                className={`text-sm ${getValueColorClass(holding.gainLoss || 0)}`}
                                            >
                                                {formatPercent(holding.gainLossPercent || 0)}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="h-[200px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                                <div className="text-center">
                                    <p className="text-slate-500 mb-3">No holdings yet</p>
                                    <Link href="/dashboard/transactions/new">
                                        <Button
                                            size="sm"
                                            className="bg-emerald-600 hover:bg-emerald-500"
                                        >
                                            <Plus className="mr-2 h-4 w-4" />
                                            Add transaction
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Allocation Chart */}
                <Card className="lg:col-span-3 border-slate-800 bg-slate-900/50">
                    <CardHeader>
                        <CardTitle className="text-slate-100">Allocation</CardTitle>
                        <CardDescription className="text-slate-400">
                            Portfolio distribution
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <AllocationChart data={allocationData} />
                    </CardContent>
                </Card>
            </div>

            {/* Recent Transactions */}
            <Card className="border-slate-800 bg-slate-900/50">
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="text-slate-100">Recent Transactions</CardTitle>
                        <CardDescription className="text-slate-400">
                            Latest activity
                        </CardDescription>
                    </div>
                    <Link href="/dashboard/transactions">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="text-slate-400 hover:text-slate-100"
                        >
                            View all
                        </Button>
                    </Link>
                </CardHeader>
                <CardContent>
                    {recentTransactions && recentTransactions.length > 0 ? (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {recentTransactions.map((transaction) => (
                                <div
                                    key={transaction.id}
                                    className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50"
                                >
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`p-2 rounded-lg ${transaction.type === "buy"
                                                    ? "bg-emerald-500/10"
                                                    : "bg-red-500/10"
                                                }`}
                                        >
                                            {transaction.type === "buy" ? (
                                                <ArrowDownCircle className="h-4 w-4 text-emerald-500" />
                                            ) : (
                                                <ArrowUpCircle className="h-4 w-4 text-red-500" />
                                            )}
                                        </div>
                                        <div>
                                            <div className="font-medium text-slate-100">
                                                {transaction.asset?.symbol}
                                            </div>
                                            <div className="text-xs text-slate-400">
                                                {formatDate(transaction.transaction_date)}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <Badge
                                            variant="outline"
                                            className={
                                                transaction.type === "buy"
                                                    ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-500"
                                                    : "border-red-500/50 bg-red-500/10 text-red-500"
                                            }
                                        >
                                            {transaction.type === "buy" ? "Buy" : "Sell"}
                                        </Badge>
                                        <div
                                            className={`text-sm mt-1 ${transaction.type === "buy"
                                                    ? "text-emerald-500"
                                                    : "text-red-500"
                                                }`}
                                        >
                                            {formatCurrency(transaction.total_amount)}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="h-[100px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                            <p className="text-slate-500">No transactions yet</p>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
