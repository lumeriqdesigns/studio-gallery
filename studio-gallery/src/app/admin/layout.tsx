import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import {
  LayoutDashboard,
  Images,
  Calendar,
  FileText,
  Users,
  ShoppingBag,
  Palette,
  Aperture,
  ChevronRight,
} from 'lucide-react'
import { SignOutButton } from '@/components/SignOutButton'
import { DarkModeToggle } from '@/components/theme/DarkModeToggle'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const navItems = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/galleries', label: 'Galleries', icon: Images },
    { href: '/admin/bookings', label: 'Bookings', icon: Calendar },
    { href: '/admin/invoices', label: 'Invoices', icon: FileText },
    { href: '/admin/orders', label: 'Orders', icon: ShoppingBag },
    { href: '/admin/clients', label: 'Clients', icon: Users },
    { href: '/admin/settings', label: 'Appearance', icon: Palette },
  ]

  return (
    <div className="min-h-screen bg-[var(--ivory)] admin-shell flex">
      <aside className="admin-sidebar hidden md:flex w-64 flex-col fixed inset-y-0 border-r border-white/5">
        <div className="flex items-center gap-3 px-5 h-[5.25rem] border-b border-white/10">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--champagne)]/40 bg-white/5 text-[var(--champagne)] shadow-inner">
            <Aperture className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <span className="block font-display text-xl tracking-wide text-[var(--ivory)]">Lumeriq</span>
            <span className="mt-0.5 block text-[0.55rem] uppercase tracking-[.22em] text-white/40">Visuals · Studio</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-6 space-y-1.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="admin-nav-link group flex items-center gap-3 px-3.5 py-3 rounded-xl text-[0.82rem] text-white/60 hover:bg-white/[.07] hover:text-white transition"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[.045] text-white/55 transition group-hover:bg-[var(--champagne)]/15 group-hover:text-[var(--champagne-light)]"><item.icon className="w-4 h-4 shrink-0" /></span>
              <span className="flex-1">{item.label}</span>
              <ChevronRight className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-60" />
            </Link>
          ))}
        </nav>

        <div className="px-3 py-4 border-t border-white/10">
          <div className="px-3 py-2 mb-2 flex items-center justify-between gap-2">
            <p className="text-[0.65rem] tracking-wide text-[var(--stone)] truncate min-w-0">
              {user.email}
            </p>
            <DarkModeToggle compact className="shrink-0" />
          </div>
          <SignOutButton />
        </div>
      </aside>

      <div className="admin-mobile-header md:hidden fixed top-0 inset-x-0 h-14 flex items-center justify-between px-4 z-30">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--champagne)]/40 bg-white/5 text-[var(--champagne)]"><Aperture className="h-4 w-4" /></div>
          <span className="font-display text-lg text-[var(--ivory)]">Lumeriq Visuals</span>
        </div>
        <div className="flex items-center gap-1">
          <DarkModeToggle compact />
          <SignOutButton compact />
        </div>
      </div>

      <div className="admin-mobile-nav md:hidden fixed top-14 inset-x-0 z-20 overflow-x-auto">
        <nav className="flex min-w-max gap-1 px-3 py-2">
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs text-white/70 hover:bg-white/10 hover:text-white transition">
              <item.icon className="h-3.5 w-3.5" />{item.label}
            </Link>
          ))}
        </nav>
      </div>

      <main className="admin-main flex-1 md:ml-64 pt-[6.75rem] md:pt-0 min-h-screen min-w-0">
        <div className="admin-content p-4 sm:p-6 lg:p-9 max-w-[1500px] mx-auto">{children}</div>
      </main>
    </div>
  )
}
