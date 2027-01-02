import "@/styles/global.css";
import type { Metadata } from "next";
import { Barlow_Condensed, Manrope } from "next/font/google";
import { SWRConfig } from "swr";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { ThemeProvider } from "@/components/preferences/ThemeProvider";
import { getPublicUser, getTeamForUser } from "@/lib/db/queries";
import { DEFAULT_FONT_SCALE, isFontScale } from "@/src/font-scale/config";
import { FontScaleProvider } from "@/src/font-scale/FontScaleProvider";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return {
    title: "Proller",
    description: t("description"),
    icons: {
      icon: [{ url: "/images/proller-icon.svg", type: "image/svg+xml" }],
    },
  };
}

// next/font puts its size-adjusted fallback first; these are for systems without Arial.
const manrope = Manrope({ subsets: ["latin"], fallback: ["Arial", "Helvetica", "sans-serif"] });
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-barlow-condensed",
  fallback: ["Arial Narrow", "Arial", "sans-serif"],
});

type RootLayoutProps = {
  children: React.ReactNode;
};

export default async function RootLayout({
  children,
}: RootLayoutProps) {
  const locale = await getLocale();
  const savedScale = (await cookies()).get("font-scale")?.value;
  const fontScale = savedScale && isFontScale(savedScale) ? savedScale : DEFAULT_FONT_SCALE;
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} data-font-scale={fontScale} suppressHydrationWarning className={`${manrope.className} ${barlowCondensed.variable}`}>
      <body className="min-h-[100dvh]">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <SWRConfig
            value={{
              fallback: {
                // We do NOT await here
                // Only components that read this data will suspend
                "/api/user": getPublicUser(),
                "/api/team": getTeamForUser(),
              },
            }}
          >
            <NextIntlClientProvider>
              <FontScaleProvider scale={fontScale}>{children}</FontScaleProvider>
            </NextIntlClientProvider>
          </SWRConfig>
        </ThemeProvider>
      </body>
    </html>
  );
}
