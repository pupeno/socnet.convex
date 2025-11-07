"use client";

import * as React from "react";
import { useState } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/lib/ui/sheet";
import { Button } from "@/lib/ui/button";
import { Menu, MoonIcon, SunIcon, SunMoonIcon, LogIn, UserPlus, LogOut } from "lucide-react";
import { useTheme } from "next-themes";
import { useAuth } from "@workos-inc/authkit-nextjs/components";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/lib/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/lib/ui/avatar";
import { SITE_NAME } from "@/lib/constants";

interface RouteProps {
  href: string;
  label: string;
}

const routes: RouteProps[] = [{ href: "/channels", label: "Channels" }];

export const TopNavBar = () => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const { user, signOut } = useAuth();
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
            {isAuthenticated && (
              <UserMenu user={user} onSignOut={signOut} />
            )}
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
                {isAuthenticated && (
                  <div className="w-full pt-4 mt-4 border-t">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar className="size-8">
                        <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                          {(() => {
                            if (user.firstName && user.lastName) {
                              return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
                            }
                            if (user.firstName) {
                              return user.firstName[0].toUpperCase();
                            }
                            if (user.email) {
                              return user.email[0].toUpperCase();
                            }
                            return "?";
                          })()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        {user.firstName && (
                          <span className="text-sm font-medium">
                            {user.firstName}{user.lastName ? ` ${user.lastName}` : ""}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">{user.email}</span>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10 dark:hover:bg-destructive/10"
                      onClick={() => {
                        signOut();
                        setIsOpen(false);
                      }}
                    >
                      <LogOut className="size-4" />
                      Sign out
                    </Button>
                  </div>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};

function UserMenu({ user, onSignOut }: { user: NonNullable<ReturnType<typeof useAuth>["user"]>; onSignOut: () => void }) {
  const getInitials = () => {
    if (user.firstName && user.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user.firstName) {
      return user.firstName[0].toUpperCase();
    }
    if (user.email) {
      return user.email[0].toUpperCase();
    }
    return "?";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="rounded-full focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs">
              {getInitials()}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <div className="flex flex-col space-y-1">
            {(user.firstName || user.lastName) && (
              <p className="text-sm font-medium leading-none">{user.firstName} {user.lastName}</p>
            )}
            {user.email && (
              <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onSignOut} className="cursor-pointer">
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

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
