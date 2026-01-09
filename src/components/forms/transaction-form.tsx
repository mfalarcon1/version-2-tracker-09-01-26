"use client";

import { useState, useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
    Loader2,
    Search,
    ArrowUpCircle,
    ArrowDownCircle,
    X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import {
    transactionSchema,
    type TransactionFormData,
} from "@/lib/validations/transaction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form";
import { toast } from "sonner";
import { formatCurrency, formatDateForInput } from "@/lib/utils/format";
import { AssetSearchResult } from "@/types/asset";

interface TransactionFormProps {
    portfolioId: string;
}

export function TransactionForm({ portfolioId }: TransactionFormProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<AssetSearchResult[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState<AssetSearchResult | null>(
        null
    );
    const [showDropdown, setShowDropdown] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const router = useRouter();
    const supabase = createClient();

    const form = useForm<TransactionFormData>({
        resolver: zodResolver(transactionSchema),
        defaultValues: {
            type: "buy",
            quantity: 0,
            pricePerUnit: 0,
            fees: 0,
            transactionDate: new Date(),
            notes: "",
        },
    });

    const transactionType = form.watch("type");
    const quantity = form.watch("quantity");
    const pricePerUnit = form.watch("pricePerUnit");
    const fees = form.watch("fees");

    const totalAmount = quantity * pricePerUnit;
    const totalWithFees = totalAmount + (fees || 0);

    // Search assets when query changes
    useEffect(() => {
        const searchAssets = async () => {
            if (searchQuery.length < 1) {
                setSearchResults([]);
                return;
            }

            setIsSearching(true);
            try {
                const response = await fetch(
                    `/api/assets/search?q=${encodeURIComponent(searchQuery)}`
                );
                const data = await response.json();
                setSearchResults(data.results || []);
            } catch (error) {
                console.error("Search error:", error);
            } finally {
                setIsSearching(false);
            }
        };

        const debounce = setTimeout(searchAssets, 300);
        return () => clearTimeout(debounce);
    }, [searchQuery]);

    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (
                searchRef.current &&
                !searchRef.current.contains(event.target as Node)
            ) {
                setShowDropdown(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Fetch current price when asset is selected
    const handleAssetSelect = async (asset: AssetSearchResult) => {
        setSelectedAsset(asset);
        setSearchQuery(asset.symbol);
        setShowDropdown(false);

        // Fetch current price
        try {
            const response = await fetch(`/api/prices?symbol=${asset.symbol}`);
            if (response.ok) {
                const data = await response.json();
                form.setValue("pricePerUnit", data.price);
            }
        } catch (error) {
            console.error("Error fetching price:", error);
        }
    };

    const clearAsset = () => {
        setSelectedAsset(null);
        setSearchQuery("");
        form.setValue("pricePerUnit", 0);
    };

    async function onSubmit(data: TransactionFormData) {
        if (!selectedAsset) {
            toast.error("Please select an asset");
            return;
        }

        setIsLoading(true);
        try {
            // First, check if asset exists in our database, if not create it
            let { data: existingAsset } = await supabase
                .from("assets")
                .select("id")
                .eq("symbol", selectedAsset.symbol)
                .single();

            if (!existingAsset) {
                const { data: newAsset, error: assetError } = await supabase
                    .from("assets")
                    .insert({
                        symbol: selectedAsset.symbol,
                        name: selectedAsset.name,
                        asset_type: selectedAsset.type as "stock" | "crypto" | "etf",
                    })
                    .select("id")
                    .single();

                if (assetError) throw assetError;
                existingAsset = newAsset;
            }

            // Create the transaction
            const { error: transactionError } = await supabase
                .from("transactions")
                .insert({
                    portfolio_id: portfolioId,
                    asset_id: existingAsset.id,
                    type: data.type,
                    quantity: data.quantity,
                    price_per_unit: data.pricePerUnit,
                    fees: data.fees || 0,
                    transaction_date: data.transactionDate.toISOString(),
                    notes: data.notes || null,
                });

            if (transactionError) throw transactionError;

            toast.success(
                `${data.type === "buy" ? "Buy" : "Sell"} transaction recorded!`
            );
            router.push("/dashboard/transactions");
            router.refresh();
        } catch (error) {
            console.error("Transaction error:", error);
            toast.error("Failed to save transaction. Please try again.");
        } finally {
            setIsLoading(false);
        }
    }

    return (
        <Card className="border-slate-800 bg-slate-900/50 max-w-2xl">
            <CardHeader>
                <CardTitle className="text-slate-100">Transaction Details</CardTitle>
                <CardDescription className="text-slate-400">
                    Enter the details of your {transactionType} transaction
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        {/* Transaction Type */}
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-slate-300">
                                        Transaction Type
                                    </FormLabel>
                                    <div className="grid grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => field.onChange("buy")}
                                            className={`flex items-center justify-center gap-2 rounded-lg border p-4 transition-all ${field.value === "buy"
                                                ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
                                                : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600"
                                                }`}
                                        >
                                            <ArrowDownCircle className="h-5 w-5" />
                                            <span className="font-medium">Buy</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange("sell")}
                                            className={`flex items-center justify-center gap-2 rounded-lg border p-4 transition-all ${field.value === "sell"
                                                ? "border-red-500 bg-red-500/10 text-red-500"
                                                : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600"
                                                }`}
                                        >
                                            <ArrowUpCircle className="h-5 w-5" />
                                            <span className="font-medium">Sell</span>
                                        </button>
                                    </div>
                                    <FormMessage className="text-red-400" />
                                </FormItem>
                            )}
                        />

                        {/* Asset Search */}
                        <div ref={searchRef}>
                            <FormLabel className="text-slate-300">Asset</FormLabel>
                            <div className="relative mt-2">
                                {selectedAsset ? (
                                    <div className="flex items-center justify-between rounded-lg border border-emerald-500/50 bg-emerald-500/10 p-3">
                                        <div>
                                            <span className="font-bold text-emerald-500">
                                                {selectedAsset.symbol}
                                            </span>
                                            <span className="ml-2 text-slate-400">
                                                {selectedAsset.name}
                                            </span>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={clearAsset}
                                            className="rounded-full p-1 hover:bg-slate-700"
                                        >
                                            <X className="h-4 w-4 text-slate-400" />
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                                            <Input
                                                placeholder="Search for stocks (e.g., AAPL, TSLA)"
                                                value={searchQuery}
                                                onChange={(e) => {
                                                    setSearchQuery(e.target.value);
                                                    setShowDropdown(true);
                                                }}
                                                onFocus={() => setShowDropdown(true)}
                                                className="bg-slate-900/50 border-slate-700 text-slate-100 pl-9 placeholder:text-slate-500 focus:border-emerald-500"
                                            />
                                            {isSearching && (
                                                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-slate-500" />
                                            )}
                                        </div>

                                        {/* Search Results Dropdown */}
                                        {showDropdown && searchResults.length > 0 && (
                                            <div className="absolute z-50 mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 shadow-xl">
                                                {searchResults.map((result) => (
                                                    <button
                                                        key={result.symbol}
                                                        type="button"
                                                        onClick={() => handleAssetSelect(result)}
                                                        className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-700 first:rounded-t-lg last:rounded-b-lg"
                                                    >
                                                        <div>
                                                            <span className="font-bold text-slate-100">
                                                                {result.symbol}
                                                            </span>
                                                            <span className="ml-2 text-sm text-slate-400">
                                                                {result.name}
                                                            </span>
                                                        </div>
                                                        <span className="rounded bg-slate-600 px-2 py-0.5 text-xs text-slate-300">
                                                            {result.type}
                                                        </span>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Quantity and Price */}
                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="quantity"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-slate-300">Quantity</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="number"
                                                step="any"
                                                min="0"
                                                placeholder="0.00"
                                                className="bg-slate-900/50 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500"
                                                {...field}
                                                onChange={(e) =>
                                                    field.onChange(parseFloat(e.target.value) || 0)
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage className="text-red-400" />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="pricePerUnit"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-slate-300">
                                            Price per Share
                                        </FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
                                                    $
                                                </span>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    placeholder="0.00"
                                                    className="bg-slate-900/50 border-slate-700 text-slate-100 pl-7 placeholder:text-slate-500 focus:border-emerald-500"
                                                    {...field}
                                                    onChange={(e) =>
                                                        field.onChange(parseFloat(e.target.value) || 0)
                                                    }
                                                />
                                            </div>
                                        </FormControl>
                                        <FormMessage className="text-red-400" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        {/* Date and Fees */}
                        <div className="grid grid-cols-2 gap-4">
                            <FormField
                                control={form.control}
                                name="transactionDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-slate-300">Date</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="date"
                                                className="bg-slate-900/50 border-slate-700 text-slate-100 focus:border-emerald-500"
                                                value={
                                                    field.value
                                                        ? formatDateForInput(new Date(field.value))
                                                        : ""
                                                }
                                                onChange={(e) =>
                                                    field.onChange(new Date(e.target.value))
                                                }
                                            />
                                        </FormControl>
                                        <FormMessage className="text-red-400" />
                                    </FormItem>
                                )}
                            />

                            <FormField
                                control={form.control}
                                name="fees"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-slate-300">
                                            Fees (optional)
                                        </FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
                                                    $
                                                </span>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    placeholder="0.00"
                                                    className="bg-slate-900/50 border-slate-700 text-slate-100 pl-7 placeholder:text-slate-500 focus:border-emerald-500"
                                                    {...field}
                                                    onChange={(e) =>
                                                        field.onChange(parseFloat(e.target.value) || 0)
                                                    }
                                                />
                                            </div>
                                        </FormControl>
                                        <FormMessage className="text-red-400" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        {/* Notes */}
                        <FormField
                            control={form.control}
                            name="notes"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-slate-300">
                                        Notes (optional)
                                    </FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="Add any notes about this transaction"
                                            className="bg-slate-900/50 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-emerald-500"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage className="text-red-400" />
                                </FormItem>
                            )}
                        />

                        {/* Total Summary */}
                        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-4">
                            <div className="flex justify-between text-sm">
                                <span className="text-slate-400">Subtotal</span>
                                <span className="text-slate-100">
                                    {formatCurrency(totalAmount)}
                                </span>
                            </div>
                            <div className="flex justify-between text-sm mt-1">
                                <span className="text-slate-400">Fees</span>
                                <span className="text-slate-100">
                                    {formatCurrency(fees || 0)}
                                </span>
                            </div>
                            <div className="border-t border-slate-700 mt-2 pt-2">
                                <div className="flex justify-between">
                                    <span className="font-medium text-slate-300">Total</span>
                                    <span
                                        className={`font-bold text-lg ${transactionType === "buy" ? "text-emerald-500" : "text-red-500"}`}
                                    >
                                        {formatCurrency(totalWithFees)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            disabled={isLoading || !selectedAsset}
                            className={`w-full font-medium transition-all duration-200 shadow-lg ${transactionType === "buy"
                                ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/25"
                                : "bg-red-600 hover:bg-red-500 shadow-red-600/25"
                                }`}
                        >
                            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {transactionType === "buy" ? "Record Buy" : "Record Sell"}
                        </Button>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}
