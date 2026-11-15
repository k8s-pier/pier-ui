import { describe, expect, it } from 'vitest'
import { availableActions, nodesSummary, phaseLabel, phaseTone, ttlDuration } from './format'

describe('фазы', () => {
  it('переводит известные фазы и оставляет неизвестные как есть', () => {
    expect(phaseLabel('provisioning')).toBe('создаётся')
    expect(phaseLabel('something_new')).toBe('something_new')
  })

  it('различает покой, работу и ошибку', () => {
    expect(phaseTone('ready')).toBe('ok')
    expect(phaseTone('sleeping')).toBe('idle')
    expect(phaseTone('updating')).toBe('busy')
    expect(phaseTone('error')).toBe('bad')
  })

  it('предлагает только действия, которые имеют смысл в фазе', () => {
    expect(availableActions('ready')).toEqual(['sleep', 'delete'])
    expect(availableActions('sleeping')).toEqual(['wake', 'delete'])
    expect(availableActions('error')).toEqual(['retry', 'delete'])
    expect(availableActions('provisioning')).toEqual(['delete'])
    expect(availableActions('deleting')).toEqual([])
  })
})

describe('узлы и срок', () => {
  it('показывает готовые узлы, пока их меньше желаемого', () => {
    const pool = { name: 'default', flavor: 'f', disk_gb: 50 }
    expect(nodesSummary({ node_pools: [{ ...pool, count: 3, ready: 3 }] })).toBe('3')
    expect(nodesSummary({ node_pools: [{ ...pool, count: 3, ready: 1 }] })).toBe('1 из 3')
  })

  it('срок жизни передаётся длительностью ISO 8601', () => {
    expect(ttlDuration(14)).toBe('P14D')
  })
})
