import { describe, it, expect, vi, afterEach } from "vitest";
import {
  NeonApiError,
  NeonClient,
  NeonApiResponseSchema,
} from "./neon-api.js";
import { z } from "zod";

describe("NeonApiResponse schema", () => {
  it("parses a valid list-branches response", () => {
    const data = {
      branches: [
        {
          id: "br-shiny-42",
          project_id: "proj-abc",
          name: "main",
          parent_lsn: null,
          parent_timestamp: null,
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2025-01-01T00:00:00Z",
        },
      ],
    };
    const parsed = NeonApiResponseSchema.parse(data);
    expect(parsed.branches).toHaveLength(1);
    expect(parsed.branches![0].name).toBe("main");
    expect(parsed.branches![0].id).toBe("br-shiny-42");
  });

  it("parses a valid create-branch response", () => {
    const data = {
      branch: {
        id: "br-new-1",
        project_id: "proj-abc",
        name: "feature/foo",
        parent_lsn: "0/1A2B3C",
        parent_timestamp: "2025-01-01T00:00:00Z",
        created_at: "2025-06-15T12:00:00Z",
        updated_at: "2025-06-15T12:00:00Z",
        logical_size: 1024,
        physical_size: 2048,
      },
    };
    const parsed = NeonApiResponseSchema.parse(data);
    expect(parsed.branch?.name).toBe("feature/foo");
    expect(parsed.branch?.parent_lsn).toBe("0/1A2B3C");
    expect(parsed.branch?.logical_size).toBe(1024);
  });

  it("rejects a branch with a missing required field", () => {
    // Missing 'name'
    const data = {
      branches: [
        {
          id: "br-1",
          project_id: "proj-1",
          // name omitted
          parent_lsn: null,
          parent_timestamp: null,
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2025-01-01T00:00:00Z",
        },
      ],
    };
    expect(() => NeonApiResponseSchema.parse(data)).toThrow(z.ZodError);
  });

  it("accepts endpoints in a response", () => {
    const data = {
      endpoints: [
        {
          id: "ep-cool-1",
          host: "ep-cool-1.cloud.neon.tech",
          port: 5432,
          type: "read_write" as const,
          branch_id: "br-shiny-42",
        },
      ],
    };
    const parsed = NeonApiResponseSchema.parse(data);
    expect(parsed.endpoints).toHaveLength(1);
    expect(parsed.endpoints![0].host).toContain("neon.tech");
  });

  it("rejects an invalid endpoint type", () => {
    const data = {
      endpoints: [
        {
          id: "ep-bad",
          host: "localhost",
          port: 5432,
          type: "superuser",
          branch_id: "br-1",
        },
      ],
    };
    expect(() => NeonApiResponseSchema.parse(data)).toThrow(z.ZodError);
  });

  it("parses a valid roles response", () => {
    const data = {
      roles: [
        {
          name: "dbuser",
          password: "secret123",
          protected: false,
          branch_id: "br-1",
        },
      ],
    };
    const parsed = NeonApiResponseSchema.parse(data);
    expect(parsed.roles![0].name).toBe("dbuser");
    expect(parsed.roles![0].password).toBe("secret123");
  });

  it("parses a valid projects response", () => {
    const data = {
      projects: [
        {
          id: "proj-test",
          name: "Test Project",
          platform_id: "aws-us-east-2",
          region_id: "aws-us-east-2",
          created_at: "2025-01-01T00:00:00Z",
          updated_at: "2025-06-01T00:00:00Z",
        },
      ],
    };
    const parsed = NeonApiResponseSchema.parse(data);
    expect(parsed.projects).toHaveLength(1);
    expect(parsed.projects![0].platform_id).toBe("aws-us-east-2");
  });

  it("allows all sub-fields to be absent (empty response)", () => {
    const parsed = NeonApiResponseSchema.parse({});
    expect(parsed.branches).toBeUndefined();
    expect(parsed.branch).toBeUndefined();
    expect(parsed.endpoints).toBeUndefined();
    expect(parsed.roles).toBeUndefined();
    expect(parsed.projects).toBeUndefined();
  });
});

describe("NeonApiError", () => {
  it("stores status and body", () => {
    const err = new NeonApiError(401, '{"message":"Unauthorized"}');
    expect(err.status).toBe(401);
    expect(err.body).toBe('{"message":"Unauthorized"}');
    expect(err.message).toBe(
      'Neon API returned 401 — {"message":"Unauthorized"}'
    );
  });

  it("is an instance of Error", () => {
    const err = new NeonApiError(500, "Internal Server Error");
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(NeonApiError);
  });

  it("handles empty body", () => {
    const err = new NeonApiError(204, "");
    expect(err.status).toBe(204);
    expect(err.body).toBe("");
  });

  it("handles common HTTP error codes", () => {
    const cases = [
      { status: 400, body: "Bad Request" },
      { status: 401, body: "Unauthorized" },
      { status: 403, body: "Forbidden" },
      { status: 404, body: "Not Found" },
      { status: 409, body: "Conflict" },
      { status: 429, body: "Too Many Requests" },
      { status: 503, body: "Service Unavailable" },
    ];

    for (const { status, body } of cases) {
      const err = new NeonApiError(status, body);
      expect(err.status).toBe(status);
      expect(err.body).toBe(body);
      expect(err.message).toBe(`Neon API returned ${status} — ${body}`);
    }
  });
});

describe("NeonApiResponse schema — additional fields", () => {
  it("preserves fields not listed in the schema", () => {
    const parsed = NeonApiResponseSchema.parse({
      branch: {
        id: "br-1",
        project_id: "proj-1",
        name: "main",
        created_at: "2025-01-01T00:00:00Z",
        updated_at: "2025-01-01T00:00:00Z",
        branch_type: "primary",
        state: "ready",
        cpu_seconds_used: 12,
        custom_future_field: "kept",
      },
      operations: [{ id: "op-1", status: "finished" }],
    });
    expect(parsed.branch?.branch_type).toBe("primary");
    expect(parsed.branch?.state).toBe("ready");
    expect(parsed.branch?.cpu_seconds_used).toBe(12);
    expect((parsed.branch as Record<string, unknown>).custom_future_field).toBe("kept");
    expect((parsed as Record<string, unknown>).operations).toEqual([
      { id: "op-1", status: "finished" },
    ]);
  });

  it("accepts a connection URI response", () => {
    const parsed = NeonApiResponseSchema.parse({
      uri: "postgresql://user:pass@ep-cool.neon.tech/neondb?sslmode=require",
    });
    expect(parsed.uri).toContain("/neondb");
  });
});

describe("NeonClient.getConnectionString", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests the connection_uri endpoint and returns the API URI", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        uri: "postgresql://neondb_owner:p%40ss@ep-cool.neon.tech/neondb?sslmode=require",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new NeonClient("test-key");
    const uri = await client.getConnectionString("proj-1", "br-1");

    expect(uri).toBe(
      "postgresql://neondb_owner:p%40ss@ep-cool.neon.tech/neondb?sslmode=require"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://console.neon.tech/api/v2/projects/proj-1/branches/br-1/connection_uri"
    );
    expect(init.method).toBe("GET");
    expect(init.headers.Authorization).toBe("Bearer test-key");
  });

  it("passes pooled=true when a pooled connection is requested", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        uri: "postgresql://user:pass@ep-cool-pooler.neon.tech/neondb?sslmode=require",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const client = new NeonClient("test-key");
    await client.getConnectionString("proj-1", "br-1", true);

    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://console.neon.tech/api/v2/projects/proj-1/branches/br-1/connection_uri?pooled=true"
    );
  });

  it("throws a clear error when the API response has no uri", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
      })
    );

    const client = new NeonClient("test-key");
    await expect(
      client.getConnectionString("proj-1", "br-1")
    ).rejects.toThrow(/did not return a connection URI/);
  });
});

describe("NeonClient", () => {
  it("constructs with an API key", () => {
    const client = new NeonClient("test-key-123");
    expect(client).toBeInstanceOf(NeonClient);
  });

  it("builds correct request URLs", () => {
    const client = new NeonClient("key");
    const base = "https://console.neon.tech/api/v2";

    // Check the baseUrl is set correctly by inspecting the URL construction
    // through the private baseUrl (we trust our class internals)
    expect((client as any).baseUrl).toBe(base);
    expect((client as any).apiKey).toBe("key");
  });
});
