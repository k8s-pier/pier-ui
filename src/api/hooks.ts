import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, unwrap, type ClusterCreate } from './client'

/** Фазы, в которых состояние кластера меняется само: список нужно обновлять чаще. */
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

export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => unwrap(await api.GET('/api/v1/me')),
    staleTime: 5 * 60_000,
  })
}

export function useClusters(tenant: string) {
  return useQuery({
    queryKey: ['clusters', tenant],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/tenants/{tenant}/clusters', { params: { path: { tenant } } })),
    refetchInterval: (query) =>
      query.state.data?.items.some((c) => MOVING.has(c.phase)) ? 3000 : 30_000,
  })
}

export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: async () => unwrap(await api.GET('/api/v1/templates')),
  })
}

export function useQuota(tenant: string) {
  return useQuery({
    queryKey: ['quota', tenant],
    queryFn: async () =>
      unwrap(await api.GET('/api/v1/tenants/{tenant}/quota', { params: { path: { tenant } } })),
  })
}

export function useEstimate(tenant: string, body: ClusterCreate | null) {
  return useQuery({
    queryKey: ['estimate', tenant, body],
    enabled: body !== null,
    retry: false,
    queryFn: async () =>
      unwrap(
        await api.POST('/api/v1/tenants/{tenant}/cost-estimates', {
          params: { path: { tenant } },
          body: body as ClusterCreate,
        }),
      ),
  })
}

export function useCreateCluster(tenant: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: ClusterCreate) =>
      unwrap(
        await api.POST('/api/v1/tenants/{tenant}/clusters', { params: { path: { tenant } }, body }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['clusters', tenant] })
      void queryClient.invalidateQueries({ queryKey: ['quota', tenant] })
    },
  })
}

export type ClusterAction = 'sleep' | 'wake' | 'retry' | 'delete'

export function useClusterAction(tenant: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, action }: { id: string; action: ClusterAction }) => {
      const params = { path: { tenant, cluster_id: id } }
      const base = '/api/v1/tenants/{tenant}/clusters/{cluster_id}'
      switch (action) {
        case 'sleep':
          return unwrap(await api.POST(`${base}/sleep`, { params }))
        case 'wake':
          return unwrap(await api.POST(`${base}/wake`, { params }))
        case 'retry':
          return unwrap(await api.POST(`${base}/retry`, { params }))
        case 'delete':
          return unwrap(await api.DELETE(base, { params }))
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['clusters', tenant] })
      void queryClient.invalidateQueries({ queryKey: ['quota', tenant] })
    },
  })
}
