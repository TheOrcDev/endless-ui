import type { Metadata } from "next";

import { FeedToasts } from "@/components/feed/toasts";
import { fontVariables } from "@/lib/fonts";

import "./globals.css";
import "./specimen.css";
import "./feed.css";

export const metadata: Metadata = {
  title: "Endless UI",
  description: "A live, shared wall where AI builds UI components forever, in every style.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} dark h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        <FeedToasts />
      </body>
    </html>
  );
}
