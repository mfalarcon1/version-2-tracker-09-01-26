import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { ContentWrapper } from "@/components/layout/content-wrapper";
import { Toaster } from "@/components/ui/sonner";

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    const userData = {
        email: user.email,
        displayName: user.user_metadata?.display_name,
    };

    return (
        <div className="min-h-screen bg-slate-950">
            <Sidebar />
            <ContentWrapper>
                <Header user={userData} />
                <main className="p-4 sm:p-6">{children}</main>
            </ContentWrapper>
            <Toaster richColors position="top-right" />
        </div>
    );
}
