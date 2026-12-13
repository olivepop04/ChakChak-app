/**
 * Supabase 일시정지 막기 — Vercel Cron 이 하루 한 번 부릅니다 (vercel.json 의 crons).
 *
 * 무료 플랜은 7일 동안 DB 요청이 없으면 프로젝트를 멈춥니다.
 * 여기서 아주 가벼운 조회를 한 번 보내 「쓰고 있다」 로 남깁니다.
 *
 * 화면이 쓰는 데이터가 아니라 DB 를 깨우기만 하는 요청이라
 * lib/queries/ 를 거치지 않고 여기서 바로 조회합니다.
 *
 * Vercel Cron 은 `Authorization: Bearer <CRON_SECRET>` 를 붙여 보냅니다.
 * 그 값이 맞을 때만 받습니다 — 아무나 이 주소를 두드리지 못하게.
 */
import { createClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { ok: false, message: 'CRON_SECRET 환경변수가 없습니다. Vercel Settings → Environment Variables 에 넣고 Redeploy 하세요.' },
      { status: 500 },
    );
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, message: '권한이 없습니다.' }, { status: 401 });
  }

  // 로그인 쿠키가 필요 없는 요청이라 anon 키로 된 평범한 클라이언트를 씁니다.
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );

  // 공개된 액션 1행만 — 결과가 비어도 DB 요청은 한 번 간 것이라 충분합니다.
  const { error } = await supabase.from('actions').select('id').limit(1);
  if (error) {
    // 이미 일시정지됐거나 키가 틀린 경우. Vercel 로그에 남도록 500 으로 돌려줍니다.
    return NextResponse.json(
      { ok: false, message: `Supabase 조회 실패: ${error.message} — 대시보드에서 프로젝트가 멈췄는지(Restore) 확인하세요.` },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
