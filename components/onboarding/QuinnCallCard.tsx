'use client'
import { useEffect, useRef, useState } from 'react'

type CallState = 'waiting' | 'connecting' | 'active' | 'ended' | 'error'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = any

const card = { backgroundColor: 'var(--color-warm-white)', borderRadius: 'var(--radius-xl)', boxShadow: 'var(--shadow-md)', padding: '20px 24px', marginBottom: '24px', textAlign: 'center' as const }
const h = { fontFamily: 'var(--font-display)', fontSize: '22px', color: 'var(--color-navy)', margin: '0 0 6px' }
const p = { fontFamily: 'var(--font-body)', fontSize: '14px', color: 'var(--color-text-secondary)', margin: '0 0 14px' }
const btn = { fontFamily: 'var(--font-body)', fontSize: '14px', fontWeight: 600, color: '#fff', background: 'var(--color-navy)', border: 'none', borderRadius: 'var(--radius-md)', padding: '10px 20px', cursor: 'pointer' }
const link = { fontFamily: 'var(--font-body)', fontSize: '13px', color: 'var(--color-text-secondary)', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline', marginTop: '10px' }

export default function QuinnCallCard({ sessionId, sessionError, onBack }: {
  sessionId: string | null
  sessionError: string | null
  onBack: () => void
}) {
  const [state, setState] = useState<CallState>('waiting')
  const [msg, setMsg] = useState<string | null>(null)
  const clientRef = useRef<Client>(null)
  const startedRef = useRef(false)

  async function start(id: string) {
    setState('connecting')
    setMsg(null)
    try {
      const res = await fetch('/api/retell/tools/web-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent: 'quinn', dynamic_variables: { call_context: 'onboarding', session_id: id } }),
      })
      if (!res.ok) throw new Error('Could not reach Quinn right now.')
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const call = (await res.json()) as any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mod: any = await import('retell-client-js-sdk')
      const RWC = mod.RetellWebClient ?? mod.default ?? mod
      const client = new RWC()
      clientRef.current = client
      client.on('call_started', () => setState('active'))
      client.on('call_ended', () => { setState('ended'); window.dispatchEvent(new Event('quinn-call-ended')) })
      client.on('error', (err: unknown) => {
        console.error('[QuinnCallCard]', err)
        setState('error')
        setMsg('The call had a problem. You can type your answers below.')
      })
      await client.startCall({ accessToken: call.access_token, callId: call.call_id, transport: call.transport, iceServers: call.ice_servers, sampleRate: 16000 })
    } catch (err) {
      setState('error')
      setMsg(err instanceof Error ? err.message : 'Unable to start the call.')
    }
  }

  useEffect(() => {
    if (!sessionId || startedRef.current) return
    startedRef.current = true
    void start(sessionId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  useEffect(() => () => { try { clientRef.current?.stopCall() } catch { /* ignore */ } }, [])

  if (sessionError) {
    return (
      <div style={card}>
        <h2 style={h}>Quinn isn&apos;t available right now</h2>
        <p style={p}>No problem. Fill in the form below instead.</p>
        <button style={btn} onClick={onBack}>Choose another way</button>
      </div>
    )
  }

  return (
    <div style={card}>
      {(state === 'waiting' || state === 'connecting') && (
        <>
          <h2 style={h}>Connecting to Quinn…</h2>
          <p style={p}>Please allow your microphone when asked.</p>
        </>
      )}
      {state === 'active' && (
        <>
          <h2 style={h}>Talking with Quinn</h2>
          <p style={p}>Speak naturally. Your answers appear in the form below, and you can type or correct anything at any time.</p>
          <button style={{ ...btn, background: '#c0392b' }} onClick={() => { clientRef.current?.stopCall(); setState('ended') }}>End call</button>
        </>
      )}
      {state === 'ended' && (
        <>
          <h2 style={h}>Call ended</h2>
          <p style={p}>Please check your answers below, then continue.</p>
        </>
      )}
      {state === 'error' && (
        <>
          <h2 style={h}>Couldn&apos;t connect</h2>
          <p style={p}>{msg ?? 'Something went wrong.'}</p>
          <button style={btn} onClick={() => { if (sessionId) { startedRef.current = true; void start(sessionId) } }}>Try again</button>
        </>
      )}
      <div><button style={link} onClick={onBack}>Fill in by typing instead</button></div>
      <p style={{ ...p, fontSize: 13, margin: '12px 0 0' }}>Prefer to talk to a person? Call <strong>(650) 760-9680</strong></p>
    </div>
  )
}
