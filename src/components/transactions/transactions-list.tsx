"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus, ArrowUpCircle, ArrowDownCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { formatCurrency, formatDate } from "@/lib/utils/format";
import { DeleteTransactionButton } from "@/components/transactions/delete-transaction-button";
import { EditTransactionButton } from "@/components/transactions/edit-transaction-button";
import { StockFilter } from "@/components/transactions/stock-filter";

interface Transaction {
    id: string;
    type: "buy" | "sell";
    quantity: number;
    price_per_unit: number;
    total_amount: number;
    fees: number;
    transaction_date: string;
    notes: string | null;
    asset: {
        symbol: string;
        name: string;
    } | null;
}

interface TransactionsListProps {
    transactions: Transaction[];
}

export function TransactionsList({ transactions }: TransactionsListProps) {
    const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);

    // Get unique stocks with transaction counts
    const stocksMap = new Map<string, { symbol: string; name: string; count: number }>();
    transactions.forEach((t) => {
        if (t.asset?.symbol) {
            const existing = stocksMap.get(t.asset.symbol);
            if (existing) {
                existing.count++;
            } else {
                stocksMap.set(t.asset.symbol, {
                    symbol: t.asset.symbol,
                    name: t.asset.name,
                    count: 1,
                });
            }
        }
    });

    const stocks = Array.from(stocksMap.values())
        .map((s) => ({
            symbol: s.symbol,
            name: s.name,
            transactionCount: s.count,
        }))
        .sort((a, b) => b.transactionCount - a.transactionCount);

    // Filter transactions
    const filteredTransactions = selectedSymbol
        ? transactions.filter((t) => t.asset?.symbol === selectedSymbol)
        : transactions;

    return (
        <div className="space-y-4">
            {/* Stock Filter */}
            {stocks.length > 0 && (
                <div className="pb-2">
                    <p className="text-sm text-slate-400 mb-2">Filter by stock:</p>
                    <StockFilter
                        stocks={stocks}
                        selectedSymbol={selectedSymbol}
                        onSelectSymbol={setSelectedSymbol}
                    />
                </div>
            )}

            {/* Transactions Table */}
            {filteredTransactions.length > 0 ? (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="border-slate-800 hover:bg-transparent">
                                <TableHead className="text-slate-400">Date</TableHead>
                                <TableHead className="text-slate-400">Type</TableHead>
                                <TableHead className="text-slate-400">Asset</TableHead>
                                <TableHead className="text-slate-400 text-right">
                                    Quantity
                                </TableHead>
                                <TableHead className="text-slate-400 text-right hidden sm:table-cell">
                                    Price
                                </TableHead>
                                <TableHead className="text-slate-400 text-right">
                                    Total
                                </TableHead>
                                <TableHead className="text-slate-400 text-right">
                                    Actions
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredTransactions.map((transaction) => (
                                <TableRow
                                    key={transaction.id}
                                    className="border-slate-800 hover:bg-slate-800/50"
                                >
                                    <TableCell className="text-slate-300 text-sm">
                                        {formatDate(transaction.transaction_date)}
                                    </TableCell>
                                    <TableCell>
                                        {transaction.type === "buy" ? (
                                            <Badge
                                                variant="outline"
                                                className="border-emerald-500/50 bg-emerald-500/10 text-emerald-500"
                                            >
                                                <ArrowDownCircle className="mr-1 h-3 w-3" />
                                                Buy
                                            </Badge>
                                        ) : (
                                            <Badge
                                                variant="outline"
                                                className="border-red-500/50 bg-red-500/10 text-red-500"
                                            >
                                                <ArrowUpCircle className="mr-1 h-3 w-3" />
                                                Sell
                                            </Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div>
                                            <span className="font-medium text-slate-100">
                                                {transaction.asset?.symbol}
                                            </span>
                                            <span className="ml-2 text-xs text-slate-400 hidden sm:inline">
                                                {transaction.asset?.name}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right text-slate-300">
                                        {transaction.quantity.toLocaleString(undefined, {
                                            maximumFractionDigits: 4,
                                        })}
                                    </TableCell>
                                    <TableCell className="text-right text-slate-300 hidden sm:table-cell">
                                        {formatCurrency(transaction.price_per_unit)}
                                    </TableCell>
                                    <TableCell
                                        className={`text-right font-medium ${transaction.type === "buy"
                                                ? "text-emerald-500"
                                                : "text-red-500"
                                            }`}
                                    >
                                        {transaction.type === "buy" ? "-" : "+"}
                                        {formatCurrency(transaction.total_amount)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <EditTransactionButton
                                                transaction={{
                                                    id: transaction.id,
                                                    type: transaction.type,
                                                    quantity: transaction.quantity,
                                                    price_per_unit: transaction.price_per_unit,
                                                    fees: transaction.fees,
                                                    transaction_date: transaction.transaction_date,
                                                    notes: transaction.notes,
                                                    asset: transaction.asset,
                                                }}
                                            />
                                            <DeleteTransactionButton
                                                transactionId={transaction.id}
                                                assetSymbol={transaction.asset?.symbol || "Unknown"}
                                            />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="h-[200px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                    <div className="text-center">
                        <p className="text-slate-500 mb-4">
                            {selectedSymbol
                                ? `No transactions for ${selectedSymbol}`
                                : "No transactions yet"}
                        </p>
                        <Link href="/dashboard/transactions/new">
                            <Button
                                variant="outline"
                                className="border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-slate-100"
                            >
                                <Plus className="mr-2 h-4 w-4" />
                                Add your first transaction
                            </Button>
                        </Link>
                    </div>
                </div>
            )}
        </div>
    );
}
