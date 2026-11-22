import { useEffect, useState } from 'react'

export default function App() {
  const [apiStatus, setApiStatus] = useState('checking')
  useEffect(() => {
    fetch('/api/v1/health').then(r => r.json()).then(d => setApiStatus(d.status)).catch(() => setApiStatus('offline'))
  }, [])
  return <main style={{ maxWidth: 900, margin: '4rem auto', padding: '0 1.5rem', fontFamily: 'system-ui' }}>
    <p style={{ color: '#64748b', fontWeight: 600 }}>HOMINGO HACK DAYS · LLM APPS</p>
    <h1>SchemeGuide</h1>
    <p>Scholarship eligibility, explained with official evidence.</p>
    <p>Backend status: <strong>{apiStatus}</strong></p>
    <p>Starter UI — build the bilingual chat, profile panel, verdict cards and evidence viewer here.</p>
  </main>
}
