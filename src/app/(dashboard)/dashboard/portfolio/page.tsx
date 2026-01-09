import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getBatchQuotes } from "@/lib/api/finnhub";
import { getMultipleHistoricalPrices } from "@/lib/services/price-service";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    formatCurrency,
    formatPercent,
    getValueColorClass,
} from "@/lib/utils/format";
import { calculateHoldingGainLoss, calculateTotalInvested } from "@/lib/utils/calculations";
import { Holding } from "@/types/transaction";
import { PortfolioValueChart } from "@/components/charts/portfolio-value-chart";
import { HistoricalPrice } from "@/types/price-history";

export default async function PortfolioPage() {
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
        .select("id, name")
        .eq("user_id", user.id)
        .limit(1)
        .single();

    // Get holdings from the view
    const { data: holdingsData } = await supabase
        .from("holdings")
        .select("*")
        .eq("portfolio_id", portfolio?.id);

    // Get ALL transactions for chart calculation
    const { data: allTransactions } = await supabase
        .from("transactions")
        .select(`
      id,
      type,
      quantity,
      price_per_unit,
      total_amount,
      transaction_date,
      asset:assets (
        symbol
      )
    `)
        .eq("portfolio_id", portfolio?.id)
        .order("transaction_date", { ascending: true });

    // Fetch current prices for holdings
    const holdings: Holding[] = holdingsData || [];
    const symbols = holdings.map((h) => h.symbol);
    const quotes = symbols.length > 0 ? await getBatchQuotes(symbols) : new Map();

    // Build price map for current prices
    const currentPrices: Record<string, number> = {};
    holdings.forEach((h) => {
        const quote = quotes.get(h.symbol);
        currentPrices[h.symbol] = quote?.price || 0;
    });

    // Calculate holdings with current prices
    const holdingsWithPrices = holdings.map((holding) => {
        const quote = quotes.get(holding.symbol);
        const currentPrice = quote?.price || 0;
        const currentValue = holding.total_quantity * currentPrice;
        const costBasis = holding.total_quantity * holding.average_cost;
        const gainLoss = calculateHoldingGainLoss(
            holding.total_quantity,
            holding.average_cost,
            currentPrice
        );

        return {
            ...holding,
            currentPrice,
            currentValue,
            costBasis,
            gainLoss: gainLoss.amount,
            gainLossPercent: gainLoss.percent,
            priceChange: quote?.change || 0,
            priceChangePercent: quote?.changePercent || 0,
        };
    });

    // Sort by value descending
    holdingsWithPrices.sort((a, b) => (b.currentValue || 0) - (a.currentValue || 0));

    // Calculate totals
    const totalValue = holdingsWithPrices.reduce(
        (sum, h) => sum + (h.currentValue || 0),
        0
    );
    const totalInvested = calculateTotalInvested(holdings);

    // Transform transactions for chart
    const transactionsForChart = (allTransactions || []).map((t) => {
        // Handle Supabase relation - could be object or array
        const asset = Array.isArray(t.asset) ? t.asset[0] : t.asset;
        return {
            date: t.transaction_date,
            type: t.type as "buy" | "sell",
            quantity: t.quantity,
            pricePerUnit: t.price_per_unit,
            totalAmount: t.total_amount,
            symbol: asset?.symbol || "",
        };
    });

    // Fetch historical prices for chart (uses caching)
    let historicalPrices: Record<string, HistoricalPrice[]> = {};
    if (symbols.length > 0) {
        try {
            const historicalMap = await getMultipleHistoricalPrices(symbols);
            historicalPrices = Object.fromEntries(historicalMap);
        } catch (error) {
            console.error("Failed to fetch historical prices:", error);
            // Continue without historical data - chart will use current prices
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-100">Portfolio</h1>
                    <p className="text-slate-400 mt-1 text-sm sm:text-base">
                        {portfolio?.name || "My Portfolio"}
                    </p>
                </div>
                <Link href="/dashboard/transactions/new">
                    <Button className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Transaction
                    </Button>
                </Link>
            </div>

            {/* Portfolio Performance Chart */}
            <Card className="border-slate-800 bg-slate-900/50">
                <CardContent className="pt-6">
                    <PortfolioValueChart
                        currentValue={totalValue}
                        investedValue={totalInvested}
                        transactions={transactionsForChart}
                        currentPrices={currentPrices}
                        historicalPrices={historicalPrices}
                    />
                </CardContent>
            </Card>

            {/* Holdings Table */}
            <Card className="border-slate-800 bg-slate-900/50">
                <CardHeader>
                    <CardTitle className="text-slate-100">Your Holdings</CardTitle>
                    <CardDescription className="text-slate-400">
                        {holdingsWithPrices.length} positions
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {holdingsWithPrices.length > 0 ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-slate-800 hover:bg-transparent">
                                        <TableHead className="text-slate-400">Asset</TableHead>
                                        <TableHead className="text-slate-400 text-right">
                                            Shares
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right hidden sm:table-cell">
                                            Avg Cost
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right">
                                            Price
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right">
                                            Value
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right">
                                            P&L
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right hidden md:table-cell">
                                            Today
                                        </TableHead>
                                        <TableHead className="text-slate-400 text-right hidden lg:table-cell">
                                            Allocation
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {holdingsWithPrices.map((holding) => {
                                        const allocation =
                                            totalValue > 0
                                                ? ((holding.currentValue || 0) / totalValue) * 100
                                                : 0;

                                        return (
                                            <TableRow
                                                key={holding.asset_id}
                                                className="border-slate-800 hover:bg-slate-800/50"
                                            >
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg bg-slate-700 font-bold text-emerald-500 text-xs sm:text-sm">
                                                            {holding.symbol.slice(0, 2)}
                                                        </div>
                                                        <div>
                                                            <div className="font-medium text-slate-100 text-sm sm:text-base">
                                                                {holding.symbol}
                                                            </div>
                                                            <div className="text-xs text-slate-400 max-w-[100px] sm:max-w-[150px] truncate">
                                                                {holding.name}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-right text-slate-300 text-sm">
                                                    {holding.total_quantity.toLocaleString(undefined, {
                                                        minimumFractionDigits: 0,
                                                        maximumFractionDigits: 4,
                                                    })}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-300 hidden sm:table-cell">
                                                    {formatCurrency(holding.average_cost)}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-100 font-medium">
                                                    {formatCurrency(holding.currentPrice)}
                                                </TableCell>
                                                <TableCell className="text-right text-slate-100 font-medium">
                                                    {formatCurrency(holding.currentValue || 0)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div
                                                        className={`font-medium text-sm ${getValueColorClass(holding.gainLoss || 0)}`}
                                                    >
                                                        {(holding.gainLoss || 0) >= 0 ? "+" : ""}
                                                        {formatCurrency(holding.gainLoss || 0)}
                                                    </div>
                                                    <div
                                                        className={`text-xs ${getValueColorClass(holding.gainLossPercent || 0)}`}
                                                    >
                                                        {formatPercent(holding.gainLossPercent || 0)}
                                                    </div>
                                                </TableCell>
                                                <TableCell
                                                    className={`text-right hidden md:table-cell ${getValueColorClass(holding.priceChangePercent || 0)}`}
                                                >
                                                    {formatPercent(holding.priceChangePercent || 0)}
                                                </TableCell>
                                                <TableCell className="text-right hidden lg:table-cell">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <div className="w-12 h-2 bg-slate-700 rounded-full overflow-hidden">
                                                            <div
                                                                className="h-full bg-emerald-500 rounded-full"
                                                                style={{ width: `${Math.min(allocation, 100)}%` }}
                                                            />
                                                        </div>
                                                        <span className="text-slate-400 text-xs w-10 text-right">
                                                            {allocation.toFixed(1)}%
                                                        </span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="h-[200px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                            <div className="text-center">
                                <p className="text-slate-500 mb-4">
                                    No holdings yet. Add transactions to build your portfolio.
                                </p>
                                <Link href="/dashboard/transactions/new">
                                    <Button className="bg-emerald-600 hover:bg-emerald-500">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add your first transaction
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
