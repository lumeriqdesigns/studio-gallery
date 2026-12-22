import { createClient } from '@/lib/supabase/server'
import { Images, Calendar, FileText, Users, ShoppingBag } from 'lucide-react'
import Link from 'next/link'

export default async function AdminDashboard() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const [
    { count: galleriesCount },
    { count: bookingsCount },
    { count: invoicesCount },
    { count: ordersCount },
    { count: clientsCount },
  ] = await Promise.all([
    supabase.from('galleries').select('*', { count: 'exact', head: true }),
    supabase.from('bookings').select('*', { count: 'exact', head: true }),
    supabase.from('invoices').select('*', { count: 'exact', head: true }),
    supabase.from('orders').select('*', { count: 'exact', head: true }),
    supabase.from('clients').select('*', { count: 'exact', head: true }),
  ])

  const stats = [
    {
      label: 'Galleries',
      value: String(galleriesCount ?? 0),
      href: '/admin/galleries',
      icon: Images,
      description: 'Client photo galleries',
    },
    {
      label: 'Bookings',
      value: String(bookingsCount ?? 0),
      href: '/admin/bookings',
      icon: Calendar,
      description: 'Upcoming sessions',
    },
    {
      label: 'Invoices',
      value: String(invoicesCount ?? 0),
      href: '/admin/invoices',
      icon: FileText,
      description: 'Open & paid invoices',
    },
    {
      label: 'Orders',
      value: String(ordersCount ?? 0),
      href: '/admin/orders',
      icon: ShoppingBag,
      description: 'Print & digital sales',
    },
    {
      label: 'Clients',
      value: String(clientsCount ?? 0),
      href: '/admin/clients',
      icon: Users,
      description: 'CRM & notes',
    },
  ]

  return (
    <div>
      <div className="mb-8 rounded-3xl border border-white/70 bg-white/55 p-6 sm:p-8 shadow-sm backdrop-blur-xl">
        <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
          Dashboard
        </h1>
        <p className="text-neutral-500 mt-1 text-sm">
          Welcome back{user?.email ? `, ${user.email.split('@')[0]}` : ''}.
          Manage your photography business.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        {stats.map((stat) => (
          <Link
            key={stat.href}
            href={stat.href}
            className={`group bg-white rounded-2xl border border-neutral-200 p-5 hover:-translate-y-0.5 hover:border-[var(--champagne)]/50 hover:shadow-lg transition duration-300 ${stat.href === '/admin/galleries' ? 'sm:col-span-2 xl:col-span-3' : 'xl:col-span-1'}`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-neutral-500">{stat.label}</p>
                <p className="text-3xl font-semibold text-neutral-900 mt-1 tracking-tight">
                  {stat.value}
                </p>
                <p className="text-xs text-neutral-400 mt-2">
                  {stat.description}
                </p>
              </div>
              <div className="w-10 h-10 rounded-lg bg-neutral-100 text-neutral-500 flex items-center justify-center group-hover:bg-neutral-900 group-hover:text-white transition">
                <stat.icon className="w-5 h-5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
