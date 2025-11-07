"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/lib/ui/sheet";
import { Button, buttonVariants } from "@/lib/ui/button";
import { Menu, MoonIcon, SunIcon, SunMoonIcon } from "lucide-react";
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
              <Link href={href} key={label} className={`text-[17px] ${buttonVariants({ variant: "ghost" })}`}>
                {label}
              </Link>
            ))}
            <ThemeSwitcher />
            {!isAuthenticated && (
              <Link href="/sign-in" className={`text-[17px] ${buttonVariants({ variant: "default" })}`}>
                Sign in
              </Link>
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
              <nav className="flex flex-col gap-2 mt-4">
                {!isAuthenticated && (
                  <Link
                    href="/sign-in"
                    onClick={() => setIsOpen(false)}
                    className={`self-start ml-4 ${buttonVariants({ variant: "default" })}`}>
                    Sign in
                  </Link>
                )}
                {routes.map(({ href, label }: RouteProps) => (
                  <Link
                    key={label}
                    href={href}
                    onClick={() => setIsOpen(false)}
                    className={`w-full justify-start ${buttonVariants({ variant: "ghost" })}`}>
                    {label}
                  </Link>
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
          <Button variant="ghost" className="w-full justify-start gap-2">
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
