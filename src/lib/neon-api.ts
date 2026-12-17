import { z } from "zod";

// ---------------------------------------------------------------------------
// Neon API client
// ---------------------------------------------------------------------------

// Loose objects: validate known fields while preserving any additional
// fields returned by the Neon API (e.g. `uri`, `operations`, branch state).
const BranchSchema = z.looseObject({
  id: z.string(),
  project_id: z.string(),
  parent_id: z.string().nullable().optional(),
  name: z.string(),
  parent_lsn: z.string().nullable().optional(),
  parent_timestamp: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  logical_size: z.number().optional(),
  physical_size: z.number().optional(),
  protected: z.boolean().optional(),
  default: z.boolean().optional(),
  current_state: z.string().optional(),
  expires_at: z.string().nullable().optional(),
  branch_type: z.string().optional(),
  state: z.string().optional(),
  cpu_seconds_used: z.number().optional(),
});

export const NeonApiResponseSchema = z.looseObject({
  branches: z.array(BranchSchema).optional(),
  branch: BranchSchema.optional(),
  uri: z.string().optional(),
  endpoints: z
    .array(
      z.looseObject({
        id: z.string(),
        host: z.string(),
        port: z.number().optional(),
        type: z.enum(["read_write", "read_only"]),
        branch_id: z.string(),
      })
    )
    .optional(),
  roles: z
    .array(
      z.looseObject({
        name: z.string(),
        password: z.string().optional(),
        protected: z.boolean().optional(),
        branch_id: z.string().optional(),
      })
    )
    .optional(),
  projects: z
    .array(
      z.looseObject({
        id: z.string(),
        name: z.string(),
        platform_id: z.string(),
        region_id: z.string(),
        created_at: z.string(),
        updated_at: z.string(),
      })
    )
    .optional(),
});

export type NeonApiResponse = z.infer<typeof NeonApiResponseSchema>;

export type NeonBranch = NonNullable<NeonApiResponse["branches"]>[0];

/** Maps an HTTP status code to a user-friendly guidance message. */
function statusHint(status: number): string {
  switch (status) {
    case 401:
      return (
        "Your API key is invalid or expired. Run `db auth` to set a new one, " +
        "or check your NEON_API_KEY environment variable."
      );
    case 403:
      return (
        "You don't have permission for this resource. " +
        "Check that your API key has the correct project access in the Neon Console."
      );
    case 404:
      return (
        "The resource was not found. " +
        "Verify your project ID and branch ID are correct."
      );
    case 409:
      return (
        "Conflict — the resource already exists or the operation conflicts with " +
        "the current state. Try a different name or check the branch state."
      );
    case 429:
      return (
        "Rate limit exceeded. Wait a moment and try again, " +
        "or check your usage at https://console.neon.tech."
      );
    default:
      if (status >= 500) {
        return (
          "Neon server error. This is usually temporary — try again in a few seconds. " +
          "Check https://status.neon.tech for ongoing incidents."
        );
      }
      return "An unexpected error occurred. Please try again.";
  }
}

export class NeonApiError extends Error {
  status: number;
  body: string;
  userMessage: string;

  constructor(status: number, body: string) {
    const detail = body ? ` — ${body}` : "";
    super(`Neon API returned ${status}${detail}`);
    this.status = status;
    this.body = body;
    this.userMessage = statusHint(status);
  }
}

export class NeonClient {
  private baseUrl = "https://console.neon.tech/api/v2";
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
      Accept: "application/json",
    };
    if (body) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      throw new NeonApiError(res.status, await res.text());
    }

    // 204 No Content
    if (res.status === 204) return undefined as unknown as T;

    const json = await res.json();
    return NeonApiResponseSchema.parse(json) as unknown as T;
  }

  // -- Projects ---------------------------------------------------------------

  async listProjects() {
    return this.request<NeonApiResponse>("GET", "/projects");
  }

  // -- Branches ---------------------------------------------------------------

  async listBranches(projectId: string) {
    return this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/branches`
    );
  }

  async getBranch(projectId: string, branchId: string) {
    return this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/branches/${branchId}`
    );
  }

  async createBranch(
    projectId: string,
    name: string,
    parentId?: string
  ) {
    const body: Record<string, unknown> = {
      endpoint: { type: "read_write" },
      branch: { name },
    };
    if (parentId) {
      (body.branch as Record<string, unknown>).parent_id = parentId;
    }

    return this.request<NeonApiResponse>(
      "POST",
      `/projects/${projectId}/branches`,
      body
    );
  }

  async deleteBranch(projectId: string, branchId: string) {
    return this.request<NeonApiResponse>(
      "DELETE",
      `/projects/${projectId}/branches/${branchId}`
    );
  }

  async updateBranch(
    projectId: string,
    branchId: string,
    updates: { name?: string; archived?: boolean; expires_at?: string | null }
  ) {
    return this.request<NeonApiResponse>(
      "PATCH",
      `/projects/${projectId}/branches/${branchId}`,
      { branch: updates }
    );
  }

  async setBranchExpiration(
    projectId: string,
    branchId: string,
    expiresAt: string | null
  ) {
    return this.updateBranch(projectId, branchId, { expires_at: expiresAt });
  }

  async setDefaultBranch(projectId: string, branchId: string) {
    return this.request<NeonApiResponse>(
      "POST",
      `/projects/${projectId}/branches/${branchId}/set_as_default`
    );
  }

  // -- Endpoints ---------------------------------------------------------------

  async listEndpoints(projectId: string) {
    return this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/endpoints`
    );
  }

  async getEndpoint(projectId: string, endpointId: string) {
    return this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/endpoints/${endpointId}`
    );
  }

  async createEndpoint(
    projectId: string,
    branchId: string,
    type: "read_write" | "read_only" = "read_write"
  ) {
    return this.request<NeonApiResponse>(
      "POST",
      `/projects/${projectId}/endpoints`,
      {
        endpoint: {
          branch_id: branchId,
          type,
        },
      }
    );
  }

  async deleteEndpoint(projectId: string, endpointId: string) {
    return this.request<NeonApiResponse>(
      "DELETE",
      `/projects/${projectId}/endpoints/${endpointId}`
    );
  }

  // -- Roles -------------------------------------------------------------------

  async listRoles(projectId: string, branchId: string) {
    return this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/branches/${branchId}/roles`
    );
  }

  /**
   * Fetch the canonical connection URI for a branch from the Neon API.
   * The API handles the correct database name, URL-encoded credentials,
   * and the pooled endpoint host when requested.
   */
  async getConnectionUri(
    projectId: string,
    branchId: string,
    options: { pooled?: boolean; databaseName?: string } = {}
  ): Promise<string> {
    const params = new URLSearchParams();
    if (options.pooled) params.set("pooled", "true");
    if (options.databaseName) params.set("database_name", options.databaseName);
    const qs = params.toString();
    const res = await this.request<NeonApiResponse>(
      "GET",
      `/projects/${projectId}/branches/${branchId}/connection_uri${qs ? `?${qs}` : ""}`
    );
    if (!res.uri) {
      throw new Error(
        `Neon API did not return a connection URI for branch ${branchId}`
      );
    }
    return res.uri;
  }

  /**
   * Build a Postgres connection string for a branch.
   */
  async getConnectionString(
    projectId: string,
    branchId: string,
    pooled = false
  ): Promise<string> {
    return this.getConnectionUri(projectId, branchId, { pooled });
  }
}
