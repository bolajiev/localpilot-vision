// Supabase Edge Function: delete-account
// Deletes the caller's own account using server-side credentials. The service
// role key is provided by the Supabase runtime and never reaches a client.
import { createClient } from 'npm:@supabase/supabase-js@2'

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), { status: 405 })
  }
  const authHeader = req.headers.get('Authorization') ?? ''
  const token = authHeader.replace(/^Bearer\s+/i, '')
  if (!token) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: userData, error: userError } = await admin.auth.getUser(token)
  if (userError || !userData.user) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
  }
  const userId = userData.user.id

  // Remove private attachment objects owned by this user's prefix.
  const { data: objects } = await admin.storage.from('aura-attachments').list(userId, { limit: 1000 })
  const paths: string[] = []
  for (const entry of objects ?? []) {
    const nested = await admin.storage.from('aura-attachments').list(`${userId}/${entry.name}`, { limit: 1000 })
    for (const child of nested.data ?? []) {
      paths.push(`${userId}/${entry.name}/${child.name}`)
    }
  }
  if (paths.length > 0) {
    await admin.storage.from('aura-attachments').remove(paths)
  }

  await admin.from('profiles').delete().eq('id', userId)
  const { error: deleteError } = await admin.auth.admin.deleteUser(userId)
  if (deleteError) {
    return new Response(JSON.stringify({ error: 'deletion_failed' }), { status: 500 })
  }
  return new Response(JSON.stringify({ deleted: true }), { status: 200, headers: { 'content-type': 'application/json' } })
})
