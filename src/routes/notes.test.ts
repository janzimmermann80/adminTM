import assert from 'node:assert/strict'
import { test } from 'node:test'
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { notesRoutes } from './notes.js'

test('notes rejects invalid dates, reversed ranges and invalid pagination before querying the DB', async () => {
  const app = Fastify()
  app.decorate('authenticate', async () => {})
  await app.register(notesRoutes, { prefix: '/api/notes' })
  try {
    for (const query of [
      'from=2026-02-30',
      'from=2026-12-02&to=2026-12-01',
      'limit=0',
      'offset=-1',
    ]) {
      const response = await app.inject(`/api/notes?${query}`)
      assert.equal(response.statusCode, 400, query)
      assert.ok(response.json().error)
    }
  } finally {
    await app.close()
  }
})

test('notes requires authentication before executing a query', async () => {
  const app = Fastify()
  app.decorate('authenticate', async (_request: FastifyRequest, reply: FastifyReply) => {
    reply.code(401).send({ error: 'Unauthorized' })
  })
  await app.register(notesRoutes, { prefix: '/api/notes' })
  try {
    const response = await app.inject('/api/notes')
    assert.equal(response.statusCode, 401)
  } finally {
    await app.close()
  }
})
