import { useState } from 'react'
import { Download } from 'lucide-react'
import type { Inscription } from '@/lib/memorial'

export function CertificateButton({ grave }: { grave: Inscription }) {
  const [state, setState] = useState<'ready' | 'working' | 'failed'>('ready')

  async function download() {
    setState('working')
    try {
      const { downloadDeathCertificate } = await import('@/lib/death-certificate')
      await downloadDeathCertificate(grave)
      setState('ready')
    } catch {
      setState('failed')
    }
  }

  return (
    <button type="button" className="pixel-btn secondary" disabled={state === 'working'} onClick={download}>
      <Download size={17} aria-hidden="true" />
      {state === 'working' ? 'Drawing certificate…' : state === 'failed' ? 'Download failed. Try again' : 'Download death certificate'}
    </button>
  )
}
