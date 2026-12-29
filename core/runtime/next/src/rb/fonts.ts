// Fonts the looks use besides the upstream's Geist. next/font downloads them at build
// time and serves them from the platform itself: browsers never contact Google.
import { Inter, Roboto_Flex } from "next/font/google";

const roboto = Roboto_Flex({ subsets: ["latin"], variable: "--font-rb-material", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-rb-swiss", display: "swap" });

/** Class names that define the font variables; set on <html>. */
export const rbFontVars = `${roboto.variable} ${inter.variable}`;
