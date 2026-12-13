import { NextRequest, NextResponse } from "next/server";
import dayjs from "dayjs";
import { prisma } from "@/lib/prisma";
import { notifyBookingReminder } from "@/lib/line";
import { TIMEZONE } from "@/lib/booking-rules";

// Triggered once a day (see vercel.json) — sends a reminder for every
// CONFIRMED booking scheduled "today" in Asia/Bangkok that hasn't been
// reminded yet. Vercel's Hobby plan only allows daily cron invocations,
// so a same-day reminder (rather than an N-minutes-before one) is what's
// actually achievable without a paid plan or a separate queue.
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  // An unset CRON_SECRET must not turn into "Bearer undefined" being accepted.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // Both Vercel projects ship the same vercel.json. Set
  // REMINDERS_CRON_ENABLED=false on the one that should stay quiet; even
  // without it, the per-booking claim below makes a double send impossible.
  if (process.env.REMINDERS_CRON_ENABLED === "false") {
    return NextResponse.json({ remindersSent: 0, skipped: "disabled on this deployment" });
  }

  const todayStart = dayjs().tz(TIMEZONE).startOf("day").toDate();
  const todayEnd = dayjs().tz(TIMEZONE).endOf("day").toDate();

  const bookings = await prisma.booking.findMany({
    where: {
      status: "CONFIRMED",
      reminderSentAt: null,
      startTime: { gte: todayStart, lte: todayEnd },
    },
    include: { user: { select: { lineUserId: true } } },
  });

  // Claim each reminder before sending it. Two deployments (the old domain
  // and ritthiart.com/booking) share this database and both have the cron,
  // so the conditional update makes sure only one of them sends it.
  let sent = 0;
  for (const booking of bookings) {
    const claim = await prisma.booking.updateMany({
      where: { id: booking.id, reminderSentAt: null, status: "CONFIRMED" },
      data: { reminderSentAt: new Date() },
    });
    if (claim.count !== 1) continue;
    await notifyBookingReminder(booking);
    sent += 1;
  }

  return NextResponse.json({ remindersSent: sent });
}
