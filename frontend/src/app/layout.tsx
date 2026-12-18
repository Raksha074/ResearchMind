import type { Metadata } from "next";
// @ts-ignore
import "./globals.css";


export const metadata: Metadata = {
    title: "ResearchMind · Multi-Agent AI Research",
    description: "Crisp, live multi-agent research with voice briefing, visuals, and PPTX export.",
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <head>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link
                    rel="preconnect"
                    href="https://fonts.gstatic.com"
                    crossOrigin="anonymous"
                />
                <link
                    href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
                    rel="stylesheet"
                />
            </head>
            <body style={{ fontFamily: "'Inter', sans-serif" }}>
                {children}
            </body>
        </html>
    );
}