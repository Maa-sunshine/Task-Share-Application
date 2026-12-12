import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"Task Share | 業務ナレッジログ",description:"工程の違いと日々の作業を10秒で記録するMVP"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ja"><body>{children}</body></html>;}
