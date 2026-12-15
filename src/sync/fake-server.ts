// 테스트용 가짜 창고: Supabase의 로그인(/auth/v1)과 표(/rest/v1/saves)를 흉내 낸다.
type Row = { user_id: string; data: unknown; rev: number; updated_at: string }

export function createFakeServer() {
  const users = new Map<string, { id: string; password: string }>()
  const tokens = new Map<string, string>() // token → user id
  const rows = new Map<string, Row>()
  let n = 0
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  function issue(userId: string) {
    n++
    const access = `at-${n}`
    const refresh = `rt-${n}`
    tokens.set(access, userId)
    tokens.set(refresh, userId)
    return { access_token: access, refresh_token: refresh, expires_in: 3600, user: { id: userId } }
  }

  const fetchFn = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    const headers = (init?.headers ?? {}) as Record<string, string>
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    const auth = headers.Authorization?.replace('Bearer ', '')
    const me = auth ? tokens.get(auth) : undefined

    if (url.pathname === '/auth/v1/signup') {
      if (users.has(body.email)) return json(422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' })
      const id = `user-${users.size + 1}`
      users.set(body.email, { id, password: body.password })
      return json(200, issue(id))
    }
    if (url.pathname === '/auth/v1/token') {
      if (url.searchParams.get('grant_type') === 'password') {
        const u = users.get(body.email)
        if (!u || u.password !== body.password) return json(400, { error_code: 'invalid_credentials' })
        return json(200, issue(u.id))
      }
      const uid = tokens.get(body.refresh_token)
      return uid ? json(200, issue(uid)) : json(400, { error_code: 'refresh_token_not_found' })
    }
    if (url.pathname === '/auth/v1/logout') return new Response(null, { status: 204 })

    if (url.pathname === '/rest/v1/saves') {
      if (!me) return json(401, { message: 'JWT' })
      const filterUser = url.searchParams.get('user_id')?.replace('eq.', '')
      // 자물쇠 규칙(RLS) 흉내: 남의 줄은 안 보인다
      if (method === 'GET') {
        const row = rows.get(me)
        return json(200, row && (!filterUser || filterUser === me) ? [row] : [])
      }
      if (method === 'POST') {
        if (body.user_id !== me) return json(403, { message: 'RLS' })
        if (rows.has(me)) return json(409, { code: '23505' })
        const row = { user_id: me, data: body.data, rev: body.rev, updated_at: new Date().toISOString() }
        rows.set(me, row)
        return json(201, [row])
      }
      if (method === 'PATCH') {
        const rev = Number(url.searchParams.get('rev')?.replace('eq.', ''))
        const row = rows.get(me)
        if (!row || filterUser !== me || row.rev !== rev) return json(200, [])
        const next = { ...row, data: body.data, rev: body.rev, updated_at: body.updated_at }
        rows.set(me, next)
        return json(200, [next])
      }
    }
    return json(404, {})
  }) as typeof fetch

  return { fetch: fetchFn, rows, users }
}
