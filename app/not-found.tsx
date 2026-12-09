import Link from "next/link";
import { Logo } from "@/components/Brand";

// Unknown URLs: a dead-end road, with a clear way back.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-6 py-16 text-center">
      <Link href="/" aria-label="Ride Buddy home">
        <Logo />
      </Link>
      <div className="max-w-md">
        <p className="nums font-display text-7xl font-extrabold italic leading-none text-accent-ink">404</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold uppercase leading-[0.95]">This road doesn&apos;t go anywhere</h1>
        <p className="mt-3 text-ink-2">The page you followed doesn&apos;t exist. It may have moved, or the link was mistyped.</p>
      </div>
      <Link
        href="/"
        className="press inline-flex h-12 items-center justify-center rounded-full bg-accent px-6 text-base font-semibold text-on-accent shadow-sm hover:bg-accent-hover"
      >
        Back to Ride Buddy
      </Link>
    </main>
  );
}
