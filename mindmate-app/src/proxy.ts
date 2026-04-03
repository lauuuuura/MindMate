import { NextRequest, NextResponse } from 'next/server'

export function proxy(req: NextRequest) {
  // Skip origin check in local development
  const allowedOrigin = process.env.ALLOWED_ORIGIN
  if (allowedOrigin) {
    const origin = req.headers.get('origin')
    if (origin && !origin.includes(allowedOrigin)) {
      return new Response('Forbidden', { status: 403 })
    }
  }

  return NextResponse.next()
}

export const config = { matcher: '/api/:path*' }
