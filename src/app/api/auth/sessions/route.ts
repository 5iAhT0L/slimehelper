import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get('userId')
    if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

    const admin = supabaseAdmin()
    if (!admin) return NextResponse.json({ error: 'Database not configured' }, { status: 503 })

    const { data, error } = await admin
      .from('chat_sessions')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(50)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ sessions: data })
  } catch (err: any) {
    console.error('GET /api/auth/sessions error:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to fetch sessions' },
      { status: 500 }
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userId, level } = body
    if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 })

    const admin = supabaseAdmin()
    if (!admin) return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
    const { error: userError } = await admin
      .from('users')
      .upsert({ id: userId }, { onConflict: 'id', ignoreDuplicates: true })

    if (userError) {
      return NextResponse.json({ error: userError.message }, { status: 500 })
    }

    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2)}`

    const { data, error } = await admin
      .from('chat_sessions')
      .insert({
        id: sessionId,
        user_id: userId,
        title: 'New Chat',
        level: level || 'auto',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ session: data })
  } catch (err: any) {
    console.error('POST /api/auth/sessions error:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to create session' },
      { status: 500 }
    )
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const sessionId = searchParams.get('sessionId')
    if (!sessionId) return NextResponse.json({ error: 'Missing sessionId' }, { status: 400 })

    const admin = supabaseAdmin()
    if (!admin) return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
    const { error: msgError } = await admin.from('messages').delete().eq('session_id', sessionId)
    if (msgError) return NextResponse.json({ error: msgError.message }, { status: 500 })

    const { error } = await admin.from('chat_sessions').delete().eq('id', sessionId)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('DELETE /api/auth/sessions error:', err)
    return NextResponse.json(
      { error: err?.message || 'Failed to delete session' },
      { status: 500 }
    )
  }
}
