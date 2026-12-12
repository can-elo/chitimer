import type { Metadata, Viewport } from "next";
import {
  Fira_Code,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  Inter,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Roboto_Mono,
  Space_Grotesk,
  Space_Mono,
} from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  variable: "--font-fira-code",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

const robotoMono = Roboto_Mono({
  subsets: ["latin"],
  variable: "--font-roboto-mono",
  display: "swap",
});

const spaceMono = Space_Mono({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-space-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ChiTimer — Fast Modular Speedcubing Timer",
  description:
    "Open-source, keyboard-first speedcubing timer with official WCA scrambles, 15s inspection, and real-time statistics.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0b" },
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var raw = localStorage.getItem("chitimer.settings.v1");
    if (raw) {
      var parsed = JSON.parse(raw);
      var valid = ["dark","light","graphite","midnight","forest","high-contrast","custom"];
      if (parsed && valid.indexOf(parsed.theme) !== -1) {
        document.documentElement.dataset.theme = parsed.theme;
        if (parsed.theme === "custom" && parsed.customColors) {
          var c = parsed.customColors;
          var root = document.documentElement.style;
          if (c.bgCanvas) root.setProperty("--bg-canvas", c.bgCanvas);
          if (c.bgSurface) root.setProperty("--bg-surface", c.bgSurface);
          if (c.bgElevated) root.setProperty("--bg-elevated", c.bgElevated);
          if (c.borderSubtle) root.setProperty("--border-subtle", c.borderSubtle);
          if (c.textPrimary) root.setProperty("--text-primary", c.textPrimary);
          if (c.textSecondary) root.setProperty("--text-secondary", c.textSecondary);
          if (c.timerIdle) root.setProperty("--timer-idle", c.timerIdle);
          if (c.timerHolding) root.setProperty("--timer-holding", c.timerHolding);
          if (c.timerReady) root.setProperty("--timer-ready", c.timerReady);
          if (c.timerWarn) root.setProperty("--timer-warn", c.timerWarn);
          if (c.timerDanger) root.setProperty("--timer-danger", c.timerDanger);
        }
        return;
      }
    }
  } catch (e) {}
  document.documentElement.dataset.theme = "dark";
})();
`;

const FONT_CLASS_VARS = [
  inter.variable,
  plusJakarta.variable,
  ibmPlexSans.variable,
  spaceGrotesk.variable,
  jetbrainsMono.variable,
  firaCode.variable,
  ibmPlexMono.variable,
  robotoMono.variable,
  spaceMono.variable,
].join(" ");

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
      className={FONT_CLASS_VARS}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="font-sans bg-canvas text-fg-primary antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
