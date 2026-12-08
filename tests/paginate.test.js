import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchAllRows } from '../src/utils/paginate.js'

const rows = Array.from({ length: 2500 }, (_, id) => ({ id }))
const server = (maxRows, { withCount = true } = {}) => {
  const calls = []
  const fetchPage = async (from, to) => {
    calls.push(from)
    return { data: rows.slice(from, Math.min(to + 1, from + maxRows)), error: null, count: withCount ? rows.length : null }
  }
  return { calls, fetchPage }
}

test('fetchAllRows loads every page', async () => {
  const { calls, fetchPage } = server(1000)
  assert.deepEqual(await fetchAllRows(fetchPage), rows)
  assert.deepEqual(calls, [0, 1000, 2000])
})

test('fetchAllRows copes with a server limit below the page size and a missing count', async () => {
  assert.equal((await fetchAllRows(server(400).fetchPage)).length, 2500)
  assert.equal((await fetchAllRows(server(400, { withCount: false }).fetchPage)).length, 2500)
})

test('fetchAllRows throws the query error', async () => {
  await assert.rejects(fetchAllRows(async () => ({ data: null, error: new Error('boom') })), /boom/)
})
