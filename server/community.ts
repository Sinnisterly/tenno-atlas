import { validPlan, compute } from '../src/calculator.ts'
import { catalog } from './data.ts'

export async function community(req: Request, env, user?: string) {
  const url = new URL(req.url)
  const reply = (data, status = 200) =>
    Response.json(data, {
      status,
      headers: {
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      },
    })
  const db = env.DB
  if (req.method === 'GET') {
    const top = url.searchParams.get('sort') !== 'new'
    const page = Math.max(
      0,
      Math.min(500, parseInt(url.searchParams.get('page')) || 0),
    )
    const { results } = await db
      .prepare(
        `SELECT b.id,b.plan,b.created,b.author=? AS mine,coalesce(sum(v.value),0) AS score,coalesce(max(CASE WHEN v.voter=? THEN v.value END),0) AS vote FROM builds b LEFT JOIN votes v ON b.id=v.build GROUP BY b.id ORDER BY ${top ? 'score DESC,' : ''} b.created DESC LIMIT 21 OFFSET ?`,
      )
      .bind(user || '', user || '', 20 * page)
      .all()
    return reply({
      signedIn: !!user,
      rows: results.slice(0, 20),
      more: results.length > 20,
    })
  }
  if (
    !user ||
    req.method !== 'POST' ||
    req.headers.get('Origin') !== url.origin ||
    req.headers.get('Content-Type') !== 'application/json'
  )
    return reply({ error: 'Sign in on this host first.' }, 403)
  const raw = await req.text()
  if (raw.length > 12000) return reply({ error: 'Build is too long.' }, 400)
  const { plan, id, value, action } = JSON.parse(raw)
  if (action === 'publish') {
    if (
      !validPlan(plan) ||
      !plan.title.trim() ||
      !plan.slots.some((s) => s.name)
    )
      return reply({ error: 'Choose gear, at least one mod and a title.' }, 400)
    const row = (await catalog(env, 'gear')).find((x) => x[0] === plan.gear)
    if (!row) return reply({ error: 'Unknown gear.' }, 400)
    const gear = (await catalog(env, row[2])).find((x) => x.name === plan.gear)
    const versions = await catalog(env, 'patches')
    if (
      typeof versions[0]?.[0] === 'string' &&
      /^\d+\.\d+\.\d+$/.test(versions[0][0])
    )
      plan.patch = versions[0][0]
    const mods = new Map<string, any>(
      (await catalog(env, 'planner')).map((m) => [m.name, m]),
    )
    if (compute(gear, plan, mods).notes.length)
      return reply(
        { error: 'Resolve the capacity or slot conflicts first.' },
        400,
      )
    const added = await db
      .prepare(
        'INSERT INTO builds(id,author,plan,created) SELECT ?,?,?,? WHERE (SELECT count(*) FROM builds WHERE author=?)<20',
      )
      .bind(crypto.randomUUID(), user, JSON.stringify(plan), Date.now(), user)
      .run()
    if (!added.meta.changes)
      return reply(
        { error: 'Remove a build before publishing another. The limit is 20.' },
        409,
      )
  } else if (action === 'remove' && typeof id === 'string') {
    await db
      .prepare('DELETE FROM builds WHERE id=? AND author=?')
      .bind(id, user)
      .run()
  } else if (
    action === 'vote' &&
    typeof id === 'string' &&
    [-1, 0, 1].includes(value)
  ) {
    if (!value)
      await db
        .prepare('DELETE FROM votes WHERE build=? AND voter=?')
        .bind(id, user)
        .run()
    else {
      const vote = await db
        .prepare(
          'INSERT INTO votes(build,voter,value) SELECT id,?,? FROM builds WHERE id=? AND author<>? ON CONFLICT(build,voter) DO UPDATE SET value=excluded.value',
        )
        .bind(user, value, id, user)
        .run()
      if (!vote.meta.changes)
        return reply({ error: 'You cannot vote on this build.' }, 403)
    }
  } else return reply({ error: 'Unknown action.' }, 400)
  return reply({ ok: true })
}
