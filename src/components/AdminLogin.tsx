import { useState } from 'react'
import { startAuthentication, startRegistration } from '@simplewebauthn/browser'

type Action = 'options' | 'verify' | 'logout' | 'status'
export function adminRequest(action: 'status'): Promise<{ enrolled: boolean, authenticated: boolean }>
export function adminRequest(action: 'options', enroll: true): Promise<Parameters<typeof startRegistration>[0]['optionsJSON']>
export function adminRequest(action: 'options', enroll: false): Promise<Parameters<typeof startAuthentication>[0]['optionsJSON']>
export function adminRequest(action: 'verify' | 'logout', enroll?: boolean, response?: unknown): Promise<unknown>
export async function adminRequest(action: Action, enroll = false, response?: unknown): Promise<unknown> {
  const result = await fetch(enroll ? '/admin/enroll' : '/admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, response }),
    redirect: 'error',
  })
  const data = await result.json()
  if (!result.ok) throw new Error((data as { error?: string }).error || 'Could not verify access.')
  return data
}

export function AdminLogin({ mode, message }: {
  mode: 'check' | 'setup' | 'enroll' | 'login'
  message?: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const enroll = mode === 'enroll'

  async function signIn() {
    setError('')
    setBusy(true)
    try {
      const response = enroll
        ? await startRegistration({ optionsJSON: await adminRequest('options', true) })
        : await startAuthentication({ optionsJSON: await adminRequest('options', false) })
      await adminRequest('verify', enroll, response)
      window.location.replace('/admin')
    } catch (err) {
      setError(err instanceof DOMException
        ? 'Passkey prompt cancelled or unavailable. Try again.'
        : err instanceof Error && !(err instanceof TypeError)
          ? err.message : 'Could not verify access. Refresh and try again.')
      setBusy(false)
    }
  }

  return (
    <section className="max-w-md mx-auto px-4 py-20 text-center space-y-6">
      <h1 className="text-xl glow-text">UNDERTAKER ACCESS</h1>
      {mode === 'check' ? <p role="status">Checking access…</p> : mode === 'setup' ? (
        <>
          <p className="readable-sm">Verify the owner’s email to set up the first passkey.</p>
          <a className="pixel-btn w-full readable-sm" href="/admin/enroll">Verify email</a>
        </>
      ) : (
        <>
          <p className="readable-sm">{enroll
            ? 'Save this passkey somewhere you can access on your other devices. It’s the only key to the crypt.'
            : 'Use your passkey to review burials.'}</p>
          <button type="button" onClick={signIn} disabled={busy} className="pixel-btn w-full readable-sm disabled:opacity-50">
            {busy ? 'Verifying…' : enroll ? 'Create passkey' : 'Sign in with passkey'}
          </button>
          {enroll && <a className="block readable-sm underline" href="/admin">Back to sign in</a>}
        </>
      )}
      {(error || message) && <p role="alert" className="text-[var(--grave-red)] readable-sm">{error || message}</p>}
    </section>
  )
}
