import { NextResponse } from 'next/server';
import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: Request) {
  try {
    const { targetUserIds, title, body } = await req.json();

    if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
      return NextResponse.json({ ok: false, error: 'Missing VAPID keys' }, { status: 400 });
    }

    webpush.setVapidDetails(
      'mailto:family@midgleyhub.local',
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: profiles } = await supabase
      .from('app_profiles')
      .select('id, push_subscription')
      .in('id', targetUserIds || []);

    const results = await Promise.allSettled(
      (profiles || [])
        .filter((p) => p.push_subscription)
        .map((p) =>
          webpush.sendNotification(p.push_subscription, JSON.stringify({ title, body }))
        )
    );

    return NextResponse.json({ ok: true, sent: results.length });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
