import React, { useState } from 'react'
import { ExternalLink, FileText, ShieldCheck, X } from 'lucide-react'

interface LegalModalProps {
  initialTab?: 'privacy' | 'terms'
  onClose: () => void
}

export const LegalModal: React.FC<LegalModalProps> = ({
  initialTab = 'privacy',
  onClose,
}) => {
  const [tab, setTab] = useState<'privacy' | 'terms'>(initialTab)

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy and Terms of Service"
    >
      <div className="bujo-card w-full max-w-2xl max-h-[90vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            MUGEN Privacy Policy &amp; Terms
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close legal modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-4 text-xs">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-0.5">
              <button
                type="button"
                onClick={() => setTab('privacy')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  tab === 'privacy'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => setTab('terms')}
                className={`px-3 py-1 rounded-lg font-bold cursor-pointer ${
                  tab === 'terms'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Terms of Service
              </button>
            </div>

            <a
              href={tab === 'privacy' ? '/privacy.html' : '/terms.html'}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold text-[var(--title-green)] hover:underline inline-flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5" />
              Open standalone page
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {tab === 'privacy' ? (
            <div className="space-y-3 text-[var(--text-secondary)] leading-relaxed">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                MUGEN Privacy Policy
              </h3>
              <p>
                <strong>Effective date:</strong> December 18, 2026
              </p>
              <p>
                <strong>What we collect:</strong> When you choose &ldquo;Continue with Google&rdquo;, MUGEN receives your Google Account display name, email address, and profile photo URL solely to identify your account. Your habits, daily logs, notebooks, pages, tasks, goals, focus sessions, reminders, playlists, and preferences are stored under your private user folder in Google Firebase (Authentication and Cloud Firestore) so your devices stay in sync.
              </p>
              <p>
                <strong>Guest / Offline mode:</strong> If you use MUGEN as an offline guest, no personal account data is sent to any cloud server; everything stays in your device&apos;s local storage and IndexedDB.
              </p>
              <p>
                <strong>No selling or ad tracking:</strong> We never sell, rent, or share your personal data or user content with advertisers or third-party data brokers.
              </p>
              <p>
                <strong>How to delete your data:</strong> Inside MUGEN, open your Google Account menu &rarr; <strong>Delete my account &amp; data</strong>. After confirming your Google login, MUGEN permanently deletes your Cloud Firestore documents, deletes your Firebase Authentication account, and wipes local app storage.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-[var(--text-secondary)] leading-relaxed">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                MUGEN Terms of Service
              </h3>
              <p>
                MUGEN is provided as a personal productivity tool across Web, Android, and Desktop (&ldquo;as is&rdquo;, without warranty). You retain full ownership of all habits, notes, goals, reminders, and files you create inside MUGEN.
              </p>
              <p>
                <strong>Reminders &amp; Alarms:</strong> OS battery savers, browser autoplay limits, and system Do Not Disturb settings may affect alarm timing. Always maintain independent backups for critical medical, legal, or financial deadlines.
              </p>
              <p>
                <strong>Free Tier Cloud Limits:</strong> Sync uses the Google Firebase Spark free tier. If daily free quotas are exceeded, MUGEN automatically pauses cloud writes and keeps saving locally until quota resets.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
