import axios, { type AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from "axios";

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

const CSRF_COOKIE = "is_csrf";
const CSRF_HEADER = "x-csrf-token";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!match) return null;
  return decodeURIComponent(match.slice(name.length + 1));
}

function unsafeMethod(method?: string): boolean {
  return !["GET", "HEAD", "OPTIONS"].includes((method ?? "GET").toUpperCase());
}

class ApiClient {
  private client: AxiosInstance;
  private refreshing: Promise<void> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: "/api",
      headers: { "Content-Type": "application/json" },
      timeout: 30000,
      withCredentials: true,
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    this.client.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      if (unsafeMethod(config.method)) {
        const token = readCookie(CSRF_COOKIE);
        if (token) config.headers.set(CSRF_HEADER, token);
      }
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError<ApiErrorResponse>) => {
        const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
        const status = error.response?.status;
        const url = original?.url ?? "";
        const isAuthPath =
          url.includes("/auth/login") ||
          url.includes("/auth/refresh") ||
          url.includes("/auth/logout");

        if (status === 401 && original && !original._retried && !isAuthPath) {
          original._retried = true;
          try {
            await this.refresh();
            return this.client.request(original);
          } catch {
            if (
              typeof window !== "undefined" &&
              !window.location.pathname.startsWith("/login") &&
              !window.location.pathname.startsWith("/change-password")
            ) {
              // A hard redirect is intentional here: the API client is outside
              // the React tree and must clear an expired session immediately.
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.assign(
                `/login?next=${encodeURIComponent(
                  window.location.pathname + window.location.search
                )}`
              );
            }
            throw new ApiClientError("Session expired", "UNAUTHORIZED");
          }
        }

        if (error.response?.data?.error) {
          throw new ApiClientError(
            error.response.data.error.message,
            error.response.data.error.code,
            error.response.data.error.details
          );
        }

        if (error.code === "ECONNABORTED") {
          throw new ApiClientError("Request timed out. Please try again.", "TIMEOUT");
        }

        if (!error.response) {
          throw new ApiClientError("Network error. Please check your connection.", "NETWORK_ERROR");
        }

        throw new ApiClientError(error.message || "An unexpected error occurred", "UNKNOWN_ERROR");
      }
    );
  }

  async refresh(): Promise<void> {
    if (!this.refreshing) {
      this.refreshing = axios
        .post(
          "/api/auth/refresh",
          {},
          {
            withCredentials: true,
            headers: unsafeMethod("POST")
              ? { [CSRF_HEADER]: readCookie(CSRF_COOKIE) ?? "" }
              : undefined,
          }
        )
        .then(() => undefined)
        .finally(() => {
          this.refreshing = null;
        });
    }
    return this.refreshing;
  }

  async get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    const response = await this.client.get<ApiSuccessResponse<T>>(url, { params });
    return response.data.data;
  }

  async post<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.post<ApiSuccessResponse<T>>(url, data);
    return response.data.data;
  }

  async postIdempotent<T>(url: string, data?: unknown, idempotencyKey?: string): Promise<T> {
    const key = idempotencyKey ?? (
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`
    );
    const response = await this.client.post<ApiSuccessResponse<T>>(url, data, {
      headers: { "Idempotency-Key": key },
    });
    return response.data.data;
  }

  async put<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.put<ApiSuccessResponse<T>>(url, data);
    return response.data.data;
  }

  async patch<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.patch<ApiSuccessResponse<T>>(url, data);
    return response.data.data;
  }

  async delete<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.delete<ApiSuccessResponse<T>>(url, { data });
    return response.data.data;
  }
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: unknown
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

export const apiClient = new ApiClient();
export default apiClient;
