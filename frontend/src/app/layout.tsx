import type { Metadata } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
// @ts-ignore
import "./globals.css";

const outfit = Outfit({
    subsets: ["latin"],
    variable: "--font-outfit",
    weight: ["500", "600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
    subsets: ["latin"],
    variable: "--font-jakarta",
    weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
    title: "ResearchMind · Multi-Agent AI Research",
    description: "Crisp, live multi-agent research with voice briefing, visuals, and PPTX export.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={`${outfit.variable} ${jakarta.variable}`}>
            <body className="font-[family-name:var(--font-jakarta)] antialiased selection:bg-white selection:text-black">
                {children}
            </body>
        </html>
    );
}