import { NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { resolveMemberContext } from '@/lib/data/members'
import { postToCircle, getCirclePosts } from '@/lib/data/circles'
import { scanForFraudPatterns } from '@/lib/fraud/detect'

export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
  const { searchParams } = new URL(request.url)
  const circleId = searchParams.get('circleId')
  if (!circleId) return NextResponse.json({ error: 'circleId required' }, { status: 400 })
  const posts = await getCirclePosts(circleId)
  return NextResponse.json({ posts })
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  const { memberId } = await resolveMemberContext(user.id)
  if (!memberId) return NextResponse.json({ error: 'No member linked' }, { status: 403 })
  const { circleId, content } = await request.json()
  if (!circleId || !content?.trim()) return NextResponse.json({ error: 'circleId and content required' }, { status: 400 })
  const fraudMatches = scanForFraudPatterns(content.trim())
  if (fraudMatches.length > 0) {
    try {
      const { createFraudFlag } = await import('@/lib/fraud/flagService')
      for (const match of fraudMatches) {
        await createFraudFlag({ memberId, source: 'community_post', sourceId: circleId, match })
      }
    } catch (e) { console.error('[circles/posts] fraud flag failed', e) }
  }
  if (fraudMatches.length > 0) return NextResponse.json(
    { error: 'Your post could not be submitted. It may contain content that looks like a scam or fraud attempt.' },
    { status: 422 }
  )
  const post = await postToCircle(memberId, circleId, content.trim())
  if (!post) return NextResponse.json({ error: 'Failed to post' }, { status: 500 })
  return NextResponse.json({ post })
}
