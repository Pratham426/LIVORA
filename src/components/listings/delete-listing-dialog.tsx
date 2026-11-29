"use client";

import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface DeleteListingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listingTitle: string;
  deleting: boolean;
  error: string | null;
  onConfirm: () => Promise<void> | void;
}

export function DeleteListingDialog({
  open,
  onOpenChange,
  listingTitle,
  deleting,
  error,
  onConfirm,
}: DeleteListingDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!deleting) onOpenChange(next); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-[16px] border border-[var(--color-border)] bg-white p-6 shadow-xl focus:outline-none">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                <AlertTriangle size={18} className="text-red-600" />
              </div>
              <Dialog.Title className="text-lg font-semibold text-[var(--color-text-primary)]">
                Delete listing?
              </Dialog.Title>
            </div>
            <Dialog.Close asChild disabled={deleting}>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                className="p-1 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-secondary)] transition-colors"
              >
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <Dialog.Description className="mt-3 text-sm text-[var(--color-text-secondary)] leading-relaxed">
            Are you sure you want to permanently delete{" "}
            <span className="font-semibold text-[var(--color-text-primary)]">
              &ldquo;{listingTitle}&rdquo;
            </span>
            ? This will remove the listing and all uploaded photos and cannot be undone.
          </Dialog.Description>

          {error && (
            <div className="mt-4 rounded-[10px] bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-600">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={deleting}
              onClick={() => void onConfirm()}
            >
              Delete Listing
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
