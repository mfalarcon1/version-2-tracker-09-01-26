"use client";

import { useState, useEffect } from "react";

interface ContentWrapperProps {
    children: React.ReactNode;
}

export function ContentWrapper({ children }: ContentWrapperProps) {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 1024);
        };

        checkMobile();
        window.addEventListener("resize", checkMobile);
        return () => window.removeEventListener("resize", checkMobile);
    }, []);

    return (
        <div
            className="min-h-screen transition-[margin] duration-300"
            style={{ marginLeft: isMobile ? 0 : 64 }}
        >
            {children}
        </div>
    );
}
