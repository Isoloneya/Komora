// Supabase Edge Function: щоденна перевірка строків придатності та надсилання push (AC-02, AC-10)
// Використовує SUPABASE_SERVICE_ROLE_KEY виключно на серверному боці.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface ExpiringPantryRow {
  id: string;
  household_id: string;
  name: string;
  expires_on: string;
}

interface PushMessage {
  to: string;
  sound: 'default';
  title: string;
  body: string;
  data: { householdId: string };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const today = new Date();
  const todayIso = today.toISOString().slice(0, 10);
  const inThreeDays = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  // 1. Знаходимо товари, строк яких спливає протягом найближчих 3 днів (AC-01)
  const { data: expiringItems, error: pantryError } = await supabase
    .from('pantry_items')
    .select('id, household_id, name, expires_on')
    .gte('expires_on', todayIso)
    .lte('expires_on', inThreeDays);

  if (pantryError) {
    return new Response(JSON.stringify({ error: pantryError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rows = (expiringItems ?? []) as ExpiringPantryRow[];
  if (rows.length === 0) {
    return new Response(JSON.stringify({ checked: 0, notificationsSent: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Групуємо товари за household_id
  const byHousehold = new Map<string, ExpiringPantryRow[]>();
  for (const item of rows) {
    const list = byHousehold.get(item.household_id) ?? [];
    list.push(item);
    byHousehold.set(item.household_id, list);
  }

  const householdIds = Array.from(byHousehold.keys());

  // 2. Отримуємо учасників цих домогосподарств
  const { data: members, error: membersError } = await supabase
    .from('household_members')
    .select('household_id, user_id')
    .in('household_id', householdIds);

  if (membersError) {
    return new Response(JSON.stringify({ error: membersError.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const userIds = Array.from(new Set((members ?? []).map((m) => m.user_id)));
  if (userIds.length === 0) {
    return new Response(JSON.stringify({ checked: rows.length, notificationsSent: 0 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // 3. Отримуємо активні Expo push-токени
  const { data: tokens } = await supabase
    .from('push_tokens')
    .select('user_id, token')
    .in('user_id', userIds)
    .eq('notifications_enabled', true);

  const tokensByUser = new Map<string, string[]>();
  for (const row of tokens ?? []) {
    const list = tokensByUser.get(row.user_id) ?? [];
    list.push(row.token);
    tokensByUser.set(row.user_id, list);
  }

  const messages: PushMessage[] = [];
  for (const member of members ?? []) {
    const userTokens = tokensByUser.get(member.user_id) ?? [];
    const items = byHousehold.get(member.household_id) ?? [];
    if (userTokens.length === 0 || items.length === 0) continue;

    const preview = items
      .slice(0, 3)
      .map((i) => i.name)
      .join(', ');
    const suffix = items.length > 3 ? ` та ще ${items.length - 3}` : '';

    for (const token of userTokens) {
      messages.push({
        to: token,
        sound: 'default',
        title: 'Komora: спливає строк придатності',
        body: `Протягом 3 днів спливає строк: ${preview}${suffix}`,
        data: { householdId: member.household_id },
      });
    }
  }

  // 4. Надсилаємо push через Expo Push API
  let sent = 0;
  if (messages.length > 0) {
    const expoHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
    if (expoAccessToken) {
      expoHeaders.Authorization = `Bearer ${expoAccessToken}`;
    }

    const pushResponse = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: expoHeaders,
      body: JSON.stringify(messages),
    });

    if (pushResponse.ok) {
      sent = messages.length;
    }
  }

  return new Response(
    JSON.stringify({
      checked: rows.length,
      householdsNotified: householdIds.length,
      notificationsSent: sent,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
