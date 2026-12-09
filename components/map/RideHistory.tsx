"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, PenLine, Plus, Route, Share2, Trash, X } from "lucide-react";
import { gmapsRouteUrl } from "@/lib/gmaps";
import { avgSpeedKmh, formatDuration, formatKm } from "@/lib/geo";
import type { GarageBike, Ride } from "@/lib/model";
import { RoutePreview } from "../RoutePreview";
import { asphaltButtonClass } from "./RidePanel";
import { bikeLabel, formatClock, formatDate, formatSpeed, rideRoute } from "./ride-utils";

// Small status chip on the asphalt surface.
const CHIP = "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium";

export function RideHistory({
  rides,
  garage,
  selectedId,
  onSelect,
  onShare,
  onDelete,
  onAddManual,
  onClose,
}: {
  rides: Ride[];
  garage: GarageBike[];
  selectedId: string | null;
  onSelect: (ride: Ride) => void;
  onShare: (ride: Ride) => void;
  onDelete: (ride: Ride) => void;
  onAddManual: () => void;
  onClose: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const sorted = [...rides].sort((a, b) => b.startedAt - a.startedAt);

  return (
    <aside
      aria-labelledby="ride-history-title"
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="absolute inset-0 z-20 flex animate-fade-in flex-col bg-asphalt text-on-asphalt lg:inset-y-4 lg:left-auto lg:right-4 lg:w-[400px] lg:animate-rise-in lg:rounded-2xl lg:shadow-lg lg:ring-1 lg:ring-asphalt-line"
    >
      <div className="flex items-center justify-between gap-2 border-b border-asphalt-line py-2.5 pl-4 pr-3">
        <h2
          id="ride-history-title"
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-xl font-bold uppercase leading-tight tracking-wide outline-none"
        >
          Your rides <span className="nums text-base text-on-asphalt-muted">({rides.length})</span>
        </h2>
        <button type="button" onClick={onClose} aria-label="Close your rides" className={asphaltButtonClass("ghost", "default", "h-11 w-11")}>
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3">
        {sorted.length === 0 ? (
          <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-asphalt-line px-6 py-10 text-center">
            <span aria-hidden className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-asphalt-2 text-on-asphalt-muted">
              <Route className="h-6 w-6" />
            </span>
            <p className="font-semibold">No rides yet</p>
            <p className="mt-1 max-w-xs text-sm text-on-asphalt-muted">
              Track a ride with GPS, or add one you&apos;ve already done. Rides are private to you.
            </p>
            <button type="button" onClick={onAddManual} className={asphaltButtonClass("secondary", "default", "mt-4 h-11 px-4 text-sm")}>
              <Plus aria-hidden className="h-4 w-4" /> Add a ride manually
            </button>
          </div>
        ) : (
          <ul className="space-y-2">
            {sorted.map((ride) => {
              const bike = ride.bikeId ? garage.find((b) => b.id === ride.bikeId) : undefined;
              const speed = avgSpeedKmh(ride.distanceM, ride.movingSec);
              const gps = ride.source === "gps";
              const selected = ride.id === selectedId;
              const RowTag = gps ? "button" : "div";
              return (
                <li key={ride.id} className={`rounded-xl bg-asphalt-2 ring-1 ${selected ? "ring-accent" : "ring-asphalt-line"}`}>
                  <RowTag
                    {...(gps
                      ? { type: "button" as const, onClick: () => onSelect(ride), "aria-pressed": selected, title: "Show route on map" }
                      : {})}
                    className={`flex w-full items-start gap-3 rounded-t-xl p-3 text-left ${gps ? "transition-colors hover:bg-asphalt-line/40" : ""}`}
                  >
                    {gps && ride.points.length >= 2 ? (
                      <RoutePreview route={rideRoute(ride)} className="h-14 w-14 shrink-0 rounded-xl" />
                    ) : (
                      <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-asphalt text-on-asphalt-muted">
                        <PenLine className="h-5 w-5" />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{ride.title}</span>
                      <span className="block text-xs text-on-asphalt-muted">
                        {formatDate(ride.startedAt)}
                        {gps && ` · ${formatClock(ride.startedAt)}`}
                      </span>
                      <span className="nums mt-1 block text-sm">
                        {formatKm(ride.distanceM)} · {formatDuration(ride.movingSec)}
                        {speed !== null && ` · ${formatSpeed(speed)} km/h`}
                      </span>
                      {bike && <span className="block truncate text-xs text-on-asphalt-muted">{bikeLabel(bike)}</span>}
                    </span>
                  </RowTag>
                  <div className="flex flex-wrap items-center gap-2 border-t border-asphalt-line px-3 py-2">
                    <span className={`${CHIP} ${gps ? "bg-accent/15 text-accent" : "bg-asphalt-line text-on-asphalt"}`}>
                      {gps ? "GPS" : "Entered manually"}
                    </span>
                    {ride.sharedPostId && <span className={`${CHIP} bg-asphalt-success/15 text-asphalt-success`}>Shared</span>}
                    <span className="ml-auto flex items-center gap-1">
                      {gps && ride.points.length > 1 && (
                        <a
                          href={gmapsRouteUrl(ride.points.map((p) => [p.lng, p.lat]))!}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={asphaltButtonClass("ghost", "default", "h-11 px-3 text-sm")}
                        >
                          <ExternalLink aria-hidden className="h-4 w-4" /> Google Maps
                          <span className="sr-only"> (opens this ride in Google Maps in a new tab)</span>
                        </a>
                      )}
                      {!ride.sharedPostId && (
                        <button
                          type="button"
                          onClick={() => onShare(ride)}
                          className={asphaltButtonClass("ghost", "accent", "h-11 px-3 text-sm")}
                        >
                          <Share2 aria-hidden className="h-4 w-4" /> Share
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDelete(ride)}
                        aria-label={`Delete ${ride.title}`}
                        className={asphaltButtonClass("ghost", "danger", "h-11 w-11")}
                      >
                        <Trash aria-hidden className="h-4 w-4" />
                      </button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {sorted.length > 0 && (
        <div className="border-t border-asphalt-line p-3">
          <button type="button" onClick={onAddManual} className={asphaltButtonClass("secondary", "default", "h-11 w-full px-4 text-sm")}>
            <Plus aria-hidden className="h-4 w-4" /> Add a ride manually
          </button>
        </div>
      )}
    </aside>
  );
}
