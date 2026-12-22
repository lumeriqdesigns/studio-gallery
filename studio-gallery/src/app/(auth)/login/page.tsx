'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, ArrowUpRight, Aperture, Check, Eye, EyeOff, Loader2, ShieldCheck, Sparkles } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const searchParams = useSearchParams()
  const requestedRedirect = searchParams.get('redirect') || '/admin'
  const redirect = requestedRedirect.startsWith('/') && !requestedRedirect.startsWith('//') && !requestedRedirect.startsWith('/\\') && !requestedRedirect.includes('\\') ? requestedRedirect : '/admin'
  const authError = searchParams.get('error')

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }
    router.push(redirect)
    router.refresh()
  }

  return (
    <main className="auth-page min-h-screen p-3 sm:p-5 lg:p-8">
      <div className="auth-frame mx-auto grid min-h-[calc(100vh-2rem)] max-w-7xl overflow-hidden rounded-[2rem] lg:grid-cols-[1.08fr_.92fr]">
        <section className="auth-visual-panel relative hidden min-h-[720px] flex-col justify-between overflow-hidden p-10 text-white lg:flex xl:p-14">
          <div className="auth-orb auth-orb-one" />
          <div className="auth-orb auth-orb-two" />
          <div className="relative z-10 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-white/10 backdrop-blur-xl"><Aperture className="h-5 w-5 text-[var(--champagne-light)]" /></span>
            <div>
              <p className="font-display text-2xl leading-none">Lumeriq Visuals</p>
              <p className="mt-1 text-[0.58rem] uppercase tracking-[0.24em] text-white/50">Studio management</p>
            </div>
          </div>

          <div className="relative z-10 max-w-xl">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[0.62rem] uppercase tracking-[0.18em] text-white/75 backdrop-blur-xl"><Sparkles className="h-3.5 w-3.5 text-[var(--champagne-light)]" /> Your creative workspace</p>
            <h1 className="font-display text-5xl leading-[1.02] tracking-tight xl:text-6xl">Beautiful stories.<br /><span className="text-[var(--champagne-light)]">Seamless delivery.</span></h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/65">A considered space to organise your clients, curate galleries, and turn every session into an effortless experience.</p>

            <div className="auth-bento mt-10 grid grid-cols-2 gap-3">
              <div className="auth-glass-card col-span-2 flex items-center justify-between p-5">
                <div><p className="text-[0.6rem] uppercase tracking-[0.16em] text-white/45">The studio overview</p><p className="mt-1 font-display text-2xl">Everything in focus.</p></div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--champagne)] text-[var(--ink)]"><Aperture className="h-6 w-6" /></div>
              </div>
              <div className="auth-glass-card p-4"><p className="text-[0.6rem] uppercase tracking-[0.14em] text-white/45">Client galleries</p><p className="mt-2 font-display text-2xl">Curated</p><p className="mt-1 text-xs text-white/55">Private proofing links</p></div>
              <div className="auth-glass-card p-4"><p className="text-[0.6rem] uppercase tracking-[0.14em] text-white/45">Photo selections</p><p className="mt-2 font-display text-2xl">Organised</p><p className="mt-1 text-xs text-white/55">From choice to delivery</p></div>
            </div>
          </div>

          <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-[0.62rem] uppercase tracking-[0.16em] text-white/40"><span>Designed for the art of photography</span><span>01 / Studio</span></div>
        </section>

        <section className="auth-form-panel flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-16">
          <div className="w-full max-w-md">
            <Link href="/" className="mb-12 inline-flex items-center gap-2.5 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-white/70 text-[var(--champagne)]"><Aperture className="h-4 w-4" /></span>
              <span className="font-display text-xl text-[var(--ink)]">Lumeriq Visuals</span>
            </Link>
            <div className="mb-9">
              <p className="eyebrow mb-3">Secure studio access</p>
              <h2 className="font-display text-4xl text-[var(--ink)] sm:text-5xl">Welcome back.</h2>
              <p className="mt-3 text-sm leading-6 text-neutral-500">Sign in to continue managing your photography business.</p>
            </div>

            <div className="auth-login-card glass-panel rounded-3xl p-6 sm:p-8">
              {(error || authError) && <div role="alert" className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 p-4 text-sm text-red-700"><AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><span>{error || 'Authentication failed. Please try again.'}</span></div>}
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label htmlFor="email" className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-neutral-600">Email address</label>
                  <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" className="auth-input" placeholder="you@studio.com" />
                </div>
                <div>
                  <label htmlFor="password" className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-neutral-600">Password</label>
                  <div className="relative">
                    <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" className="auth-input pr-12" placeholder="Enter your password" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-3 flex items-center text-neutral-400 transition hover:text-neutral-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                  </div>
                </div>
                <button type="submit" disabled={loading} className="auth-submit group mt-2 flex w-full items-center justify-center gap-2 rounded-full px-5 py-4 text-xs font-semibold uppercase tracking-[0.15em] transition disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : <>Enter your studio <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></>}
                </button>
              </form>
              <div className="mt-6 flex items-center justify-center gap-2 border-t border-neutral-200/70 pt-5 text-xs text-neutral-500"><ShieldCheck className="h-4 w-4 text-emerald-700" /> Secure access for authorised studio members</div>
            </div>

            <div className="mt-8 flex items-center justify-between gap-3 text-[0.62rem] uppercase tracking-[0.12em] text-neutral-400"><span>© {new Date().getFullYear()} Lumeriq Visuals</span><span className="inline-flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[var(--champagne)]" /> Private workspace</span></div>
          </div>
        </section>
      </div>
    </main>
  )
}
