/**
 * API client module for ShineShop.
 */

export interface HealthResponse {
  status: string;
  version: string;
  service: string;
}

export interface ApiError {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiErrorEnvelope {
  error: ApiError;
}

/**
 * Fetch service health status.
 */
export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health', {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
    },
  });

  if (!response.ok) {
    let errorMessage = `Server error (${response.status})`;
    try {
      const data = (await response.json()) as ApiErrorEnvelope;
      if (data?.error?.message) {
        errorMessage = data.error.message;
      }
    } catch {
      // Fallback to generic message
    }
    throw new Error(errorMessage);
  }

  return (await response.json()) as HealthResponse;
}
