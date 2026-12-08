import axios, { AxiosError, AxiosInstance } from "axios";

export interface ApiSuccessResponse<T = any> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export type ApiResponse<T = any> = ApiSuccessResponse<T> | ApiErrorResponse;

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: "/api",
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    this.client.interceptors.response.use(
      (response) => {
        if (response.data.success === false) {
          throw new ApiClientError(
            response.data.error.message,
            response.data.error.code,
            response.data.error.details
          );
        }
        return response;
      },
      (error: AxiosError<ApiErrorResponse>) => {
        if (error.response?.data?.error) {
          throw new ApiClientError(
            error.response.data.error.message,
            error.response.data.error.code,
            error.response.data.error.details
          );
        }

        if (error.code === "ECONNABORTED") {
          throw new ApiClientError("Request timeout", "TIMEOUT");
        }

        if (!error.response) {
          throw new ApiClientError("Network error", "NETWORK_ERROR");
        }

        throw new ApiClientError(error.message || "An unexpected error occurred", "UNKNOWN_ERROR");
      }
    );
  }

  async get<T = any>(url: string, params?: Record<string, any>) {
    const response = await this.client.get<ApiSuccessResponse<T>>(url, { params });
    return response.data.data;
  }

  async post<T = any>(url: string, data?: any) {
    const response = await this.client.post<ApiSuccessResponse<T>>(url, data);
    return response.data.data;
  }

  async put<T = any>(url: string, data?: any) {
    const response = await this.client.put<ApiSuccessResponse<T>>(url, data);
    return response.data.data;
  }

  async delete<T = any>(url: string) {
    const response = await this.client.delete<ApiSuccessResponse<T>>(url);
    return response.data.data;
  }
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public code?: string,
    public details?: any
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

const apiClient = new ApiClient();
export default apiClient;
