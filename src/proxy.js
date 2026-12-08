import { updateSession } from './utils/supabase/session'

export async function proxy(request) {
  return updateSession(request)
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/((?!_next/static|_next/image|[.]well-known/workflow/|upload-reminders-sw[.]js|manifest[.]webmanifest|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico)$).*)',
  ],
}
