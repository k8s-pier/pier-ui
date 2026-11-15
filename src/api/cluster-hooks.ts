import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, unwrap } from './client'
import type { components } from './schema'

export type SleepSchedule = components['schemas']['SleepScheduleOut']
export type SleepScheduleIn = components['schemas']['SleepScheduleIn']
export type SleepWindow = components['schemas']['SleepWindow']
export type ClusterPatch = components['schemas']['ClusterPatch']
export type LifecycleEvent = components['schemas']['LifecycleEventOut']
export type CostReport = components['schemas']['CostReportOut']

const CLUSTER = '/api/v1/tenants/{tenant}/clusters/{cluster_id}'
const MOVING = new Set([
  'pending',
  'provisioning',
  'configuring',
  'updating',
  'suspending',
  'resuming',
  'deleting',
  'cleaning_up',
])

export function useCluster(tenant: string, id: string) {
  return useQuery({
    queryKey: ['cluster', tenant, id],
    queryFn: async () =>
      unwrap(await api.GET(CLUSTER, { params: { path: { tenant, cluster_id: id } } })),
    refetchInterval: (query) =>
      query.state.data && MOVING.has(query.state.data.phase) ? 3000 : 30_000,
  })
}

export function useClusterEvents(tenant: string, id: string, phase: string | undefined) {
  return useQuery({
    // Фаза в ключе: история перечитывается, когда кластер меняет состояние.
    queryKey: ['cluster-events', tenant, id, phase],
    queryFn: async () =>
      unwrap(await api.GET(`${CLUSTER}/events`, { params: { path: { tenant, cluster_id: id } } })),
  })
}

/** Расписание сна. Если его нет, данные равны null. */
export function useSchedule(tenant: string, id: string) {
  return useQuery({
    queryKey: ['schedule', tenant, id],
    queryFn: async () => {
      try {
        return unwrap(
          await api.GET(`${CLUSTER}/schedule`, { params: { path: { tenant, cluster_id: id } } }),
        )
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null
        throw error
      }
    },
  })
}

export function useSaveSchedule(tenant: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: SleepScheduleIn | null) => {
      const params = { path: { tenant, cluster_id: id } }
      if (body === null) {
        unwrap(await api.DELETE(`${CLUSTER}/schedule`, { params }))
        return null
      }
      return unwrap(await api.PUT(`${CLUSTER}/schedule`, { params, body }))
    },
    onSuccess: (data) => queryClient.setQueryData(['schedule', tenant, id], data),
  })
}

export function usePatchCluster(tenant: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: ClusterPatch) =>
      unwrap(await api.PATCH(CLUSTER, { params: { path: { tenant, cluster_id: id } }, body })),
    onSuccess: (data) => {
      queryClient.setQueryData(['cluster', tenant, id], data)
      void queryClient.invalidateQueries({ queryKey: ['clusters', tenant] })
      void queryClient.invalidateQueries({ queryKey: ['quota', tenant] })
    },
  })
}

/** Получить kubeconfig. Сервис выдаёт его один раз. */
export function useKubeconfig(tenant: string, id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () =>
      unwrap(
        await api.POST(`${CLUSTER}/kubeconfig`, {
          params: { path: { tenant, cluster_id: id } },
          parseAs: 'text',
        }),
      ) as unknown as string,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ['cluster', tenant, id] }),
  })
}

export function useCosts(tenant: string, from: string, to: string) {
  return useQuery({
    queryKey: ['costs', tenant, from, to],
    queryFn: async () =>
      unwrap(
        await api.GET('/api/v1/tenants/{tenant}/costs', {
          params: { path: { tenant }, query: { from, to } },
        }),
      ),
  })
}
