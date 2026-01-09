"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Loader2, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { transactionSchema, type TransactionFormData } from "@/lib/validations/transaction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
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
import { cn } from "@/lib/utils";

interface EditTransactionButtonProps {
    transaction: {
        id: string;
        type: "buy" | "sell";
        quantity: number;
        price_per_unit: number;
        fees: number;
        transaction_date: string;
        notes: string | null;
        asset: {
            symbol: string;
            name: string;
        } | null;
    };
}

export function EditTransactionButton({ transaction }: EditTransactionButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const router = useRouter();
    const supabase = createClient();

    const form = useForm<TransactionFormData>({
        resolver: zodResolver(transactionSchema),
        defaultValues: {
            type: transaction.type,
            quantity: transaction.quantity,
            pricePerUnit: transaction.price_per_unit,
            fees: transaction.fees || 0,
            transactionDate: new Date(transaction.transaction_date),
            notes: transaction.notes || "",
        },
    });

    const transactionType = form.watch("type");
    const quantity = form.watch("quantity");
    const pricePerUnit = form.watch("pricePerUnit");
    const fees = form.watch("fees");

    const totalAmount = quantity * pricePerUnit;
    const totalWithFees = totalAmount + (fees || 0);

    const onSubmit = async (data: TransactionFormData) => {
        setIsLoading(true);
        try {
            const { error } = await supabase
                .from("transactions")
                .update({
                    type: data.type,
                    quantity: data.quantity,
                    price_per_unit: data.pricePerUnit,
                    fees: data.fees || 0,
                    total_amount: data.quantity * data.pricePerUnit,
                    transaction_date: data.transactionDate.toISOString(),
                    notes: data.notes || null,
                })
                .eq("id", transaction.id);

            if (error) throw error;

            toast.success("Transaction updated successfully");
            setIsOpen(false);
            router.refresh();
        } catch (error) {
            console.error("Update error:", error);
            toast.error("Failed to update transaction");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-slate-400 hover:text-emerald-500 hover:bg-emerald-500/10"
                >
                    <Pencil className="h-4 w-4" />
                </Button>
            </DialogTrigger>
            <DialogContent className="bg-slate-900 border-slate-800 max-w-md">
                <DialogHeader>
                    <DialogTitle className="text-slate-100">
                        Edit Transaction
                    </DialogTitle>
                    <DialogDescription className="text-slate-400">
                        {transaction.asset?.symbol} - {transaction.asset?.name}
                    </DialogDescription>
                </DialogHeader>

                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        {/* Transaction Type */}
                        <FormField
                            control={form.control}
                            name="type"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel className="text-slate-300">Type</FormLabel>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => field.onChange("buy")}
                                            className={cn(
                                                "flex items-center justify-center gap-2 rounded-lg border p-3 transition-all",
                                                field.value === "buy"
                                                    ? "border-emerald-500 bg-emerald-500/10 text-emerald-500"
                                                    : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600"
                                            )}
                                        >
                                            <ArrowDownCircle className="h-4 w-4" />
                                            <span className="font-medium">Buy</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => field.onChange("sell")}
                                            className={cn(
                                                "flex items-center justify-center gap-2 rounded-lg border p-3 transition-all",
                                                field.value === "sell"
                                                    ? "border-red-500 bg-red-500/10 text-red-500"
                                                    : "border-slate-700 bg-slate-800/50 text-slate-400 hover:border-slate-600"
                                            )}
                                        >
                                            <ArrowUpCircle className="h-4 w-4" />
                                            <span className="font-medium">Sell</span>
                                        </button>
                                    </div>
                                    <FormMessage className="text-red-400" />
                                </FormItem>
                            )}
                        />

                        {/* Quantity and Price */}
                        <div className="grid grid-cols-2 gap-3">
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
                                                className="bg-slate-800 border-slate-700 text-slate-100"
                                                {...field}
                                                onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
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
                                        <FormLabel className="text-slate-300">Price</FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    className="bg-slate-800 border-slate-700 text-slate-100 pl-7"
                                                    {...field}
                                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                                                />
                                            </div>
                                        </FormControl>
                                        <FormMessage className="text-red-400" />
                                    </FormItem>
                                )}
                            />
                        </div>

                        {/* Date and Fees */}
                        <div className="grid grid-cols-2 gap-3">
                            <FormField
                                control={form.control}
                                name="transactionDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-slate-300">Date</FormLabel>
                                        <FormControl>
                                            <Input
                                                type="date"
                                                className="bg-slate-800 border-slate-700 text-slate-100"
                                                value={field.value ? formatDateForInput(new Date(field.value)) : ""}
                                                onChange={(e) => field.onChange(new Date(e.target.value))}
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
                                        <FormLabel className="text-slate-300">Fees</FormLabel>
                                        <FormControl>
                                            <div className="relative">
                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">$</span>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min="0"
                                                    className="bg-slate-800 border-slate-700 text-slate-100 pl-7"
                                                    {...field}
                                                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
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
                                    <FormLabel className="text-slate-300">Notes</FormLabel>
                                    <FormControl>
                                        <Input
                                            placeholder="Optional notes"
                                            className="bg-slate-800 border-slate-700 text-slate-100"
                                            {...field}
                                        />
                                    </FormControl>
                                    <FormMessage className="text-red-400" />
                                </FormItem>
                            )}
                        />

                        {/* Total */}
                        <div className="rounded-lg border border-slate-700 bg-slate-800/50 p-3">
                            <div className="flex justify-between">
                                <span className="text-slate-400">Total</span>
                                <span className={cn(
                                    "font-bold",
                                    transactionType === "buy" ? "text-emerald-500" : "text-red-500"
                                )}>
                                    {formatCurrency(totalWithFees)}
                                </span>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2 justify-end">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsOpen(false)}
                                className="border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="bg-emerald-600 hover:bg-emerald-500"
                            >
                                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Changes
                            </Button>
                        </div>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}
