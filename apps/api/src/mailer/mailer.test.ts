import { afterEach, describe, expect, it, vi } from "vitest";
import { createFakeMailer } from "./fake.ts";
import { createResendMailer } from "./resend.ts";

const message = { to: "a@example.com", subject: "Hi", text: "Hello" };

describe("fake mailer", () => {
  it("records what it is asked to send", async () => {
    const mailer = createFakeMailer();
    await mailer.send(message);
    expect(mailer.sent).toEqual([message]);
  });

  it("records each batch with its key and the emails that went out", async () => {
    const mailer = createFakeMailer();
    const other = { ...message, to: "b@example.com" };
    expect(await mailer.sendMany([message, other], "k1")).toEqual({ outcome: "sent", refused: [] });
    mailer.manyResult = { outcome: "sent", refused: [0] };
    expect(await mailer.sendMany([message, other], "k2")).toEqual({ outcome: "sent", refused: [0] });
    expect(mailer.batches).toEqual([
      { messages: [message, other], key: "k1" },
      { messages: [message, other], key: "k2" },
    ]);
    expect(mailer.sent).toEqual([message, other, other]);
  });

  it.each([
    { outcome: "refused", status: 403 },
    { outcome: "unknown", status: null },
  ] as const)("answers $outcome when told to", async (result) => {
    const mailer = createFakeMailer();
    mailer.manyResult = result;
    expect(await mailer.sendMany([message], "k")).toEqual(result);
    expect(mailer.batches).toHaveLength(1);
    expect(mailer.sent).toEqual([]);
  });
});

describe("resend mailer", () => {
  afterEach(() => vi.restoreAllMocks());

  it("posts to Resend with the bearer key", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    await createResendMailer("re_secret_key", fetcher as unknown as typeof fetch, "App <app@example.com>").send(
      message,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer re_secret_key");
    expect(JSON.parse(String(init.body))).toEqual({
      from: "App <app@example.com>",
      to: ["a@example.com"],
      subject: "Hi",
      text: "Hello",
    });
  });

  it("sends the page version and extra headers when given", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    const headers = { "List-Unsubscribe": "<https://example.com/stop>" };
    await createResendMailer("k", fetcher as unknown as typeof fetch).send({
      ...message,
      html: "<p>Hello</p>",
      headers,
    });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({ text: "Hello", html: "<p>Hello</p>", headers });
  });

  it("never logs the key and keeps it out of error messages", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const ok = vi.fn(async () => new Response("{}", { status: 200 }));
    await createResendMailer("re_secret_key", ok as unknown as typeof fetch).send(message);

    const failing = vi.fn(async () => new Response("bad key re_secret_key", { status: 401 }));
    const error = await createResendMailer("re_secret_key", failing as unknown as typeof fetch)
      .send(message)
      .then(
        () => null,
        (e: Error) => e,
      );
    expect(error).toBeInstanceOf(Error);
    expect(String(error?.message)).not.toContain("re_secret_key");
    expect(String(error?.message)).toContain("401");
    for (const spy of spies) expect(JSON.stringify(spy.mock.calls)).not.toContain("re_secret_key");
  });

  it("logs Resend's quota headers as one resend-quota line", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetcher = vi.fn(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "x-resend-daily-quota": "12", "x-resend-monthly-quota": "340" },
        }),
    );
    await createResendMailer("re_secret_key", fetcher as unknown as typeof fetch).send(message);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0]?.[0] as string)).toEqual({ kind: "resend-quota", daily: 12, monthly: 340 });
  });

  it("logs null for a header that is not an integer, and nothing when both are missing", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const odd = vi.fn(async () => new Response("{}", { status: 200, headers: { "x-resend-daily-quota": "lots" } }));
    await createResendMailer("k", odd as unknown as typeof fetch).send(message);
    expect(JSON.parse(log.mock.calls[0]?.[0] as string)).toEqual({ kind: "resend-quota", daily: null, monthly: null });
    log.mockClear();
    const none = vi.fn(async () => new Response("{}", { status: 200 }));
    await createResendMailer("k", none as unknown as typeof fetch).send(message);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("resend mailer, many at once", () => {
  afterEach(() => vi.restoreAllMocks());

  const from = "App <app@example.com>";
  const many = ["a", "b", "c"].map((name) => ({
    to: `${name}@example.com`,
    subject: `Hi ${name}`,
    text: `Hello ${name}`,
    html: `<p>Hello ${name}</p>`,
    headers: { "List-Unsubscribe": `<https://example.com/stop/${name}>` },
  }));
  const ids = { data: [{ id: "1" }, { id: "2" }, { id: "3" }] };
  const mailerWith = (fetcher: () => Promise<Response>, limitMs?: number) =>
    createResendMailer("re_secret_key", fetcher as unknown as typeof fetch, from, limitMs);
  const answering = (body: unknown, init: ResponseInit) =>
    mailerWith(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), init));

  it("posts one batch in which each email names only its own person", async () => {
    const fetcher = vi.fn(async () => Response.json(ids));
    expect(await mailerWith(fetcher).sendMany(many, "weekly/1")).toEqual({ outcome: "sent", refused: [] });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails/batch");
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("authorization")).toBe("Bearer re_secret_key");
    expect(headers.get("idempotency-key")).toBe("weekly/1");
    expect(headers.get("x-batch-validation")).toBe("permissive");
    expect(JSON.parse(String(init.body))).toEqual(many.map((m) => ({ ...m, from, to: [m.to] })));
  });

  it("gives the positions of the emails Resend refused", async () => {
    const errors = [{ index: 1, message: "Invalid `to` field: b@example.com" }];
    const mailer = answering({ data: [{ id: "1" }, { id: "3" }], errors }, { status: 200 });
    expect(await mailer.sendMany(many, "k")).toEqual({ outcome: "sent", refused: [1] });
  });

  it("leaves out positions that are not in the batch, and repeats", async () => {
    const errors = [2, 0, 2, 3, -1].map((index) => ({ index, message: "no" }));
    const mailer = answering({ data: [], errors }, { status: 200 });
    expect(await mailer.sendMany(many, "k")).toEqual({ outcome: "sent", refused: [2, 0] });
  });

  it.each(["not json", "null", '{"errors":"odd"}'])("counts a 200 as sent when its body reads %s", async (body) => {
    expect(await answering(body, { status: 200 }).sendMany(many, "k")).toEqual({ outcome: "sent", refused: [] });
  });

  it.each([400, 403, 422, 429])("says nothing was sent after %i", async (status) => {
    expect(await answering("no", { status }).sendMany(many, "k")).toEqual({ outcome: "refused", status });
  });

  it.each([304, 408, 409, 500, 503])("says it may have been sent after %i", async (status) => {
    // A 304 may not have a body.
    const mailer = mailerWith(async () => new Response(null, { status }));
    expect(await mailer.sendMany(many, "k")).toEqual({ outcome: "unknown", status });
  });

  it("says it may have been sent after a lost connection", async () => {
    const mailer = mailerWith(async () => {
      throw new TypeError("Network connection lost.");
    });
    expect(await mailer.sendMany(many, "k")).toEqual({ outcome: "unknown", status: null });
  });

  // Never answers; ends only when the call's own time limit does.
  const silent = ((_url: string, init: RequestInit) =>
    new Promise((_, reject) => {
      init.signal?.addEventListener("abort", () => reject(init.signal?.reason));
    })) as unknown as () => Promise<Response>;

  it("says it may have been sent when no answer comes in time", async () => {
    expect(await mailerWith(silent, 20).sendMany(many, "k")).toEqual({ outcome: "unknown", status: null });
  });

  it("waits 20 seconds for an answer", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
    await mailerWith(async () => Response.json(ids)).sendMany(many, "k");
    expect(limit).toHaveBeenCalledExactlyOnceWith(20_000);
  });

  it("sends 100 in one call, and makes no call for 101 or for none", async () => {
    const fetcher = vi.fn(async () => Response.json({ data: [] }));
    const mailer = mailerWith(fetcher);
    const people = Array.from({ length: 101 }, (_, i) => ({ ...message, to: `p${i}@example.com` }));
    expect(await mailer.sendMany(people, "k")).toEqual({ outcome: "refused", status: null });
    expect(await mailer.sendMany([], "k")).toEqual({ outcome: "sent", refused: [] });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await mailer.sendMany(people.slice(0, 100), "k")).toEqual({ outcome: "sent", refused: [] });
    const [, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toHaveLength(100);
  });

  it.each([200, 429])("logs the resend-quota line after %i", async (status) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const headers = { "x-resend-daily-quota": "12", "x-resend-monthly-quota": "340" };
    await answering(ids, { status, headers }).sendMany(many, "k");
    expect(log.mock.calls).toEqual([[JSON.stringify({ kind: "resend-quota", daily: 12, monthly: 340 })]]);
  });

  it("keeps the key, addresses and Resend's words out of results and logs", async () => {
    const spies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const words = "re_secret_key a@example.com went wrong";
    const results = await Promise.all([
      answering({ data: [], errors: [{ index: 0, message: words }] }, { status: 200 }).sendMany(many, "k"),
      answering(words, { status: 403 }).sendMany(many, "k"),
      answering(words, { status: 500 }).sendMany(many, "k"),
      mailerWith(async () => {
        throw new Error(words);
      }).sendMany(many, "k"),
    ]);
    const seen = JSON.stringify([results, spies.map((spy) => spy.mock.calls)]);
    for (const secret of ["re_secret_key", "example.com", "went wrong"]) expect(seen).not.toContain(secret);
  });
});
