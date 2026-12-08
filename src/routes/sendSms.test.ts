import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Fastify, { type FastifyReply, type FastifyRequest } from 'fastify'
import { sendSmsRoutes } from './sendSms.js'

test('SMS templates persist edits and an intentionally empty list', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'admintm-sms-templates-'))
  const previous = process.env.SMS_TEMPLATES_PATH
  process.env.SMS_TEMPLATES_PATH = join(dir, 'sms.json')
  const app = Fastify()
  app.decorate('authenticate', async () => {})
  await app.register(sendSmsRoutes, { prefix: '/api/send-sms' })
  try {
    const defaults = await app.inject('/api/send-sms/templates')
    assert.equal(defaults.statusCode, 200)
    assert.deepEqual(defaults.json().map((t: { id: string }) => t.id), ['reminder', 'custom'])

    const templates = [{ id: 'one', label: 'Test', text: 'Dobrý den <+company+>', note_type: 'U' }]
    assert.equal((await app.inject({ method: 'PUT', url: '/api/send-sms/templates', payload: templates })).statusCode, 200)
    assert.deepEqual((await app.inject('/api/send-sms/templates')).json(), templates)
    assert.deepEqual(JSON.parse(await readFile(join(dir, 'sms.json'), 'utf8')), templates)

    for (const invalid of [
      [templates[0], templates[0]],
      [{ ...templates[0], label: ' ' }],
      [{ ...templates[0], note_type: '' }],
      [{ ...templates[0], note_type: ' ' }],
      [{ ...templates[0], text: 42 }],
    ]) {
      assert.equal((await app.inject({ method: 'PUT', url: '/api/send-sms/templates', payload: invalid })).statusCode, 400)
    }
    assert.deepEqual((await app.inject('/api/send-sms/templates')).json(), templates)
    assert.equal((await app.inject({ method: 'PUT', url: '/api/send-sms/templates', payload: [] })).statusCode, 200)
    assert.deepEqual((await app.inject('/api/send-sms/templates')).json(), [])

    await writeFile(join(dir, 'sms.json'), '{invalid', 'utf8')
    assert.equal((await app.inject('/api/send-sms/templates')).statusCode, 500)
  } finally {
    await app.close()
    if (previous === undefined) delete process.env.SMS_TEMPLATES_PATH
    else process.env.SMS_TEMPLATES_PATH = previous
    await rm(dir, { recursive: true })
  }
})

test('SMS template routes require authentication', async () => {
  const app = Fastify()
  app.decorate('authenticate', async (_request: FastifyRequest, reply: FastifyReply) => {
    reply.code(401).send({ error: 'Unauthorized' })
  })
  await app.register(sendSmsRoutes, { prefix: '/api/send-sms' })
  try {
    assert.equal((await app.inject('/api/send-sms/templates')).statusCode, 401)
    assert.equal((await app.inject({ method: 'PUT', url: '/api/send-sms/templates', payload: [] })).statusCode, 401)
  } finally {
    await app.close()
  }
})
