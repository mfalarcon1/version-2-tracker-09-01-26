import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TransactionForm } from "@/components/forms/transaction-form";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default async function NewTransactionPage() {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    // Get user's default portfolio
    const { data: portfolio } = await supabase
        .from("portfolios")
        .select("id")
        .eq("user_id", user.id)
        .eq("is_default", true)
        .single();

    if (!portfolio) {
        // If no default portfolio, get any portfolio
        const { data: anyPortfolio } = await supabase
            .from("portfolios")
            .select("id")
            .eq("user_id", user.id)
            .limit(1)
            .single();

        if (!anyPortfolio) {
            return (
                <div className="space-y-6">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-100">
                            Add Transaction
                        </h1>
                        <p className="text-slate-400 mt-1">
                            No portfolio found. Please contact support.
                        </p>
                    </div>
                </div>
            );
        }

        return (
            <div className="space-y-6">
                <div className="flex items-center gap-4">
                    <Link
                        href="/dashboard/transactions"
                        className="rounded-lg p-2 hover:bg-slate-800 transition-colors"
                    >
                        <ArrowLeft className="h-5 w-5 text-slate-400" />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold text-slate-100">
                            Add Transaction
                        </h1>
                        <p className="text-slate-400 mt-1">
                            Record a new buy or sell transaction
                        </p>
                    </div>
                </div>

                <TransactionForm portfolioId={anyPortfolio.id} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-4">
                <Link
                    href="/dashboard/transactions"
                    className="rounded-lg p-2 hover:bg-slate-800 transition-colors"
                >
                    <ArrowLeft className="h-5 w-5 text-slate-400" />
                </Link>
                <div>
                    <h1 className="text-3xl font-bold text-slate-100">Add Transaction</h1>
                    <p className="text-slate-400 mt-1">
                        Record a new buy or sell transaction
                    </p>
                </div>
            </div>

            <TransactionForm portfolioId={portfolio.id} />
        </div>
    );
}
