import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-slate-100">Settings</h1>
                <p className="text-slate-400 mt-1">Manage your account settings</p>
            </div>

            <Card className="border-slate-800 bg-slate-900/50 max-w-2xl">
                <CardHeader>
                    <CardTitle className="text-slate-100">Profile Settings</CardTitle>
                    <CardDescription className="text-slate-400">
                        Update your profile information
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="h-[200px] flex items-center justify-center border border-dashed border-slate-700 rounded-lg">
                        <p className="text-slate-500">Profile settings coming soon</p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
