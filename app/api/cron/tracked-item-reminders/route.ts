import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { ITEM_TYPE_DEFAULTS } from '@/lib/data/tracked-items-types'
import { runGraceCalls } from '@/lib/voice/outboundTriggers'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret) {
    const auth = req.headers.get('authorization')
    if (auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: 'Server misconfiguration' }, { status: 500 })
  }

  const admin = createAdminClient()
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabaseAdmin = admin as any
  const today = new Date()
  today.setUTCHours(0, 0, 0, 0)
  const todayStr = today.toISOString().slice(0, 10)

  const results = { reminded: 0, skipped: 0, errors: 0 }

  // Fetch all active tracked items
  const { data: items, error: fetchErr } = await supabaseAdmin
    .from('tracked_items')
    .select('*')
    .eq('status', 'active')
    .order('expiration_or_appointment_date', { ascending: true })

  if (fetchErr) {
    console.error('[tracked-item-reminders] DB error:', fetchErr)
    return NextResponse.json({ error: fetchErr.message }, { status: 500 })
  }

  for (const item of (items ?? [])) {
    try {
      const expiryDate = new Date(item.expiration_or_appointment_date)
      expiryDate.setUTCHours(0, 0, 0, 0)
      const reminderDate = new Date(expiryDate)
      reminderDate.setDate(reminderDate.getDate() - item.reminder_lead_days)

      // Only remind if today >= reminderDate
      if (today < reminderDate) { results.skipped++; continue }

      // Past due: roll recurring items to their next date, otherwise stop reminding
      if (expiryDate < today) {
        const cycle = Number(item.recurrence_cycle_days) || 0
        if (item.is_recurring && cycle > 0) {
          const next = new Date(expiryDate)
          while (next < today) next.setUTCDate(next.getUTCDate() + cycle)
          await supabaseAdmin.from('tracked_items')
            .update({ expiration_or_appointment_date: next.toISOString().slice(0, 10), last_reminded_at: null })
            .eq('id', item.id)
        }
        results.skipped++; continue
      }

      // Don't re-remind if already reminded today
      if (item.last_reminded_at) {
        const lr = new Date(item.last_reminded_at)
        if (lr.toISOString().slice(0, 10) === todayStr) { results.skipped++; continue }
      }

      // Don't remind if snoozed
      if (item.snoozed_until && new Date(item.snoozed_until) > today) { results.skipped++; continue }

      const daysUntil = Math.round((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
      const defaults = ITEM_TYPE_DEFAULTS[item.item_type as keyof typeof ITEM_TYPE_DEFAULTS]
      const emoji = defaults?.emoji ?? '📅'
      const typeLabel = defaults?.label ?? item.item_type

      const isAppointment = item.category === 'appointment'
      const urgencyPrefix = daysUntil <= 0 ? 'Today: ' : daysUntil === 1 ? 'Tomorrow: ' : ''
      const countdownText = daysUntil <= 0
        ? 'today'
        : daysUntil === 1 ? 'tomorrow'
        : `in ${daysUntil} day${daysUntil !== 1 ? 's' : ''}`

      const notifTitle = isAppointment
        ? `${urgencyPrefix}${emoji} ${item.item_name} is ${countdownText}`
        : `${urgencyPrefix}${emoji} ${item.item_name} renews ${countdownText}`
      const notifBody = isAppointment
        ? `Reminder: your appointment "${item.item_name}" is on ${item.expiration_or_appointment_date}.`
        : `Your ${typeLabel.toLowerCase()} "${item.item_name}" expires on ${item.expiration_or_appointment_date}.`

      // Queue email reminders (the notification drain sends them): the member, plus family who asked for due-date alerts
      const { data: fms } = await supabaseAdmin
        .from('family_members')
        .select('email, phone, sms_opted_in, relationship, notify_tracked_item_due')
        .eq('member_id', item.member_id)
      const emails = new Set<string>()
      for (const fm of (fms ?? [])) {
        const e = String(fm.email ?? '').trim().toLowerCase()
        if (e && (fm.relationship === 'self' || fm.notify_tracked_item_due === true)) emails.add(e)
      }
      if (emails.size === 0) console.warn(`[tracked-item-reminders] no email address for member ${item.member_id}`)
      for (const e of emails) {
        const { error: qErr } = await supabaseAdmin.from('notification_queue').insert({
          member_id: item.member_id,
          channel: 'email',
          email: e,
          subject: `ThriveAtHome reminder: ${item.item_name} ${isAppointment ? 'is' : 'renews'} ${countdownText}`,
          message: `${notifBody}\n\nSee all your important dates: https://www.thriveathome.app/dashboard/important-dates\n\nThe ThriveAtHome team`,
          scheduled_at: new Date().toISOString(),
          status: 'pending',
          metadata: { source: 'tracked_item', item_id: item.id },
        })
        if (qErr) { console.error('[tracked-item-reminders] queue insert failed:', qErr.message); results.errors++ }
      }

      // Text reminders: only people who opted in, and only when SMS_ENABLED=true (set it after Twilio approves)
      if (process.env.SMS_ENABLED === 'true') {
        const phones = new Set<string>()
        for (const fm of (fms ?? [])) {
          const ph = String(fm.phone ?? '').trim()
          if (ph && fm.sms_opted_in === true && (fm.relationship === 'self' || fm.notify_tracked_item_due === true)) phones.add(ph)
        }
        const smsText = `ThriveAtHome reminder: ${String(item.item_name).slice(0, 60)} ${isAppointment ? 'is' : 'renews'} ${countdownText}. Reply STOP to opt out.`
        for (const ph of phones) {
          const { error: sErr } = await supabaseAdmin.from('notification_queue').insert({
            member_id: item.member_id,
            channel: 'sms',
            phone: ph,
            message: smsText,
            scheduled_at: new Date().toISOString(),
            status: 'pending',
            metadata: { source: 'tracked_item', item_id: item.id },
          })
          if (sErr) { console.error('[tracked-item-reminders] sms queue insert failed:', sErr.message); results.errors++ }
        }
      }

      // One in-app notice
      try {
        await (admin as any).from('realtime_notifications').insert({
          member_id: item.member_id,
          type: 'important_date_reminder',
          severity: daysUntil <= 3 ? 'concern' : 'info',
          title: notifTitle,
          body: notifBody,
        })
      } catch (e) {
        console.error('[tracked-item-reminders] in-app notice failed:', e)
      }

      // Update last_reminded_at
      try {
        await supabaseAdmin
          .from('tracked_items')
          .update({ last_reminded_at: new Date().toISOString() })
          .eq('id', item.id)
      } catch (e) {
        console.error(`[tracked-item-reminders] update last_reminded_at failed:`, e)
      }

      // Stub: flag item for Aria's next call so she can mention it naturally
      const ariaPhrase = isAppointment
        ? `I wanted to remind you about your appointment — ${item.item_name} — on ${item.expiration_or_appointment_date}.`
        : `I wanted to remind you that your ${ITEM_TYPE_DEFAULTS[item.item_type as keyof typeof ITEM_TYPE_DEFAULTS]?.label?.toLowerCase() ?? item.item_type} is coming up for renewal on ${item.expiration_or_appointment_date}.`
      console.log(`[STUB][Aria] Would inject into next call for member ${item.member_id}: "${ariaPhrase}"`)
      console.log(`[tracked-item-reminders] Reminded for item ${item.id} (${item.item_name}), ${daysUntil} days out`)
      results.reminded++
    } catch (e) {
      console.error(`[tracked-item-reminders] Error for item ${item.id}:`, e)
      results.errors++
    }
  }

  // Grace reminder calls for items due tomorrow with call_reminder = true
  let grace: Awaited<ReturnType<typeof runGraceCalls>> | null = null
  try {
    grace = await runGraceCalls()
  } catch (e) {
    console.error('[tracked-item-reminders] Grace calls failed:', e)
  }

  console.log('[tracked-item-reminders] Done:', results)
  return NextResponse.json({ success: true, today: todayStr, ...results, grace })
}
