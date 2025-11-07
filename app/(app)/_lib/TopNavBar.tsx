"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/lib/ui/sheet";
import { Button } from "@/lib/ui/button";
import { Menu, MoonIcon, SunIcon, SunMoonIcon, LogIn, UserPlus } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@workos-inc/authkit-nextjs/components";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/lib/ui/dropdown-menu";
import { SITE_NAME } from "@/lib/constants";

interface RouteProps {
  href: string;
  label: string;
}

const routes: RouteProps[] = [{ href: "/channels", label: "Channels" }];

export const TopNavBar = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { user } = useAuth();
  const isAuthenticated = !!user;

  return (
    <header className="sticky top-0 z-40 w-full border-b backdrop-blur bg-background/60">
      <div className="container mx-auto max-w-7xl h-14 px-4 flex items-center justify-between">
        <Link href="/" className="font-semibold text-xl flex">
          {SITE_NAME}
        </Link>

        <div className="flex items-center gap-2">
          {/* Desktop navigation */}
          <nav className="hidden md:flex gap-2 items-center">
            {routes.map(({ href, label }: RouteProps) => (
              <Button key={label} variant="ghost" className="text-md" asChild>
                <Link href={href}>{label}</Link>
              </Button>
            ))}
            <ThemeSwitcher />
            {!isAuthenticated && (
              <>
                <Button variant="default" className="text-md gap-2" asChild>
                  <a href="/sign-in">
                    <LogIn className="size-4" />
                    Sign in
                  </a>
                </Button>
                <Button variant="default" className="text-md gap-2" asChild>
                  <a href="/sign-up">
                    <UserPlus className="size-4" />
                    Sign up
                  </a>
                </Button>
              </>
            )}
          </nav>

          {/* Mobile navigation */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger className="md:hidden px-2" aria-label="Menu">
              <Menu className="h-5 w-5" onClick={() => setIsOpen(true)} />
              <span className="sr-only">Menu</span>
            </SheetTrigger>

            <SheetContent side={"left"}>
              <SheetHeader>
                <SheetTitle className="font-bold text-xl">{SITE_NAME}</SheetTitle>
              </SheetHeader>
              <nav className="flex flex-col place-items-start gap-2 mt-4 ml-4">
                {!isAuthenticated && (
                  <>
                    <Button variant="ghost" className="gap-2" asChild onClick={() => setIsOpen(false)}>
                      <a href="/sign-in">
                        <LogIn className="size-4" />
                        Sign in
                      </a>
                    </Button>
                    <Button variant="ghost" className="gap-2" asChild onClick={() => setIsOpen(false)}>
                      <a href="/sign-up">
                        <UserPlus className="size-4" />
                        Sign up
                      </a>
                    </Button>
                  </>
                )}
                {routes.map(({ href, label }: RouteProps) => (
                  <Button key={label} variant="ghost" asChild className="" onClick={() => setIsOpen(false)}>
                    <Link href={href}>{label}</Link>
                  </Button>
                ))}
                <ThemeSwitcher mobile />
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

export function ThemeSwitcher({ mobile = false }: { mobile?: boolean }) {
  const { setTheme, theme } = useTheme();
  let label = "Auto"; // aka: System
  if (theme === "light") {
    label = "Light";
  } else if (theme === "dark") {
    label = "Dark";
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {mobile ? (
          <Button variant="ghost" className="gap-2">
            <SunMoonIcon className="size-4" />
            <span>Theme: {label}</span>
          </Button>
        ) : (
          <Button variant="ghost" size="icon">
            <SunMoonIcon className="size-6" />
            <span className="sr-only">Toggle theme</span>
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={mobile ? "center" : "end"}>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={(v) => setTheme(v)}>
          <DropdownMenuRadioItem value="light">
            <SunIcon className="size-4" /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <MoonIcon className="size-4" /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <SunMoonIcon className="size-4" /> Auto
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
