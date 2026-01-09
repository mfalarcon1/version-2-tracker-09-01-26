"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    LayoutDashboard,
    Wallet,
    ArrowRightLeft,
    TrendingUp,
    Settings,
    Menu,
    X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
    {
        title: "Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
    },
    {
        title: "Portfolio",
        href: "/dashboard/portfolio",
        icon: Wallet,
    },
    {
        title: "Transactions",
        href: "/dashboard/transactions",
        icon: ArrowRightLeft,
    },
    {
        title: "Settings",
        href: "/dashboard/settings",
        icon: Settings,
    },
];

export function Sidebar() {
    const pathname = usePathname();
    const [isOpen, setIsOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    // Check if mobile on mount and resize
    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 1024);
        };

        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    // Close sidebar when navigating on mobile
    useEffect(() => {
        if (isMobile) {
            setIsOpen(false);
        }
    }, [pathname, isMobile]);

    // Mobile sidebar
    if (isMobile) {
        return (
            <>
                {/* Mobile menu button */}
                <button
                    onClick={() => setIsOpen(!isOpen)}
                    className="fixed top-4 left-4 z-50 p-2 rounded-lg bg-slate-800 border border-slate-700"
                    aria-label="Toggle menu"
                >
                    {isOpen ? (
                        <X className="h-5 w-5 text-slate-300" />
                    ) : (
                        <Menu className="h-5 w-5 text-slate-300" />
                    )}
                </button>

                {/* Backdrop */}
                {isOpen && (
                    <div
                        className="fixed inset-0 z-40 bg-black/50"
                        onClick={() => setIsOpen(false)}
                    />
                )}

                {/* Mobile Sidebar */}
                <aside
                    className={cn(
                        "fixed left-0 top-0 z-40 h-screen w-64 border-r border-slate-800 bg-slate-900 transition-transform duration-300",
                        isOpen ? "translate-x-0" : "-translate-x-full"
                    )}
                >
                    <div className="flex h-full flex-col">
                        <div className="flex h-16 items-center gap-2 border-b border-slate-800 px-6">
                            <div className="flex items-center justify-center rounded-lg bg-emerald-500/10 p-2">
                                <TrendingUp className="h-5 w-5 text-emerald-500" />
                            </div>
                            <span className="text-lg font-bold text-slate-100">
                                InvestTrack
                            </span>
                        </div>

                        <nav className="flex-1 space-y-1 p-4">
                            {navItems.map((item) => {
                                const isActive =
                                    pathname === item.href ||
                                    (item.href !== "/dashboard" && pathname.startsWith(item.href));
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        className={cn(
                                            "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                                            isActive
                                                ? "bg-emerald-500/10 text-emerald-500"
                                                : "text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                                        )}
                                    >
                                        <item.icon className="h-5 w-5" />
                                        {item.title}
                                    </Link>
                                );
                            })}
                        </nav>
                    </div>
                </aside>
            </>
        );
    }

    // Desktop sidebar - collapsible on hover
    return (
        <aside
            onMouseEnter={() => setIsExpanded(true)}
            onMouseLeave={() => setIsExpanded(false)}
            className={cn(
                "fixed left-0 top-0 z-40 h-screen border-r border-slate-800 bg-slate-900 transition-all duration-300 ease-in-out overflow-hidden",
                isExpanded ? "w-64" : "w-16"
            )}
        >
            <div className="flex h-full flex-col">
                {/* Logo */}
                <div className="flex h-16 items-center border-b border-slate-800 px-3 overflow-hidden">
                    <div className="flex items-center gap-3 min-w-max">
                        <div className="flex items-center justify-center rounded-lg bg-emerald-500/10 p-2 shrink-0">
                            <TrendingUp className="h-5 w-5 text-emerald-500" />
                        </div>
                        {isExpanded && (
                            <span className="text-lg font-bold text-slate-100 whitespace-nowrap">
                                InvestTrack
                            </span>
                        )}
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 space-y-1 p-2 overflow-hidden">
                    {navItems.map((item) => {
                        const isActive =
                            pathname === item.href ||
                            (item.href !== "/dashboard" && pathname.startsWith(item.href));
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                title={item.title}
                                className={cn(
                                    "flex items-center rounded-lg py-2.5 text-sm font-medium transition-all duration-200 overflow-hidden",
                                    isActive
                                        ? "bg-emerald-500/10 text-emerald-500"
                                        : "text-slate-400 hover:bg-slate-800 hover:text-slate-100",
                                    isExpanded ? "gap-3 px-3" : "justify-center px-0"
                                )}
                            >
                                <item.icon className="h-5 w-5 shrink-0" />
                                {isExpanded && (
                                    <span className="whitespace-nowrap">{item.title}</span>
                                )}
                            </Link>
                        );
                    })}
                </nav>

                {/* Footer - only show when expanded */}
                {isExpanded && (
                    <div className="border-t border-slate-800 p-3">
                        <div className="rounded-lg bg-slate-800/50 p-3">
                            <p className="text-xs text-slate-400 whitespace-nowrap">
                                Track your investments
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </aside>
    );
}
