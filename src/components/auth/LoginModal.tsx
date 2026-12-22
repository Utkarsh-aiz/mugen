import React, { useState } from 'react'
import { isPremium, EDITION_CONFIG } from '../../config/edition'
import { Capacitor } from '@capacitor/core'
import {
  CheckCircle2,
  Cloud,
  FileText,
  KeyRound,
  Laptop,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react'
import {
  getDesktopOAuthOptions,
  hasDesktopOAuthConfig,
  saveDesktopOAuthConfig,
} from '../../services/auth/electronAuth'
import {
  hasFirebaseWebConfig,
  saveFirebaseConfigOverride,
} from '../../services/data/firebaseApp'
import { saveFirebaseConfigRaw } from '../../utils/googleSync'
import { GoogleMarkSvg } from '../GoogleSyncModal'
import { MugenLogo } from '../MugenLogo'

interface LoginModalProps {
  isGuestWithData: boolean
  hasFirebaseConfigured: boolean
  loading: boolean
  errorMessage?: string | null
  onContinueWithGoogle: () => Promise<void>
  onContinueAsGuest: () => void
  onOpenLegal: (tab: 'privacy' | 'terms') => void
  onOpenAdvancedSync?: () => void
  onClose?: () => void
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isGuestWithData,
  hasFirebaseConfigured,
  loading,
  errorMessage,
  onContinueWithGoogle,
  onContinueAsGuest,
  onOpenLegal,
  onOpenAdvancedSync,
  onClose,
}) => {
  const isElectron = typeof window !== 'undefined' && Boolean(window.desktop?.isElectron)
  const isAndroid = Capacitor.isNativePlatform()

  const [fbConfigured, setFbConfigured] = useState(
    () => hasFirebaseConfigured || hasFirebaseWebConfig(),
  )
  const [desktopConfigured, setDesktopConfigured] = useState(() =>
    hasDesktopOAuthConfig(),
  )
  const [fbSnippet, setFbSnippet] = useState('')
  const [oauthClientId, setOauthClientId] = useState(
    () => getDesktopOAuthOptions().clientId,
  )
  const [oauthClientSecret, setOauthClientSecret] = useState(
    () => getDesktopOAuthOptions().clientSecret ?? '',
  )
  const [showSetup, setShowSetup] = useState(
    () => !hasFirebaseWebConfig() || (isElectron && !hasDesktopOAuthConfig()),
  )
  const [localError, setLocalError] = useState<string | null>(null)

  const platformHint = isElectron
    ? 'Desktop PKCE browser login'
    : isAndroid
      ? 'Native Android Google login'
      : 'Web browser Google login'

  const handleSaveInlineConfig = (): boolean => {
    setLocalError(null)
    if (fbSnippet.trim()) {
      const parsed = saveFirebaseConfigOverride(fbSnippet)
      saveFirebaseConfigRaw(fbSnippet)
      if (!parsed) {
        setLocalError(
          'Could not parse Firebase config snippet. Paste JSON or `const firebaseConfig = { apiKey, authDomain, projectId, appId }`.',
        )
        return false
      }
      setFbConfigured(true)
    }
    if (isElectron && oauthClientId.trim()) {
      saveDesktopOAuthConfig({
        clientId: oauthClientId,
        clientSecret: oauthClientSecret,
      })
      setDesktopConfigured(true)
    }
    return true
  }

  const handleGoogle = async () => {
    setLocalError(null)
    if (!handleSaveInlineConfig()) return
    try {
      await onContinueWithGoogle()
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Google Sign-In failed.')
    }
  }

  const displayedError = localError || errorMessage

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Sign in to ${EDITION_CONFIG.appName}`}
    >
      <div className="bujo-card w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden animate-[fadeIn_160ms_ease-out]">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {EDITION_CONFIG.appName} Cloud Account
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close login modal"
              className="p-0.5 rounded hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Funky Hero */}
          <div className="flex flex-col items-center text-center gap-2">
            <div className={isPremium ? 'w-14 h-14 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent-border)] flex items-center justify-center' : 'w-14 h-14 rounded-2xl bg-[var(--header-strip)] border-2 border-[var(--accent-primary)]/40 flex items-center justify-center shadow-sm'}>
              <MugenLogo className="w-10 h-10" />
            </div>
            <div>
              <h2 className="font-display text-2xl text-[var(--text-primary)] leading-tight">
                Sync Everything Everywhere
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">
                One free Google account keeps your Habits, Notes, Focus Timer, Goals, Playlists &amp; Reminders synced in real time across Web, Android, and Desktop.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-card)] text-[10px] font-bold text-[var(--text-muted)]">
              {isElectron ? (
                <Laptop className="w-3 h-3 text-[var(--accent-primary)]" />
              ) : isAndroid ? (
                <Smartphone className="w-3 h-3 text-[var(--accent-primary)]" />
              ) : (
                <Cloud className="w-3 h-3 text-[var(--accent-primary)]" />
              )}
              <span>{platformHint} · Free Spark Tier</span>
            </div>
          </div>

          {isGuestWithData && (
            <div className="rounded-xl border border-[var(--title-green)]/35 bg-[var(--badge-ontrack-bg)]/60 p-3 text-[11px] flex items-start gap-2 text-[var(--text-primary)]">
              <UserCheck className="w-4 h-4 text-[var(--title-green)] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">Upgrade your offline Guest data</div>
                <div className="text-[var(--text-secondary)] mt-0.5">
                  You already have items saved locally. When you sign in, MUGEN lets you safely merge &amp; upload them without losing anything.
                </div>
              </div>
            </div>
          )}

          {showSetup && (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2.5 text-[11px]">
              <div className="font-bold flex items-center justify-between gap-2 text-[var(--text-primary)]">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  1-Time Firebase Setup (No Rebuild Needed)
                </span>
                {fbConfigured && (!isElectron || desktopConfigured) && (
                  <button
                    type="button"
                    onClick={() => setShowSetup(false)}
                    className="text-[10px] underline cursor-pointer text-[var(--text-muted)]"
                  >
                    Hide
                  </button>
                )}
              </div>

              {!fbConfigured && (
                <div className="space-y-1">
                  <label className="block font-semibold text-[10px] text-[var(--text-secondary)]">
                    1. Paste Firebase Web Config snippet (Firebase Console &rarr; Project Settings &rarr; Web App)
                  </label>
                  <textarea
                    rows={3}
                    value={fbSnippet}
                    onChange={(e) => setFbSnippet(e.target.value)}
                    placeholder={`const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };`}
                    aria-label="Firebase Web Config snippet"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-mono"
                  />
                </div>
              )}

              {isElectron && !desktopConfigured && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-[10px] text-[var(--text-secondary)]">
                    2. Google Desktop App OAuth Credentials (Cloud Console &rarr; Credentials &rarr; Desktop app)
                  </label>
                  <input
                    type="text"
                    value={oauthClientId}
                    onChange={(e) => setOauthClientId(e.target.value)}
                    placeholder="Client ID: 123456-abc.apps.googleusercontent.com"
                    aria-label="Google Desktop OAuth Client ID"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-mono"
                  />
                  <input
                    type="password"
                    value={oauthClientSecret}
                    onChange={(e) => setOauthClientSecret(e.target.value)}
                    placeholder="Client Secret (from Desktop app OAuth client)"
                    aria-label="Google Desktop OAuth Client Secret"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-mono"
                  />
                </div>
              )}
            </div>
          )}

          {displayedError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)] px-3 py-2 text-xs font-medium"
            >
              {displayedError}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full py-3 px-4 rounded-xl border-2 border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)] shadow-sm font-bold text-sm flex items-center justify-center gap-2.5 cursor-pointer transition-all disabled:opacity-55"
            >
              {loading ? (
                <RefreshCw className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
              ) : (
                <GoogleMarkSvg className="w-5 h-5" />
              )}
              <span>
                {loading
                  ? 'Connecting with Google...'
                  : isGuestWithData
                    ? 'Continue with Google (Keep & Sync Data)'
                    : 'Continue with Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={onContinueAsGuest}
              className="w-full py-2.5 px-4 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] hover:opacity-90 font-semibold text-xs text-[var(--text-secondary)] cursor-pointer transition-all"
            >
              Continue offline as guest (local device only)
            </button>
          </div>

          <div className="pt-2 border-t border-[var(--border-cell)] flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
            <div className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--title-green)]" />
              <span>Private &amp; encrypted · Your data is never sold</span>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenLegal('privacy')}
                className="underline hover:text-[var(--text-primary)] cursor-pointer inline-flex items-center gap-0.5"
              >
                <FileText className="w-3 h-3" />
                Privacy
              </button>
              <button
                type="button"
                onClick={() => onOpenLegal('terms')}
                className="underline hover:text-[var(--text-primary)] cursor-pointer"
              >
                Terms
              </button>
            </div>
          </div>

          {onOpenAdvancedSync && (
            <div className="text-center flex items-center justify-center gap-3">
              {!showSetup && (
                <button
                  type="button"
                  onClick={() => setShowSetup(true)}
                  className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer"
                >
                  Edit Firebase / OAuth keys
                </button>
              )}
              <button
                type="button"
                onClick={onOpenAdvancedSync}
                className="text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] underline cursor-pointer inline-flex items-center gap-1"
              >
                <CheckCircle2 className="w-3 h-3" />
                Use LAN Wi-Fi Sync (No Google Setup)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
