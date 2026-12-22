import React, { useState } from 'react'
import { AlertTriangle, RefreshCw, Trash2, X } from 'lucide-react'

interface DeleteAccountModalProps {
  userEmail: string
  onConfirmDelete: () => Promise<void>
  onClose: () => void
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  userEmail,
  onConfirmDelete,
  onClose,
}) => {
  const [confirmText, setConfirmText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canDelete = confirmText.trim().toUpperCase() === 'DELETE'

  const handleDelete = async () => {
    if (!canDelete) return
    setBusy(true)
    setError(null)
    try {
      await onConfirmDelete()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not delete account. Please re-authenticate and try again.',
      )
      setBusy(false)
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Delete account and all cloud data"
    >
      <div className="bujo-card w-full max-w-md overflow-hidden">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-3.5 h-3.5" />
            Delete Account &amp; All Data
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close delete account modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3 text-xs">
          <div className="rounded-xl border border-rose-500/40 bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)] p-3 leading-relaxed">
            This permanently deletes your Google-linked Firebase account (<strong>{userEmail}</strong>), wipes all synced habits, notes, tasks, goals, reminders, playlists, focus sessions, and settings from Cloud Firestore, and clears local storage on this device.
          </div>

          <p className="text-[var(--text-secondary)]">
            Google requires a quick re-authentication step before removing your account. Type <strong>DELETE</strong> below to confirm:
          </p>

          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="Type DELETE to confirm"
            aria-label="Type DELETE to confirm account deletion"
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-input)] text-xs font-bold tracking-wide"
          />

          {error && (
            <div className="rounded-lg bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)] px-2.5 py-1.5 text-[11px]">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canDelete || busy}
              onClick={handleDelete}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              {busy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              <span>{busy ? 'Deleting...' : 'Re-auth & Delete Forever'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
