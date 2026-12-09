"use client";

import Link from "next/link";
import { useState } from "react";
import { Bike, Gauge, LogOut, MapPin, Pencil, Route, Sparkles, Timer } from "lucide-react";
import { bikeInfo } from "@/lib/bikes";
import { CHARACTERS, GENDERS } from "@/lib/constants";
import { formatDuration, formatKm } from "@/lib/geo";
import { ME } from "@/lib/model";
import { saveQuizResult, signOut, useStore } from "@/lib/store";
import { PostCard } from "../home/PostCard";
import { RoutePreview } from "../RoutePreview";
import { openComposer } from "../shell/composer-state";
import { Avatar, Button, buttonClass, Card, Chip, EmptyState, SectionTitle, Stat, Tabs, toast } from "../ui";
import { EditProfileDialog } from "./EditProfileDialog";
import { QuizDialog } from "./QuizDialog";
import { Garage } from "./Garage";

type Tab = "posts" | "rides" | "bikes";

export function ProfilePage() {
  const { state } = useStore();
  const me = state.me!;
  const [tab, setTab] = useState<Tab>("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);

  const primary = state.garage.find((b) => b.primary);
  const myPosts = state.posts.filter((p) => p.authorId === ME);
  const rides = state.rides;
  // Statistics are calculated only from your saved rides.
  const totalM = rides.reduce((s, r) => s + r.distanceM, 0);
  const totalSec = rides.reduce((s, r) => s + r.movingSec, 0);
  const sharedRidePosts = myPosts.filter((p) => p.kind === "ride").length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:py-8">
      <Card className="overflow-hidden">
        <div className="h-24 bg-asphalt sm:h-32">
          <svg aria-hidden viewBox="0 0 400 80" preserveAspectRatio="none" className="h-full w-full">
            <path d="M0 70 C 80 60, 120 20, 200 30 S 330 70, 400 10" fill="none" style={{ stroke: "var(--asphalt-2)" }} strokeWidth="18" />
            <path d="M0 70 C 80 60, 120 20, 200 30 S 330 70, 400 10" fill="none" style={{ stroke: "var(--accent)" }} strokeWidth="1.5" strokeDasharray="8 7" />
          </svg>
        </div>
        <div className="px-5 pb-5">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <div className="rounded-full border-4 border-surface shadow-sm">
              <Avatar name={me.displayName} src={me.avatar} seed="me" size={88} />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" /> Edit profile
              </Button>
              {state.auth.mode === "cloud" && (
                <Button variant="ghost" onClick={() => void signOut()} className="lg:hidden">
                  <LogOut className="h-4 w-4" /> Sign out
                </Button>
              )}
            </div>
          </div>
          <h1 className="mt-3 font-display text-4xl font-extrabold uppercase leading-[0.95] text-balance sm:text-5xl">{me.displayName}</h1>
          <p className="text-muted">@{me.username}</p>
          {me.bio ? (
            <p className="mt-2 max-w-xl text-ink-2">{me.bio}</p>
          ) : (
            <button type="button" onClick={() => setEditOpen(true)} className="-ml-1 mt-1 inline-flex min-h-10 items-center rounded-md px-1 text-sm font-semibold text-accent-ink hover:underline">
              Add a short bio
            </button>
          )}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip tone="accent">{me.level}</Chip>
            {me.style && <Chip>{CHARACTERS[me.style].name}</Chip>}
            <button
              type="button"
              onClick={() => setQuizOpen(true)}
              className="press inline-flex items-center gap-1 rounded-full border border-dashed border-field/60 px-2.5 py-1 text-xs font-semibold text-accent-ink hover:border-accent-ink hover:bg-accent-soft"
            >
              <Sparkles className="h-3.5 w-3.5" /> {me.style ? "Retake style quiz" : "Find your riding style"}
            </button>
            {primary && (
              <Chip>
                <Bike className="h-3.5 w-3.5" /> {bikeInfo(primary.bike).label}
              </Chip>
            )}
            {me.region && (
              <Chip>
                <MapPin className="h-3.5 w-3.5" /> {me.region} (approx.)
              </Chip>
            )}
            {me.gender && me.showGender && <Chip>{GENDERS.find((g) => g.id === me.gender)?.label}</Chip>}
          </div>
        </div>
      </Card>

      <section aria-labelledby="stats" className="mt-8">
        <div id="stats">
          <SectionTitle action={<p className="text-xs text-muted">From your saved rides</p>}>Riding stats</SectionTitle>
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-sm sm:grid-cols-3">
          <Stat className="bg-surface p-4" icon={<Route aria-hidden className="h-3.5 w-3.5" />} label="Rides completed" value={String(rides.length)} />
          <Stat className="bg-surface p-4" icon={<Gauge aria-hidden className="h-3.5 w-3.5" />} label="Total distance" value={rides.length ? formatKm(totalM) : "0 km"} />
          <Stat className="bg-surface p-4" icon={<Timer aria-hidden className="h-3.5 w-3.5" />} label="Riding time" value={rides.length ? formatDuration(totalSec) : "0:00"} />
          <Stat className="bg-surface p-4" icon={<Bike aria-hidden className="h-3.5 w-3.5" />} label="Bikes" value={String(state.garage.length)} />
          <Stat className="bg-surface p-4" icon={<Sparkles aria-hidden className="h-3.5 w-3.5" />} label="Favourite style" value={me.style ? CHARACTERS[me.style].short : "Not set"} />
          <Stat className="bg-surface p-4" icon={<Pencil aria-hidden className="h-3.5 w-3.5" />} label="Shared ride posts" value={String(sharedRidePosts)} />
        </div>
      </section>

      <div className="mt-8">
        <Tabs
          label="Profile sections"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "posts", label: "Posts", count: myPosts.length },
            { id: "rides", label: "Rides", count: rides.length },
            { id: "bikes", label: "Motorcycles", count: state.garage.length },
          ]}
        />
        <div className="mt-4">
          {tab === "posts" &&
            (myPosts.length === 0 ? (
              <EmptyState
                icon={<Pencil className="h-6 w-6" />}
                title="No posts yet"
                body="Share a ride, your bike or a question with the community."
                action={<Button onClick={() => openComposer()}>Write a post</Button>}
              />
            ) : (
              <div className="space-y-4">
                {myPosts.map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
              </div>
            ))}

          {tab === "rides" &&
            (rides.length === 0 ? (
              <EmptyState
                icon={<Route className="h-6 w-6" />}
                title="No rides yet"
                body="Track a ride with GPS on the Map, or add one you've already done."
                action={
                  <Link href="/map" className={buttonClass("primary", "md")}>
                    Go to Map
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-3">
                {rides.map((r) => (
                  <li key={r.id}>
                    <Card className="flex gap-4 overflow-hidden transition-shadow hover:shadow-md">
                      {r.points.length > 1 ? (
                        <RoutePreview route={r.points.map((p) => [p.lng, p.lat])} className="h-28 w-28 shrink-0" />
                      ) : (
                        <div className="flex h-28 w-28 shrink-0 items-center justify-center bg-surface-2 text-center text-xs text-muted">No route</div>
                      )}
                      <div className="min-w-0 flex-1 py-3 pr-4">
                        <p className="truncate font-semibold">{r.title}</p>
                        <p className="text-xs text-muted">{new Date(r.startedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                        <p className="nums mt-2 font-display text-xl font-bold">
                          {formatKm(r.distanceM)} · {formatDuration(r.movingSec)}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <Chip>{r.source === "gps" ? "GPS tracked" : "Entered manually"}</Chip>
                          <Chip>{r.sharedPostId ? "Shared to feed" : "Private"}</Chip>
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
                <li className="text-center">
                  <Link href="/map" className="inline-flex min-h-10 items-center text-sm font-semibold text-accent-ink hover:underline">
                    Manage rides on the Map
                  </Link>
                </li>
              </ul>
            ))}

          {tab === "bikes" && <Garage />}
        </div>
      </div>

      <p className="mt-10 flex justify-center gap-2 text-xs text-muted lg:hidden">
        <Link href="/privacy" className="inline-flex min-h-10 items-center px-2 hover:text-ink hover:underline">
          Privacy policy
        </Link>
        <Link href="/terms" className="inline-flex min-h-10 items-center px-2 hover:text-ink hover:underline">
          Terms
        </Link>
      </p>

      <EditProfileDialog open={editOpen} onClose={() => setEditOpen(false)} me={me} />
      <QuizDialog
        open={quizOpen}
        onClose={() => setQuizOpen(false)}
        onDone={async (style, answers) => {
          setQuizOpen(false);
          const error = await saveQuizResult(style, answers);
          toast(error ?? `Riding style saved: ${CHARACTERS[style].name}`, error ? "error" : "success");
        }}
      />
    </div>
  );
}

