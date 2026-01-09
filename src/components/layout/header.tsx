"use client";

import { useRouter } from "next/navigation";
import { LogOut, User } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { toast } from "sonner";

interface HeaderProps {
    user: {
        email?: string;
        displayName?: string;
    } | null;
}

export function Header({ user }: HeaderProps) {
    const router = useRouter();
    const supabase = createClient();

    async function handleSignOut() {
        const { error } = await supabase.auth.signOut();
        if (error) {
            toast.error("Failed to sign out");
            return;
        }
        router.push("/login");
        router.refresh();
    }

    const displayName = user?.displayName || user?.email?.split("@")[0] || "User";
    const initials = displayName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    return (
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800 bg-slate-900/95 px-6 backdrop-blur supports-[backdrop-filter]:bg-slate-900/80">
            <div className="flex items-center gap-4">
                <h1 className="text-lg font-semibold text-slate-100">
                    Investment Portfolio
                </h1>
            </div>

            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        className="relative h-10 w-10 rounded-full ring-2 ring-slate-800 transition-all hover:ring-emerald-500/50"
                    >
                        <Avatar className="h-10 w-10">
                            <AvatarFallback className="bg-slate-800 text-emerald-500 font-medium">
                                {initials}
                            </AvatarFallback>
                        </Avatar>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    className="w-56 border-slate-800 bg-slate-900"
                    align="end"
                    forceMount
                >
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                            <p className="text-sm font-medium text-slate-100">
                                {displayName}
                            </p>
                            <p className="text-xs text-slate-400">{user?.email}</p>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-slate-800" />
                    <DropdownMenuItem
                        className="cursor-pointer text-slate-300 hover:bg-slate-800 hover:text-slate-100 focus:bg-slate-800"
                        asChild
                    >
                        <a href="/dashboard/settings">
                            <User className="mr-2 h-4 w-4" />
                            Profile
                        </a>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator className="bg-slate-800" />
                    <DropdownMenuItem
                        className="cursor-pointer text-red-400 hover:bg-red-500/10 hover:text-red-400 focus:bg-red-500/10"
                        onClick={handleSignOut}
                    >
                        <LogOut className="mr-2 h-4 w-4" />
                        Sign out
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </header>
    );
}
