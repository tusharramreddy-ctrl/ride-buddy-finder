"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, MessageCircle, SearchX } from "lucide-react";
import { ActionMenu, Button, buttonClass, Dialog, DialogActions, type MenuAction } from "../ui";

export function ChatHeader({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex min-h-16 items-center gap-2 border-b border-line bg-surface px-2 py-2 sm:px-4">
      <Link
        href="/chat"
        aria-label="Back to all chats"
        className="press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink lg:hidden"
      >
        <ArrowLeft aria-hidden className="h-5 w-5" />
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-3">{children}</div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </header>
  );
}

export type MenuItem = MenuAction;

// Small accessible overflow menu (button + list of actions).
export function ChatMenu({ label, items }: { label: string; items: MenuItem[] }) {
  return <ActionMenu label={label} items={items} />;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <div className="text-sm text-ink-2">{body}</div>
      <DialogActions>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          onClick={() => {
            onClose();
            onConfirm();
          }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ChatPlaceholder() {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="max-w-sm animate-fade-in text-center">
        <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-inverse text-inverse-accent">
          <MessageCircle className="h-7 w-7" />
        </span>
        <h2 className="mt-4 font-display text-3xl font-bold uppercase leading-tight tracking-wide text-ink">Your messages</h2>
        <p className="mt-2 text-sm text-muted">
          Pick a conversation or group on the left, or start a new message. Riders marked Demo are fictional and
          can&apos;t reply.
        </p>
      </div>
    </div>
  );
}

export function ChatNotFound() {
  return (
    <>
      <ChatHeader>
        <span className="font-semibold text-ink">Chat not found</span>
      </ChatHeader>
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="max-w-sm text-center">
          <span aria-hidden className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-muted">
            <SearchX className="h-7 w-7" />
          </span>
          <h2 className="mt-4 font-display text-3xl font-bold uppercase leading-tight tracking-wide text-ink">
            We can&apos;t find that chat
          </h2>
          <p className="mt-2 text-sm text-muted">The link may be mistyped, or the rider or group doesn&apos;t exist.</p>
          <Link href="/chat" className={buttonClass("dark", "md", "mt-5")}>
            <ArrowLeft aria-hidden className="h-4 w-4" /> Back to chats
          </Link>
        </div>
      </div>
    </>
  );
}
