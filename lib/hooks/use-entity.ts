import {
  useMutation,
  useQuery,
  useQueryClient,
  UseQueryOptions,
  UseMutationOptions,
} from "@tanstack/react-query";
import apiClient from "@/lib/api/client";

export interface EntityHookConfig<T, CreateInput, UpdateInput> {
  entityName: string;
  endpoint: string;
  responseKey: string;
}

export const createEntityHooks = <T extends { _id: string }, CreateInput, UpdateInput>(
  config: EntityHookConfig<T, CreateInput, UpdateInput>
) => {
  const { entityName, endpoint, responseKey } = config;

  const keys = {
    all: [entityName] as const,
    lists: () => [...keys.all, "list"] as const,
    list: (filters?: Record<string, any>) => [...keys.lists(), filters] as const,
    details: () => [...keys.all, "detail"] as const,
    detail: (id: string) => [...keys.details(), id] as const,
  };

  const useList = (
    filters?: Record<string, any>,
    options?: Omit<UseQueryOptions<T[], Error, T[]>, "queryKey" | "queryFn">
  ) => {
    return useQuery({
      queryKey: keys.list(filters),
      queryFn: async () => {
        const data = await apiClient.get(endpoint, filters);
        const entities = Array.isArray(data) ? data : data?.[responseKey];
        if (!Array.isArray(entities)) {
          throw new Error(`Invalid ${entityName} list response`);
        }
        return entities as T[];
      },
      ...options,
    });
  };

  const useDetail = (
    id: string,
    options?: Omit<UseQueryOptions<T, Error, T>, "queryKey" | "queryFn">
  ) => {
    return useQuery({
      queryKey: keys.detail(id),
      queryFn: async () => {
        const data = await apiClient.get(`${endpoint}/${id}`);
        return data[entityName];
      },
      enabled: !!id,
      ...options,
    });
  };

  const useCreate = (options?: UseMutationOptions<T, Error, CreateInput, unknown>) => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: async (input) => {
        const data = await apiClient.post(endpoint, input);
        return data[entityName];
      },
      onSuccess: (data, variables, onMutateResult, mutationContext) => {
        queryClient.invalidateQueries({ queryKey: keys.lists() });
        options?.onSuccess?.(data, variables, onMutateResult, mutationContext);
      },
      ...options,
    });
  };

  const useUpdate = (
    options?: UseMutationOptions<T, Error, { id: string; data: UpdateInput }, unknown>
  ) => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: async ({ id, data }) => {
        const result = await apiClient.put(`${endpoint}/${id}`, data);
        return result[entityName];
      },
      onSuccess: (data, variables, onMutateResult, mutationContext) => {
        queryClient.invalidateQueries({ queryKey: keys.lists() });
        queryClient.invalidateQueries({ queryKey: keys.detail(variables.id) });
        options?.onSuccess?.(data, variables, onMutateResult, mutationContext);
      },
      ...options,
    });
  };

  const useDelete = (options?: UseMutationOptions<void, Error, string, unknown>) => {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: async (id) => {
        await apiClient.delete(`${endpoint}/${id}`);
      },
      onSuccess: (data, variables, onMutateResult, mutationContext) => {
        queryClient.invalidateQueries({ queryKey: keys.lists() });
        queryClient.invalidateQueries({ queryKey: keys.detail(variables) });
        options?.onSuccess?.(data, variables, onMutateResult, mutationContext);
      },
      ...options,
    });
  };

  return {
    keys,
    useList,
    useDetail,
    useCreate,
    useUpdate,
    useDelete,
  };
};
