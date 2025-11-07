import { ReactNode } from "react";
import { TopNavBar } from "./_lib/TopNavBar";
import { Footer } from "./_lib/Footer";
import { CookieConsent } from "./_lib/CookieConsent";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TopNavBar />
      <CookieConsent />
      <main className="min-h-screen">{children}</main>
      <Footer />
    </>
  );
}
