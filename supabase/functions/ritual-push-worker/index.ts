import postgres from "npm:postgres@3.4.7";
import webpush from "npm:web-push@3.6.7";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  const dbUrl = Deno.env.get("SUPABASE_DB_URL");
  if (!dbUrl) return Response.json({ error: "Database connection is not configured" }, { status: 500 });
  const sql = postgres(dbUrl, { max: 1, idle_timeout: 5, connect_timeout: 10 });
  try {
    const secrets = await sql`select name, decrypted_secret from vault.decrypted_secrets where name in ('ritual_vapid_private','ritual_cron_token')`;
    const secretMap = Object.fromEntries(secrets.map((s: {name:string;decrypted_secret:string}) => [s.name,s.decrypted_secret]));
    const expected = secretMap.ritual_cron_token;
    const provided = req.headers.get("authorization")?.replace(/^Bearer\\s+/i, "");
    if (!expected || provided !== expected) return Response.json({ error: "Unauthorized" }, { status: 401 });
    const publicKey = "BA4MUvPmomrPG3ajXuVSOELNOoLSJL-zcnuilmranvjIl1lG4lDMLIXOsCAtnqUZkUrRhQEO_HZNwbSpN4xL2CU";
    const privateKey = secretMap.ritual_vapid_private;
    if (!privateKey) return Response.json({ error: "Push signing key is not configured" }, { status: 500 });
    webpush.setVapidDetails("https://unboundathletics.it.com", publicKey, privateKey);
    const due = await sql`
      select r.id as reminder_id, r.user_id, r.reminder_time, r.timezone, r.message,
             rt.id as ritual_id, rt.title, rt.weekdays,
             date_trunc('minute', now() at time zone r.timezone) as scheduled_local
      from public.member_ritual_reminders r
      join public.member_rituals rt on rt.id = r.ritual_id
      where r.is_enabled = true and rt.is_active = true
        and to_char(now() at time zone r.timezone, 'HH24:MI') = to_char(r.reminder_time, 'HH24:MI')
        and extract(dow from (now() at time zone r.timezone))::smallint = any(rt.weekdays)
    `;
    let sent = 0, failed = 0, skipped = 0;
    for (const item of due) {
      const claimed = await sql`
        insert into public.member_ritual_delivery_log
          (reminder_id, ritual_id, user_id, scheduled_local, status, attempted_at)
        values
          (${item.reminder_id}, ${item.ritual_id}, ${item.user_id}, ${item.scheduled_local}, 'pending', now())
        on conflict (reminder_id, scheduled_local) do nothing returning id
      `;
      if (!claimed.length) { skipped++; continue; }
      const subscriptions = await sql`
        select id, endpoint, p256dh, auth_key from public.member_push_subscriptions
        where user_id = ${item.user_id} and is_active = true
      `;
      let delivered = 0;
      const errors: string[] = [];
      for (const sub of subscriptions) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
            JSON.stringify({
              title: "RITUALS / " + item.title,
              body: item.message || "A little progress still counts. Your ritual is waiting.",
              tag: "ritual-" + item.reminder_id,
              url: "https://unboundathletics.it.com/#member"
            }),
            { TTL: 60, urgency: "normal" }
          );
          delivered++;
        } catch (error) {
          const statusCode = (error as {statusCode?:number}).statusCode;
          errors.push(String(error).slice(0,300));
          if (statusCode === 404 || statusCode === 410) await sql`update public.member_push_subscriptions set is_active=false, updated_at=now() where id=${sub.id}`;
        }
      }
      if (delivered > 0) {
        await sql`update public.member_ritual_delivery_log set status='sent', provider_status=${delivered + ' device(s)'}, sent_at=now(), error_message=${errors.join('; ').slice(0,1000)} where id=${claimed[0].id}`;
        sent++;
      } else {
        const message = subscriptions.length ? errors.join('; ').slice(0,1000) : "No active device subscription";
        await sql`update public.member_ritual_delivery_log set status='failed', provider_status='no delivery', error_message=${message} where id=${claimed[0].id}`;
        failed++;
      }
    }
    return Response.json({ ok: true, due: due.length, sent, failed, skipped });
  } catch (error) {
    console.error("RITUALS push worker failed", error);
    return Response.json({ error: "Notification delivery failed" }, { status: 500 });
  } finally {
    await sql.end({ timeout: 5 });
  }
});