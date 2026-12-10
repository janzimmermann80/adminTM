import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyCtx, withRecipientContext } from '../src/components/templateContext'

test('template salutation uses the selected recipient', () => {
  const context = { company: 'Firma', name1: 'Novak', sex1: 'pane', name2: 'Svobodova', sex2: 'pani' }
  const template = 'Dobry den <+acc_sex+> <+acc_name+>, <+company+>'

  assert.equal(applyCtx(template, withRecipientContext(context, 1)), 'Dobry den pane Novak, Firma')
  assert.equal(applyCtx(template, withRecipientContext(context, 2)), 'Dobry den pani Svobodova, Firma')
})

test('global or unknown recipients do not inherit another person salutation', () => {
  const context = { name0: 'Global', sex0: 'pane', name1: 'Novak', sex1: 'pane' }
  const template = '<+acc_sex+>|<+acc_name+>|<+name1+>'

  for (const importance of [0, undefined, null, 3]) {
    assert.equal(applyCtx(template, withRecipientContext(context, importance)), '||Novak')
  }
})
