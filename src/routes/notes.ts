import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { getUserSql } from '../db/userSql.js'
import type { JwtPayload } from '../types/index.js'

const notesQuery = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  creator: z.string().trim().max(100).optional(),
  type: z.string().length(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).max(2147483647).default(0),
}).refine(q => !q.from || !q.to || q.from <= q.to, {
  message: 'Datum od nesmí být pozdější než datum do.',
})

export async function notesRoutes(app: FastifyInstance) {
  app.get('/', {
    onRequest: [app.getDecorator<(request: FastifyRequest, reply: FastifyReply) => Promise<void>>('authenticate')],
  }, async (request, reply) => {
    const parsed = notesQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.code(400).send({ error: parsed.error.issues.map(issue => issue.message).join(' ') })
    }
    const q = parsed.data
    const { userDb, passwordDb } = request.user as JwtPayload
    const sql = getUserSql(userDb, passwordDb)
    try {
      const where = sql`
        WHERE (${q.from ?? null}::date IS NULL OR N.creation_date >= ${q.from ?? null}::date)
          AND (${q.to ?? null}::date IS NULL OR N.creation_date < ${q.to ?? null}::date + INTERVAL '1 day')
          AND (${q.creator || null}::text IS NULL OR N.creator = ${q.creator || null})
          AND (${q.type ?? null}::text IS NULL OR N.type = ${q.type ?? null})
      `
      const [count] = await sql`
        SELECT count(*)::int AS total FROM provider.note N ${where}
      `
      const data = await sql`
        SELECT N.note_key, N.company_key, N.creator, N.creation_date, N.type, N.text,
               C.id AS company_id, C.company
        FROM provider.note N
        LEFT JOIN provider.company C ON C.company_key = N.company_key
        ${where}
        ORDER BY N.creation_date DESC NULLS LAST, N.note_key DESC
        LIMIT ${q.limit} OFFSET ${q.offset}
      `
      return reply.send({ total: count.total, limit: q.limit, offset: q.offset, data })
    } finally {
      await sql.end()
    }
  })
}
