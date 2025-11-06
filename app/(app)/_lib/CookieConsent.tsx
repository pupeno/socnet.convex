"use client";

import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { Button } from "@/lib/ui/button";

const CONSENT_COOKIE_NAME = "cookie-consent";

export function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    // Check if user has already made a choice
    const consent = Cookies.get(CONSENT_COOKIE_NAME);
    if (consent === undefined) {
      setShowBanner(true);
    }
  }, []);

  const handleAccept = () => {
    Cookies.set(CONSENT_COOKIE_NAME, "true", { expires: 365 });
    setShowBanner(false);
    // Dispatch event to notify GoogleAnalytics component
    window.dispatchEvent(new Event("cookieConsentChange"));
  };

  const handleDecline = () => {
    Cookies.set(CONSENT_COOKIE_NAME, "false", { expires: 365 });
    setShowBanner(false);
    // Dispatch event to notify GoogleAnalytics component
    window.dispatchEvent(new Event("cookieConsentChange"));
  };

  if (!showBanner) {
    return null;
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 backdrop-blur bg-background/60 border-t">
      <div className="container mx-auto max-w-7xl px-4 py-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-sm text-foreground">
            We use cookies to analyze site traffic and improve your experience. By clicking &quot;Accept&quot;, you
            consent to our use of cookies for analytics purposes.
          </p>
          <div className="flex gap-2 shrink-0">
            <Button variant="secondary" onClick={handleDecline}>
              Decline
            </Button>
            <Button onClick={handleAccept}>Accept</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
