"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { House, LogOut, Map as MapIcon, MessageCircle, Plus, Route, User } from "lucide-react";
import { signOut, useStore } from "@/lib/store";
import { BrandMark, Logo } from "../Brand";
import { ThemeButton, ThemeToggle } from "../ThemeToggle";
import { Avatar, Button, buttonClass, ErrorMessage, Spinner, Toaster } from "../ui";
import { AssistantPanel } from "../assistant/AssistantPanel";
import { ComposerDialog } from "../home/Composer";
import { SignIn, Welcome } from "./Welcome";
import { openComposer } from "./composer-state";
import { MessageAlerts } from "./MessageAlerts";

const NAV = [
  { href: "/", label: "Home", icon: House, match: (p: string) => p === "/" || p.startsWith("/find") || p.startsWith("/riders") },
  { href: "/chat", label: "Chat", icon: MessageCircle, match: (p: string) => p.startsWith("/chat") },
  { href: "/map", label: "Map", icon: MapIcon, match: (p: string) => p.startsWith("/map") },
  { href: "/profile", label: "Profile", icon: User, match: (p: string) => p.startsWith("/profile") },
];

export function Shell({ children }: { children: ReactNode }) {
  const { state, saveError } = useStore();
  const pathname = usePathname();

  if (state.auth.mode === "cloud" && state.auth.status === "loading") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3" aria-label="Loading Ride Buddy">
        <BrandMark size={48} className="animate-pulse" />
        <Spinner label="Loading your riding world…" />
      </div>
    );
  }
  if (state.auth.mode === "cloud" && state.auth.status === "signed-out") return <SignIn />;
  if (!state.me) return <Welcome />;
  const me = state.me;
  const cloud = state.auth.mode === "cloud";
  const onMap = pathname.startsWith("/map");

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface px-4 py-5 lg:flex">
        <Link href="/" className="px-2" aria-label="Ride Buddy home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`press flex min-h-11 items-center gap-3 rounded-xl px-3 text-md font-semibold ${active ? "bg-inverse text-on-inverse shadow-sm" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
              >
                <Icon aria-hidden className={`h-5 w-5 ${active ? "text-inverse-accent" : ""}`} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={() => openComposer()} size="lg">
            <Plus className="h-5 w-5" /> New post
          </Button>
          <Link href="/map" className={buttonClass("secondary", "md")}>
            <Route className="h-4 w-4" /> Start a ride
          </Link>
        </div>
        <div className="mt-auto space-y-3">
          <ThemeToggle />
          {cloud ? (
            <p className="rounded-xl border border-line px-3 py-2.5 text-xs leading-relaxed text-muted">
              Riders marked <strong className="text-ink-2">Demo</strong> are fictional examples. Riders aren&apos;t verified,
              so meet in public.
            </p>
          ) : (
            <p className="rounded-xl border border-line px-3 py-2.5 text-xs leading-relaxed text-muted">
              <strong className="text-ink-2">Prototype.</strong> Your profile, posts, chats and rides are saved on this device
              only. Other riders are fictional demo profiles.
            </p>
          )}
          <Link href="/profile" className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-2">
            <Avatar name={me.displayName} src={me.avatar} seed="me" size={36} />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{me.displayName}</span>
              <span className="block truncate text-xs text-muted">@{me.username}</span>
            </span>
          </Link>
          <p className="flex gap-1 px-1 text-xs text-muted">
            <Link href="/privacy" className="inline-flex min-h-8 items-center rounded-md px-2 hover:text-ink hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="inline-flex min-h-8 items-center rounded-md px-2 hover:text-ink hover:underline">
              Terms
            </Link>
          </p>
          {cloud && (
            <button
              type="button"
              onClick={() => void signOut()}
              className="press flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink-2 hover:bg-surface-2 hover:text-ink"
            >
              <LogOut aria-hidden className="h-4 w-4" /> Sign out
            </button>
          )}
        </div>
      </aside>

      {/* Mobile top bar (not on the full-screen map) */}
      {!onMap && (
        <header className="sticky top-0 z-30 flex h-(--topbar-h) items-center justify-between border-b border-line bg-bg/90 px-4 backdrop-blur-md lg:hidden">
          <Link href="/" aria-label="Ride Buddy home">
            <Logo size={30} />
          </Link>
          <div className="flex items-center gap-1">
            <ThemeButton />
            <Link href="/profile" aria-label="Your profile" className="press rounded-full p-1 hover:bg-surface-2">
              <Avatar name={me.displayName} src={me.avatar} seed="me" size={34} />
            </Link>
          </div>
        </header>
      )}

      <main className={`min-w-0 flex-1 ${onMap ? "" : "pb-24 lg:pb-10"}`}>
        {saveError && (
          <div className="mx-auto max-w-5xl px-4 pt-4">
            <ErrorMessage>{saveError}</ErrorMessage>
          </div>
        )}
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        {NAV.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`group flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${active ? "text-ink" : "text-muted hover:text-ink"}`}
            >
              <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-[background-color,transform] duration-150 group-active:scale-95 ${active ? "bg-accent text-on-accent" : "group-hover:bg-surface-2"}`}>
                <Icon aria-hidden className="h-5 w-5" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <ComposerDialog />
      <Toaster />
      <MessageAlerts />
      <AssistantPanel />
    </div>
  );
}
