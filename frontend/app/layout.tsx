import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "HabitAI — AI-Powered Habit Tracker",
  description:
    "Track your daily habits with natural language, get AI-powered insights, and build streaks. HabitAI analyzes your activities and provides personalized coaching.",
  keywords: ["habit tracker", "AI", "productivity", "daily habits", "streak"],
};

import GoogleProvider from "./GoogleProvider";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body style={{ margin: 0, padding: 0, minHeight: "100vh" }}>
        <GoogleProvider>
          {children}
        </GoogleProvider>
        <SpeedInsights />
      </body>
    </html>
  );
}
