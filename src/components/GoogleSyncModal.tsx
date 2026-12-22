import React, { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  CheckCircle2,
  ClipboardPaste,
  Cloud,
  CloudOff,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  QrCode,
  Radar,
  RefreshCw,
  Share2,
  Wifi,
  X,
} from 'lucide-react'
import QRCode from 'qrcode'
import type { SyncStateInfo } from '../services/data/types'
import type { SyncMetadata } from '../types/habit'
import {
  discoverLanServer,
  getFirebaseConfig,
  getLanSyncConfig,
  parsePairInput,
  saveFirebaseConfigRaw,
  setLanSyncConfig,
} from '../utils/googleSync'

interface GoogleSyncModalProps {
  syncMeta: SyncMetadata
  realtimeSyncState?: SyncStateInfo
  onClose: () => void
  onOpenLoginModal?: () => void
  onOpenDeleteAccount?: () => void
  onOpenLegal?: (tab: 'privacy' | 'terms') => void
  onSignInGoogle: (firebaseConfigText?: string) => Promise<void>
  onSignOutGoogle: () => void
  onSyncNowGoogle: () => Promise<void>
  onSyncLan: (serverUrl: string, pairingKey: string, pin?: string) => Promise<void>
  onCreateSyncToken?: () => Promise<string>
  onImportSyncToken?: (token: string) => Promise<void>
}

export const GoogleMarkSvg: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
)

export const GoogleSyncModal: React.FC<GoogleSyncModalProps> = ({
  syncMeta,
  realtimeSyncState,
  onClose,
  onOpenLoginModal,
  onOpenDeleteAccount,
  onOpenLegal,
  onSignInGoogle,
  onSignOutGoogle,
  onSyncNowGoogle,
  onSyncLan,
  onCreateSyncToken,
  onImportSyncToken,
}) => {
  const isNative = Capacitor.isNativePlatform()
  const hasBuiltInFirebase = Boolean(getFirebaseConfig())

  const [configText, setConfigText] = useState(() => {
    const existing = getFirebaseConfig()
    return existing ? JSON.stringify(existing, null, 2) : ''
  })
  const [configError, setConfigError] = useState<string | null>(null)
  const [lanUrls, setLanUrls] = useState<string[]>([])
  const [lanConfig, setLanConfigState] = useState(() => getLanSyncConfig())
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [lanStatus, setLanStatus] = useState<{ ok: boolean; msg: string } | null>(
    null,
  )
  const [busy, setBusy] = useState(false)
  const [scanningWifi, setScanningWifi] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)

  // Quick Portable Token state (works even on 100% static GitHub Pages/Vercel with zero backend!)
  const [portableToken, setPortableToken] = useState('')
  const [pasteTokenInput, setPasteTokenInput] = useState('')
  const [tokenStatus, setTokenStatus] = useState<{ ok: boolean; msg: string } | null>(
    null,
  )

  useEffect(() => {
    if (isNative) return
    fetch('/api/network-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { lanUrls?: string[] } | null) => {
        if (data?.lanUrls && data.lanUrls.length > 0) {
          setLanUrls(data.lanUrls)
          const realLanUrl = data.lanUrls[0]
          setLanConfigState((prev) => {
            // Upgrade empty or loopback 127.0.0.1/localhost URL to real LAN IP automatically
            if (
              !prev.url ||
              /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(prev.url)
            ) {
              setLanSyncConfig(realLanUrl, prev.code)
              return { ...prev, url: realLanUrl }
            }
            return prev
          })
        }
      })
      .catch(() => {})
  }, [isNative])

  // Generate QR code URL for instant phone browser pairing
  const primaryLanUrl = lanUrls[0] || lanConfig.url
  const pairLink =
    primaryLanUrl && lanConfig.code
      ? `${primaryLanUrl.replace(/\/+$/, '')}/?pair=${encodeURIComponent(lanConfig.code)}`
      : ''

  useEffect(() => {
    if (!pairLink) return
    let active = true
    QRCode.toDataURL(pairLink, { width: 144, margin: 1 })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [pairLink])

  const handleFindPc = async () => {
    setScanningWifi(true)
    setLanStatus({ ok: true, msg: 'Scanning your Wi-Fi network for PC server...' })
    try {
      const found = await discoverLanServer(lanConfig.url)
      if (found) {
        setLanConfigState((prev) => ({ ...prev, url: found }))
        setLanSyncConfig(found, lanConfig.code)
        setLanStatus({ ok: true, msg: `Found PC at ${found}! Enter your Sync Code and tap Sync.` })
      } else {
        setLanStatus({
          ok: false,
          msg: 'No PC found on common Wi-Fi IPs. Check that MUGEN is running on PC & firewall allows port 4173, or paste the PC link manually.',
        })
      }
    } finally {
      setScanningWifi(false)
    }
  }

  const handleLanSyncClick = async () => {
    setLanSyncConfig(lanConfig.url, lanConfig.code, {
      pin: lanConfig.pin,
      autoEnabled: true,
    })
    setBusy(true)
    setLanStatus(null)
    try {
      await onSyncLan(lanConfig.url, lanConfig.code, lanConfig.pin)
      setLanConfigState((prev) => ({
        ...prev,
        autoEnabled: true,
        lastSyncedAt: new Date().toISOString(),
      }))
      setLanStatus({
        ok: true,
        msg: 'Synced Habits, Notes & Focus Timer! Auto-sync enabled.',
      })
    } catch (err) {
      setLanStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Wi-Fi sync failed.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleSmartPairChange = (raw: string) => {
    const parsed = parsePairInput(raw)
    if (parsed.url) {
      setLanConfigState((prev) => ({
        ...prev,
        url: parsed.url!,
        code: parsed.code ?? prev.code,
      }))
      setLanSyncConfig(parsed.url, parsed.code ?? lanConfig.code)
    } else {
      setLanConfigState((prev) => ({ ...prev, url: raw }))
    }
  }

  const handleCreateToken = async () => {
    if (!onCreateSyncToken) return
    setBusy(true)
    setTokenStatus(null)
    try {
      const tok = await onCreateSyncToken()
      setPortableToken(tok)
      await navigator.clipboard?.writeText(tok).catch(() => {})
      setTokenStatus({
        ok: true,
        msg: 'Copied Sync Token to clipboard! Paste it on your other device.',
      })
    } catch (err) {
      setTokenStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Failed to create sync token.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleApplyToken = async () => {
    if (!onImportSyncToken || !pasteTokenInput.trim()) return
    setBusy(true)
    setTokenStatus(null)
    try {
      await onImportSyncToken(pasteTokenInput)
      setPasteTokenInput('')
      setTokenStatus({
        ok: true,
        msg: 'Merged data from Sync Token cleanly!',
      })
    } catch (err) {
      setTokenStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Invalid sync token.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleGoogleSignInClick = async () => {
    setConfigError(null)
    if (configText.trim()) {
      const parsed = saveFirebaseConfigRaw(configText)
      if (!parsed) {
        setConfigError(
          'Could not read Firebase config. Paste valid JSON or JS firebaseConfig snippet.',
        )
        return
      }
    }
    setBusy(true)
    try {
      await onSignInGoogle(configText)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Google Sign-In and PC Mobile Sync"
    >
      <div className="bujo-card w-full max-w-xl max-h-[92vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5" />
            Sync PC ↔ Mobile (No Account Required)
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sync modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* 1. Zero-Account Sync Room / Instant Wi-Fi Sync */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--title-green)] flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5" />
                  Easy Sync Code &amp; Wi-Fi Sync
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  No sign-up or Firebase needed. Scan the QR code on phone browser, or enter the same Sync Code on both devices to sync Habits, Notes &amp; Focus Timer.
                </p>
              </div>
              {lanConfig.autoEnabled && (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)] shrink-0">
                  Auto-sync ON
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              {qrDataUrl && !isNative && (
                <div className="p-2 rounded-xl bg-white border border-[var(--border-card)] shrink-0 text-center">
                  <img
                    src={qrDataUrl}
                    alt="Scan to open & sync on mobile"
                    className="w-28 h-28"
                  />
                  <div className="text-[9px] font-bold text-slate-600 mt-1">
                    Scan on phone
                  </div>
                </div>
              )}

              <div className="flex-1 w-full space-y-2">
                {pairLink && !isNative && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(pairLink).catch(() => {})
                      setCopiedUrl(pairLink)
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-mono flex items-center justify-between gap-1.5 cursor-pointer hover:opacity-85"
                  >
                    <span className="truncate">{pairLink}</span>
                    <span className="shrink-0 flex items-center gap-1 font-sans font-semibold text-[var(--title-green)]">
                      <Copy className="w-3 h-3" />
                      {copiedUrl === pairLink ? 'Copied!' : 'Copy Pair Link'}
                    </span>
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                  <label className="sm:col-span-7 space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)] flex items-center justify-between">
                      <span>Sync Server / Paste Pair Link</span>
                      <button
                        type="button"
                        disabled={scanningWifi}
                        onClick={handleFindPc}
                        className="text-[10px] font-bold text-[var(--title-green)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Radar className="w-3 h-3" />
                        {scanningWifi ? 'Scanning...' : 'Find PC'}
                      </button>
                    </span>
                    <input
                      type="text"
                      value={lanConfig.url}
                      onChange={(e) => handleSmartPairChange(e.target.value)}
                      placeholder="http://192.168.1.9:4173 or paste pair link"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
                    />
                  </label>

                  <label className="sm:col-span-3 space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Sync Code
                    </span>
                    <input
                      type="text"
                      value={lanConfig.code}
                      onChange={(e) =>
                        setLanConfigState((prev) => ({
                          ...prev,
                          code: e.target.value,
                        }))
                      }
                      placeholder="habit-sync"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px] font-semibold"
                    />
                  </label>

                  <label className="sm:col-span-2 space-y-1">
                    <span className="text-[10px] text-[var(--text-muted)] flex items-center gap-0.5">
                      <Lock className="w-2.5 h-2.5" /> PIN
                    </span>
                    <input
                      type="password"
                      maxLength={12}
                      value={lanConfig.pin}
                      onChange={(e) =>
                        setLanConfigState((prev) => ({
                          ...prev,
                          pin: e.target.value,
                        }))
                      }
                      placeholder="Opt."
                      className="w-full px-2 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={lanConfig.autoEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setLanConfigState((prev) => ({ ...prev, autoEnabled: checked }))
                        setLanSyncConfig(lanConfig.url, lanConfig.code, {
                          pin: lanConfig.pin,
                          autoEnabled: checked,
                        })
                      }}
                    />
                    Auto-sync changes
                  </label>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleLanSyncClick}
                    className="py-1.5 px-4 rounded-lg bg-[var(--title-green)] text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    {busy ? 'Syncing...' : 'Sync Now'}
                  </button>
                </div>

                {lanStatus && (
                  <div
                    className={`p-2 rounded-lg text-[11px] font-medium ${
                      lanStatus.ok
                        ? 'bg-[var(--badge-ontrack-bg)] text-[var(--badge-ontrack-text)]'
                        : 'bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)] space-y-1'
                    }`}
                  >
                    <div>{lanStatus.msg}</div>
                    {!lanStatus.ok && !isNative && (
                      <div className="text-[10px] opacity-85 font-mono">
                        If using Wi-Fi on Fedora/Linux PC, open port once:
                        <br />
                        sudo firewall-cmd --add-port=4173/tcp --permanent &amp;&amp; sudo firewall-cmd --reload
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Serverless Instant Transfer Token (Works on Public Static Sites & Offline!) */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3.5 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              Instant Snapshot Transfer (Works Anywhere / Static Hosting)
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Transfer and merge all Habits, Notes &amp; Focus sessions across any device using a single compact token—zero server or login required.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateToken}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-85"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--title-green)]" />
                Copy Sync Token
              </button>

              {portableToken && (
                <span className="px-2 py-1 rounded bg-[var(--bg-card)] border border-[var(--border-card)] text-[10px] font-mono max-w-[220px] truncate">
                  {portableToken}
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={pasteTokenInput}
                onChange={(e) => setPasteTokenInput(e.target.value)}
                placeholder="Paste HTPZ1:... sync token from another device"
                aria-label="Paste portable sync token"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[11px] font-mono"
              />
              <button
                type="button"
                disabled={busy || !pasteTokenInput.trim()}
                onClick={handleApplyToken}
                className="px-3 py-1.5 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                Merge
              </button>
            </div>

            {tokenStatus && (
              <div
                className={`text-[11px] font-semibold ${
                  tokenStatus.ok ? 'text-[var(--title-green)]' : 'text-rose-500'
                }`}
              >
                {tokenStatus.msg}
              </div>
            )}
          </div>

          {/* 3. Real-Time Google Cloud Sync (Firebase Authentication + Firestore) */}
          {syncMeta.user ? (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {syncMeta.user.picture ? (
                    <img
                      src={syncMeta.user.picture}
                      alt={syncMeta.user.name}
                      className="w-9 h-9 rounded-full border border-[var(--border-card)] shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[var(--header-strip)] flex items-center justify-center font-bold text-sm shrink-0">
                      {syncMeta.user.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate">
                      {syncMeta.user.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {syncMeta.user.email}
                    </div>
                    <div className="text-[10px] text-[var(--title-green)] flex items-center gap-1 mt-0.5 flex-wrap">
                      <CheckCircle2 className="w-3 h-3" />
                      <span className="capitalize">
                        {realtimeSyncState?.status === 'quota_exceeded'
                          ? 'Free Quota Limit (Offline Safe)'
                          : realtimeSyncState?.status ?? syncMeta.status}
                      </span>
                      {syncMeta.lastSyncedAt && (
                        <span>
                          · {new Date(syncMeta.lastSyncedAt).toLocaleTimeString()}
                        </span>
                      )}
                      {import.meta.env.DEV && realtimeSyncState && (
                        <span className="text-[9px] font-mono text-[var(--text-muted)]">
                          · R:{realtimeSyncState.reads} W:{realtimeSyncState.writes}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy || syncMeta.status === 'syncing'}
                    onClick={async () => {
                      setBusy(true)
                      try {
                        await onSyncNowGoogle()
                      } finally {
                        setBusy(false)
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--title-green)] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        syncMeta.status === 'syncing' ? 'animate-spin' : ''
                      }`}
                    />
                    Sync Now
                  </button>
                  <button
                    type="button"
                    onClick={onSignOutGoogle}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-card)] bg-[var(--bg-subtle)] flex items-center gap-1 cursor-pointer hover:text-rose-500"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
              </div>

              {(onOpenDeleteAccount || onOpenLegal) && (
                <div className="pt-2 border-t border-[var(--border-cell)] flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-2 text-[var(--text-muted)]">
                    {onOpenLegal && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenLegal('privacy')}
                          className="underline cursor-pointer"
                        >
                          Privacy Policy
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLegal('terms')}
                          className="underline cursor-pointer"
                        >
                          Terms
                        </button>
                      </>
                    )}
                  </div>
                  {onOpenDeleteAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenDeleteAccount()
                      }}
                      className="text-rose-600 dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                    >
                      Delete my account &amp; data
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : hasBuiltInFirebase ? (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold">Google Account Cloud Sync</div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  Real-time Firestore sync across Web, Android, and Desktop with one account.
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onOpenLoginModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenLoginModal()
                    }}
                    className="px-3 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] font-semibold text-xs cursor-pointer"
                  >
                    Account Login Screen
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGoogleSignInClick}
                  className="px-4 py-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] hover:bg-[var(--bg-input)] shadow-xs font-semibold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <GoogleMarkSvg className="w-4 h-4" />
                  <span>{busy ? 'Signing in...' : 'Sign in with Google'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
              <div className="text-[11px] font-bold flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Connect Firebase &amp; Google Sign-In
                </span>
                {onOpenLoginModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenLoginModal()
                    }}
                    className="text-[10px] underline cursor-pointer text-[var(--title-green)]"
                  >
                    Open Full Setup Login
                  </button>
                )}
              </div>
              <p className="text-[10px] text-[var(--text-muted)]">
                Paste your Firebase web config snippet below (or configure <code>.env</code> and rebuild) to activate Google Sign-In right away:
              </p>
              <textarea
                rows={3}
                value={configText}
                onChange={(e) => {
                  setConfigText(e.target.value)
                  setConfigError(null)
                  saveFirebaseConfigRaw(e.target.value)
                }}
                placeholder={`const firebaseConfig = { apiKey: "...", authDomain: "...", projectId: "...", appId: "..." };`}
                aria-label="Paste Firebase config snippet"
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] text-[10px] font-mono"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleSignInClick}
                className="px-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] font-semibold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <GoogleMarkSvg className="w-3.5 h-3.5" />
                <span>{busy ? 'Signing in...' : 'Save & Sign in with Google'}</span>
              </button>
            </div>
          )}

          {(configError || (syncMeta.status === 'error' && syncMeta.errorMessage)) && (
            <div className="px-2.5 py-2 rounded-lg bg-[var(--badge-behind-bg)] text-[var(--badge-behind-text)] text-[11px] flex items-center gap-1.5">
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
              <span>{configError || syncMeta.errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
