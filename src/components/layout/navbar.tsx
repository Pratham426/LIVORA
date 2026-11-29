"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/components/ui/logout-button";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

export function Navbar() {
  const [user, setUser] = useState<User | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const supabase = useMemo(() => createClient(), []);

  const fetchUnreadCount = useCallback(
    async (userId: string) => {
      const { count, error } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("read", false);

      if (!error && typeof count === "number") {
        setUnreadCount(count);
      }
    },
    [supabase]
  );

  useEffect(() => {
    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user);
      if (data.user) {
        void fetchUnreadCount(data.user.id);
      } else {
        setUnreadCount(0);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        void fetchUnreadCount(nextUser.id);
      } else {
        setUnreadCount(0);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchUnreadCount, supabase]);

  useEffect(() => {
    if (!user) return;
    let active = true;

    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("read", false)
      .then(({ count, error }) => {
        if (active && !error && typeof count === "number") {
          setUnreadCount(count);
        }
      });

    const channel = supabase
      .channel(`navbar-notifications:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void fetchUnreadCount(user.id);
        }
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [fetchUnreadCount, pathname, supabase, user]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = user
    ? [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/listings", label: "Listings" },
        { href: "/saved", label: "Saved" },
        { href: "/discover", label: "Discover" },
        { href: "/matches", label: "Matches" },
      ]
    : [
        { href: "/listings", label: "Browse Listings" },
        { href: "/about", label: "About" },
        { href: "/safety", label: "Safety" },
        { href: "/#compatibility", label: "Compatibility" },
      ];

  const closeMobile = () => setMobileOpen(false);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        scrolled
          ? "bg-[#faf9f7]/90 backdrop-blur-md border-b border-[var(--color-border)] shadow-xs"
          : "bg-transparent border-b border-transparent"
      )}
    >
      <nav className="max-w-7xl mx-auto px-6 h-18 flex items-center justify-between">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={closeMobile}
          className="flex items-center gap-2 group transition-transform hover:opacity-95"
        >
          <Logo size="sm" priority />
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden md:flex items-center gap-7">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "text-sm font-medium transition-colors relative py-1",
                  isActive
                    ? "text-[var(--color-accent)] font-semibold"
                    : "text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                {link.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-[var(--color-accent)]" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Auth CTA Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {user ? (
            <>
              <Link
                href="/notifications"
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : "Notifications"
                }
                className={cn(
                  "relative p-2 rounded-[10px] transition-colors",
                  pathname === "/notifications"
                    ? "bg-[var(--color-plum-100)] text-[var(--color-accent)]"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] hover:text-[var(--color-text-primary)]"
                )}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-accent)] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>
              <Link href="/messages">
                <Button variant="ghost" size="sm">Messages</Button>
              </Link>
              <Link href="/profile">
                <Button variant="outline" size="sm">Profile</Button>
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/auth/login">
                <Button variant="ghost" size="sm" className="font-medium text-[var(--color-text-secondary)]">
                  Log in
                </Button>
              </Link>
              <Link href="/auth/signup">
                <Button size="sm" className="font-medium">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile actions + toggle */}
        <div className="md:hidden flex items-center gap-1.5">
          {user && (
            <Link
              href="/notifications"
              onClick={closeMobile}
              aria-label="Notifications"
              className="relative p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] transition-colors"
            >
              <Bell size={20} />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-accent)] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            className="p-2 rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)] transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-[var(--color-border)] bg-[#faf9f7] px-6 py-5 flex flex-col gap-4 shadow-lg animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col gap-2">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={closeMobile}
                className={cn(
                  "text-sm font-medium py-2 px-3 rounded-lg transition-colors",
                  pathname === link.href
                    ? "bg-[var(--color-plum-100)] text-[var(--color-plum-700)] font-semibold"
                    : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-secondary)]"
                )}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--color-border)] flex flex-col gap-2.5">
            {user ? (
              <>
                <Link href="/notifications" onClick={closeMobile}>
                  <Button variant="outline" className="w-full justify-between" size="default">
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--color-accent)] text-white text-xs font-semibold">
                        {unreadCount}
                      </span>
                    )}
                  </Button>
                </Link>
                <Link href="/messages" onClick={closeMobile}>
                  <Button variant="outline" className="w-full" size="default">Messages</Button>
                </Link>
                <Link href="/profile" onClick={closeMobile}>
                  <Button className="w-full" size="default">Profile</Button>
                </Link>
                <LogoutButton variant="outline" size="default" className="w-full" />
              </>
            ) : (
              <>
                <Link href="/auth/login" onClick={closeMobile}>
                  <Button variant="outline" className="w-full" size="default">Log in</Button>
                </Link>
                <Link href="/auth/signup" onClick={closeMobile}>
                  <Button className="w-full" size="default">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
