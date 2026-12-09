"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, Bike, CalendarDays, CircleHelp, Route, Sparkles, Users } from "lucide-react";
import { bikeInfo } from "@/lib/bikes";
import { areNearby, CHARACTERS } from "@/lib/constants";
import { DEMO_POSTS, GROUPS } from "@/lib/demo";
import { personFor } from "@/lib/people";
import { RIDERS, riderBike } from "@/lib/riders";
import { loadDirectory, useStore } from "@/lib/store";
import { openComposer } from "../shell/composer-state";
import { Avatar, Button, buttonClass, Card, DemoBadge, EmptyState, PageHeader, SectionTitle } from "../ui";
import { PostCard } from "./PostCard";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function HomePage() {
  const { state } = useStore();
  const me = state.me!;

  const feed = [...state.posts, ...DEMO_POSTS]
    .filter((p) => !state.hiddenPosts.includes(p.id) && !state.blocked.includes(p.authorId))
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <div className="mx-auto flex max-w-6xl gap-8 px-4 py-6 sm:px-6 lg:py-8">
      <div className="min-w-0 flex-1 space-y-5 lg:max-w-2xl">
        <PageHeader
          title={
            <>
              {greeting()}, {me.displayName}
            </>
          }
          lede="See what riders are up to, share your own rides, and find people to ride with."
        />

        {/* Find riding buddies: the heart of Ride Buddy */}
        <section className="relative flex flex-col gap-3 overflow-hidden rounded-2xl bg-asphalt px-4 py-3.5 text-on-asphalt shadow-sm sm:flex-row sm:items-center sm:pl-3">
          <span aria-hidden className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-asphalt-2 sm:flex">
            <Sparkles className="h-5 w-5 text-accent" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="flex items-center gap-2 font-semibold">
              <Sparkles aria-hidden className="h-4 w-4 text-accent sm:hidden" /> Find riding buddies
            </h2>
            <p className="text-sm text-on-asphalt-muted">3 matched riders, drafted from your profile</p>
          </div>
          <Link href="/find" className={buttonClass("primary", "sm")}>
            Find riders <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </section>

        {/* Composer prompt */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar name={me.displayName} src={me.avatar} seed="me" size={42} />
            <button
              type="button"
              onClick={() => openComposer()}
              className="h-11 min-w-0 flex-1 truncate rounded-full border border-field/40 bg-surface-2/60 px-4 text-left text-sm text-muted transition-colors hover:border-field/70 hover:bg-surface-2"
            >
              Share a ride, your bike or a question…
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1 sm:pl-[50px]">
            <QuickAction icon={<Route className="h-4 w-4" />} label="Ride" onClick={() => openComposer({ kind: "ride" })} />
            <QuickAction icon={<Bike className="h-4 w-4" />} label="My bike" onClick={() => openComposer({ kind: "bike" })} />
            <QuickAction icon={<CircleHelp className="h-4 w-4" />} label="Question" onClick={() => openComposer({ kind: "question" })} />
            <QuickAction icon={<CalendarDays className="h-4 w-4" />} label="Group ride" onClick={() => openComposer({ kind: "group-ride" })} />
          </div>
        </Card>

        <div className="!mt-8">
          <SectionTitle action={<span className="text-xs text-muted">Newest first</span>}>Latest from riders</SectionTitle>
        </div>

        {feed.length === 0 ? (
          <EmptyState
            title="Your feed is empty"
            body="You've hidden every post. Share something of your own to get things going."
            action={<Button onClick={() => openComposer()}>Write a post</Button>}
          />
        ) : (
          <div className="space-y-4">
            {feed.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
            <p className="py-4 text-center text-sm text-muted">You&apos;re all caught up.</p>
          </div>
        )}
      </div>

      <SideColumn />
    </div>
  );
}

function QuickAction({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-ink-2 hover:bg-surface-2 hover:text-ink"
    >
      {icon}
      {label}
    </button>
  );
}

function SideColumn() {
  const { state } = useStore();
  const me = state.me!;

  useEffect(() => {
    loadDirectory();
  }, []);

  // Newest real riders (cloud mode), not blocked.
  const realRiders = Object.values(state.profiles)
    .filter((p) => !state.blocked.includes(p.id))
    .slice(0, 4);

  // Simple, explainable suggestions: shared free time first, then nearby area.
  const suggested = RIDERS.filter((r) => !state.blocked.includes(r.id))
    .map((r) => ({
      r,
      score:
        r.availability.filter((s) => me.availability.includes(s)).length * 2 +
        (me.region && areNearby(me.region, r.area) ? 3 : 0) +
        (me.style && me.style === r.character ? 2 : 0),
    }))
    .sort((a, b) => b.score - a.score || a.r.id.localeCompare(b.r.id))
    .slice(0, 3)
    .map((x) => x.r);

  const groups = GROUPS.filter((g) => !state.joinedGroups.includes(g.id)).slice(0, 3);
  const plans = [...state.posts, ...DEMO_POSTS].filter((p) => p.kind === "group-ride" && p.plan && !state.hiddenPosts.includes(p.id)).slice(0, 3);

  return (
    <aside className="hidden w-80 shrink-0 space-y-6 xl:block">
      {realRiders.length > 0 && (
        <Card className="p-4">
          <SectionTitle>New riders</SectionTitle>
          <ul className="space-y-1">
            {realRiders.map((p) => (
              <li key={p.id}>
                <Link href={`/riders/${p.id}`} className="-mx-1 flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                  <Avatar name={p.displayName} src={p.avatar} seed={p.id} size={40} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{p.displayName}</span>
                    <span className="block truncate text-xs text-muted">
                      {[p.level, p.region, p.primaryBike ? bikeInfo(p.primaryBike).label : null].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="p-4">
        <SectionTitle action={<DemoBadge />}>Riders to know</SectionTitle>
        <ul className="space-y-1">
          {suggested.map((r) => (
            <li key={r.id}>
              <Link href={`/riders/${r.id}`} className="-mx-1 flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                <Avatar name={r.name} seed={r.id} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {CHARACTERS[r.character].short} · {riderBike(r).label}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/find" className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-accent-ink hover:underline">
          Find better matches <ArrowRight className="h-4 w-4" />
        </Link>
      </Card>

      <Card className="p-4">
        <SectionTitle action={<DemoBadge />}>Groups</SectionTitle>
        {groups.length === 0 ? (
          <p className="text-sm text-muted">You&apos;ve joined every group. Nice!</p>
        ) : (
          <ul className="space-y-1">
            {groups.map((g) => (
              <li key={g.id}>
                <Link href={`/chat/g-${g.id}`} className="-mx-1 flex items-start gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-ink-2">
                    <Users aria-hidden className="h-5 w-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{g.name}</span>
                    <span className="block text-xs text-muted">
                      {g.members.length} members · {g.region}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {plans.length > 0 && (
        <Card className="p-4">
          <SectionTitle>Upcoming community rides</SectionTitle>
          <ul className="space-y-2">
            {plans.map((p) => {
              const who = personFor(p.authorId, state);
              return (
                <li key={p.id} className="rounded-xl border border-line p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <CalendarDays className="h-4 w-4 text-accent-ink" /> {p.plan!.when}
                    {p.plan!.area && <span className="font-normal text-muted">· {p.plan!.area}</span>}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-2">{p.text}</p>
                  <p className="mt-1 text-xs text-muted">
                    by {who.name}
                    {who.demo && " (demo)"}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </aside>
  );
}
