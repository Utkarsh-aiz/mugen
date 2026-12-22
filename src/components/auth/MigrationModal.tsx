import React, { useState } from 'react'
import { ArrowDownToLine, Cloud, Database, Layers, RefreshCw, ShieldCheck, X } from 'lucide-react'
import type { MigrationInspectResult } from '../../services/data/types'

interface MigrationModalProps {
  userEmail: string
  inspection: MigrationInspectResult
  onConfirmMerge: () => Promise<void>
  onConfirmCloudOnly: () => Promise<void>
  onCancel: () => void
}

function summarizeCounts(c: MigrationInspectResult['localCounts']): string {
  const parts: string[] = []
  if (c.habits) parts.push(`${c.habits} habits`)
  if (c.notebooks || c.pages) parts.push(`${c.pages} notes`)
  if (c.tasks) parts.push(`${c.tasks} tasks`)
  if (c.goals) parts.push(`${c.goals} goals`)
  if (c.reminders) parts.push(`${c.reminders} reminders`)
  if (c.timerSessions) parts.push(`${c.timerSessions} focus sessions`)
  if (c.playlists) parts.push(`${c.playlists} playlists`)
  return parts.length > 0 ? parts.join(', ') : 'Empty'
}

export const MigrationModal: React.FC<MigrationModalProps> = ({
  userEmail,
  inspection,
  onConfirmMerge,
  onConfirmCloudOnly,
  onCancel,
}) => {
  const [busy, setBusy] = useState<'merge' | 'cloud' | null>(null)

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sync existing local data to your Google account"
    >
      <div className="bujo-card w-full max-w-lg overflow-hidden">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5" />
            Upload your existing data to your account?
          </span>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy !== null}
            aria-label="Cancel migration"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 text-xs">
          <p className="text-[var(--text-secondary)] leading-relaxed">
            Signed in as <strong className="text-[var(--text-primary)]">{userEmail}</strong>. We found existing data on this device and checked your cloud account so nothing gets overwritten or duplicated:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3">
              <div className="font-bold text-[11px] flex items-center gap-1.5 text-[var(--text-primary)]">
                <Database className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                On This Device
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                {summarizeCounts(inspection.localCounts)}
              </div>
            </div>
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3">
              <div className="font-bold text-[11px] flex items-center gap-1.5 text-[var(--text-primary)]">
                <Cloud className="w-3.5 h-3.5 text-[var(--title-green)]" />
                In Cloud Account
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                {summarizeCounts(inspection.cloudCounts)}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--title-green)]/30 bg-[var(--badge-ontrack-bg)]/55 p-2.5 text-[11px] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--title-green)] shrink-0" />
            <span>
              A local backup snapshot is saved automatically before merging. Newest edits win by timestamp (`updatedAt`).
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={async () => {
                setBusy('merge')
                try {
                  await onConfirmMerge()
                } finally {
                  setBusy(null)
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--title-green)] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
            >
              {busy === 'merge' ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
              <span>
                {inspection.hasCloudData
                  ? 'Upload & Merge Local + Cloud (No Duplicates)'
                  : 'Upload My Local Data to Account'}
              </span>
            </button>

            {inspection.hasCloudData && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  setBusy('cloud')
                  try {
                    await onConfirmCloudOnly()
                  } finally {
                    setBusy(null)
                  }
                }}
                className="w-full py-2 px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55"
              >
                {busy === 'cloud' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                )}
                <span>Download Account Copy Only (Discard local changes)</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
