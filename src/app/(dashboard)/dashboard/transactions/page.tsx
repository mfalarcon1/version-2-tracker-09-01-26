import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { TransactionsList } from "@/components/transactions/transactions-list";

export default async function TransactionsPage() {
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

    // Get transactions with asset info
    const { data: transactions } = await supabase
        .from("transactions")
        .select(
            `
      id,
      type,
      quantity,
      price_per_unit,
      total_amount,
      fees,
      transaction_date,
      notes,
      asset:assets (
        symbol,
        name
      )
    `
        )
        .eq("portfolio_id", portfolio?.id)
        .order("transaction_date", { ascending: false });

    // Transform transactions for the client component
    const transactionsData = (transactions || []).map((t) => {
        const asset = Array.isArray(t.asset) ? t.asset[0] : t.asset;
        return {
            id: t.id,
            type: t.type as "buy" | "sell",
            quantity: t.quantity,
            price_per_unit: t.price_per_unit,
            total_amount: t.total_amount,
            fees: t.fees,
            transaction_date: t.transaction_date,
            notes: t.notes,
            asset: asset ? { symbol: asset.symbol, name: asset.name } : null,
        };
    });

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-100">Transactions</h1>
                    <p className="text-slate-400 mt-1 text-sm sm:text-base">
                        View and manage your investment transactions
                    </p>
                </div>
                <Link href="/dashboard/transactions/new">
                    <Button className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25">
                        <Plus className="mr-2 h-4 w-4" />
                        Add Transaction
                    </Button>
                </Link>
            </div>

            <Card className="border-slate-800 bg-slate-900/50">
                <CardHeader>
                    <CardTitle className="text-slate-100">Transaction History</CardTitle>
                    <CardDescription className="text-slate-400">
                        {transactionsData.length} transactions
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <TransactionsList transactions={transactionsData} />
                </CardContent>
            </Card>
        </div>
    );
}
