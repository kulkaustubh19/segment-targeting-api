export type ApiMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type ApiCall<Request = unknown, Response = unknown> = {
  method: ApiMethod;
  endpoint: string;
  request: Request;
  response: Response;
  status: number;
  latencyMs: number;
};

export function mockCall<Request, Response>(method: ApiMethod, endpoint: string, request: Request, response: Response, status = 200, latencyMs = 24): ApiCall<Request, Response> {
  return { method, endpoint, request, response, status, latencyMs };
}

export type DecisionCandidate = { dealId: string; brandId: string; eligible: boolean; reason: string; bid: number };
