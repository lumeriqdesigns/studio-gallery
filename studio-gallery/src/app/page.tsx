import Link from 'next/link'
import { Aperture, ArrowUpRight, Images, ShieldCheck, Sparkles } from 'lucide-react'

export default function HomePage() {
  return (
    <div className="studio-home min-h-screen surface-ink relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: 'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(196,165,116,0.25), transparent 55%)' }} />
      <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[120%] h-1/2 opacity-30" style={{ background: 'radial-gradient(ellipse at center, rgba(196,165,116,0.12), transparent 70%)' }} />

      <div className="relative z-10 min-h-screen flex flex-col">
        <header className="flex items-center justify-between px-5 sm:px-10 h-[4.5rem] border-b border-white/10 backdrop-blur-xl bg-white/[.025]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--champagne)]/40 bg-white/5 text-[var(--champagne)]"><Aperture className="h-4 w-4" /></div>
            <div>
              <span className="block font-display text-lg tracking-wide text-[var(--ivory)]">Lumeriq Visuals</span>
              <span className="block text-[.52rem] uppercase tracking-[.22em] text-white/40">Photography studio</span>
            </div>
          </div>
          <Link href="/login" className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2.5 text-[.62rem] tracking-[.15em] uppercase text-[var(--stone-light)] hover:border-[var(--champagne)]/50 hover:text-[var(--champagne-light)] transition">Studio login <ArrowUpRight className="h-3.5 w-3.5" /></Link>
        </header>

        <main className="mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-5 py-12 sm:px-10 lg:grid-cols-[1.02fr_.98fr] lg:gap-14 lg:py-16">
          <section className="max-w-2xl">
            <p className="eyebrow mb-6 inline-flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" /> Ilorin · Kwara State</p>
            <h1 className="font-display text-5xl leading-[.98] tracking-tight text-[var(--ivory)] sm:text-6xl lg:text-7xl">Visuals that <span className="italic text-[var(--champagne-light)]">stay</span> with you.</h1>
            <div className="hairline my-8 w-24" />
            <p className="mb-9 max-w-lg text-base font-light leading-8 text-[var(--stone-light)] sm:text-lg">Thoughtful photography, private client galleries, and a seamless way to choose and receive the moments that matter.</p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link href="/book" className="btn-primary">Book a session <ArrowUpRight className="h-4 w-4" /></Link>
              <Link href="/login" className="btn-ghost text-[var(--ivory)]">Photographer login</Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-[.62rem] uppercase tracking-[.15em] text-white/40">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[var(--champagne)]" /> Private proofing</span>
              <span className="inline-flex items-center gap-2"><Images className="h-4 w-4 text-[var(--champagne)]" /> Curated galleries</span>
            </div>
          </section>

          <section aria-label="Studio experience" className="home-bento grid grid-cols-2 gap-3 sm:gap-4">
            <div className="home-bento-feature col-span-2 relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[1.7rem] border border-white/15 p-6 sm:min-h-[270px] sm:p-8">
              <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border border-[var(--champagne)]/20 shadow-[0_0_0_28px_rgba(196,165,116,.035),0_0_0_60px_rgba(196,165,116,.025)]" />
              <div className="relative flex items-center justify-between"><span className="text-[.58rem] uppercase tracking-[.2em] text-white/45">The studio experience</span><Aperture className="h-5 w-5 text-[var(--champagne-light)]" /></div>
              <div className="relative"><p className="font-display text-3xl leading-tight text-white sm:text-4xl">Every frame.<br /><span className="italic text-[var(--champagne-light)]">Considered.</span></p><p className="mt-3 max-w-xs text-xs leading-6 text-white/50">A calm, personal space from your first enquiry to final image delivery.</p></div>
            </div>
            <div className="home-bento-tile min-h-[150px] rounded-[1.45rem] border border-white/10 p-5 sm:min-h-[175px] sm:p-6"><div className="mb-7 flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[var(--champagne-light)]"><Images className="h-4 w-4" /></div><p className="font-display text-xl text-white sm:text-2xl">Your gallery</p><p className="mt-1 text-xs leading-5 text-white/45">A private place to view and select.</p></div>
            <div className="home-bento-tile home-bento-accent min-h-[150px] rounded-[1.45rem] border border-[var(--champagne)]/20 p-5 sm:min-h-[175px] sm:p-6"><div className="mb-7 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--champagne)]/15 text-[var(--champagne-light)]"><ShieldCheck className="h-4 w-4" /></div><p className="font-display text-xl text-white sm:text-2xl">Your moments</p><p className="mt-1 text-xs leading-5 text-white/50">Protected previews and considered delivery.</p></div>
          </section>
        </main>

        <footer className="flex flex-col gap-2 border-t border-white/10 px-6 py-5 text-center text-[.58rem] uppercase tracking-[.16em] text-[var(--stone)] sm:flex-row sm:items-center sm:justify-between sm:px-10"><span>© {new Date().getFullYear()} Lumeriq Visuals</span><span>Designed for the art of photography</span></footer>
      </div>
    </div>
  )
}
