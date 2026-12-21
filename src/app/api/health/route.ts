import { prisma } from '@/lib/prisma'
import { NextResponse } from 'next/server'

// Sin esto Next lo prerenderiza en el build y nunca consulta la base
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.quinta.findFirst()
    return NextResponse.json({ status: 'ok', timestamp: new Date().toISOString() })
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 500 })
  }
}
