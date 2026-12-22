import { headers } from 'next/headers'

/** The site's full address, used in links sent to clients. Server code only. */
export async function getAppUrl(): Promise<string> {
  let url = (process.env.NEXT_PUBLIC_APP_URL || '').trim()
  if (!url || url.includes('localhost')) {
    const request = await headers()
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
      || request.get('x-forwarded-host')
      || request.get('host')
    if (host) url = `${host.startsWith('localhost') ? 'http' : 'https'}://${host}`
  }
  if (url && !url.startsWith('http')) url = `https://${url}`
  return url.replace(/\/+$/, '')
}
