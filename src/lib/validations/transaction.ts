import { z } from "zod";

export const transactionSchema = z.object({
    type: z.enum(["buy", "sell"], { message: "Please select a transaction type" }),
    quantity: z
        .number()
        .positive({ message: "Quantity must be greater than 0" }),
    pricePerUnit: z
        .number()
        .positive({ message: "Price must be greater than 0" }),
    fees: z.number().min(0, { message: "Fees cannot be negative" }),
    transactionDate: z.date({
        message: "Please select a date",
    }),
    notes: z.string().optional(),
});

export type TransactionFormData = z.infer<typeof transactionSchema>;
