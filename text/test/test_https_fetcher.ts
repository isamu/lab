import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { httpsFetcherAs } from "../packages/chaff/src/html/https-fetcher.ts";

const NOT_FOUND = 404;
const httpsFetcher = httpsFetcherAs("chaff-test");
const FOUND = 302;

const listen = async (server: Server): Promise<string> => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address: AddressInfo | string | null = server.address();
  if (address === null || typeof address === "string") throw new Error("no port");
  return `http://127.0.0.1:${address.port}`;
};

const withServer = async (run: (base: string, seen: IncomingHttpHeaders[]) => Promise<void>): Promise<void> => {
  const seen: IncomingHttpHeaders[] = [];
  const server = createServer((request, response) => {
    seen.push(request.headers);
    if (request.url === "/old") {
      response.writeHead(FOUND, { location: "/new" }).end();
    } else if (request.url === "/loop") {
      response.writeHead(FOUND, { location: "/loop" }).end();
    } else if (request.url === "/gzip") {
      response.writeHead(200, { "content-encoding": "gzip" }).end(gzipSync("圧縮した本文"));
    } else if (request.url === "/br") {
      response.writeHead(200, { "content-encoding": "br" }).end(brotliCompressSync("compressed text"));
    } else if (request.url === "/broken") {
      response.writeHead(200, { "content-encoding": "gzip" }).end("not gzip");
    } else if (request.url === "/new") {
      response.writeHead(200, { "content-type": "text/plain; charset=utf-8" }).end("本文 text");
    } else {
      response.writeHead(NOT_FOUND).end("missing");
    }
  });
  try {
    await run(await listen(server), seen);
  } finally {
    server.close();
  }
};

const signal = (): AbortSignal => new AbortController().signal;

test("httpsFetcher follows a redirect and returns the body with its content type", async () => {
  await withServer(async (base) => {
    const response = await httpsFetcher(`${base}/old`, { signal: signal() });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "text/plain; charset=utf-8");
    assert.equal(await response.text(), "本文 text");
  });
});

test("httpsFetcher sends no Sec-Fetch-Mode header, which web.archive.org answers with 429", async () => {
  await withServer(async (base, seen) => {
    await (await httpsFetcher(`${base}/new`, { signal: signal() })).text();
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.["sec-fetch-mode"], undefined);
    assert.equal(seen[0]?.["user-agent"], "chaff-test");
  });
});

test("httpsFetcher passes an error status through for the caller to report", async () => {
  await withServer(async (base) => {
    const response = await httpsFetcher(`${base}/gone`, { signal: signal() });
    assert.equal(response.status, NOT_FOUND);
    assert.equal(response.ok, false);
  });
});

test("httpsFetcher stops on a redirect loop", async () => {
  await withServer(async (base) => {
    await assert.rejects(httpsFetcher(`${base}/loop`, { signal: signal() }), /redirects/);
  });
});

test("httpsFetcher rejects when the signal is aborted", async () => {
  await withServer(async (base) => {
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(httpsFetcher(`${base}/new`, { signal: controller.signal }));
  });
});

test("httpsFetcher decodes a gzip or brotli body and drops the headers of the encoded body", async () => {
  await withServer(async (base, seen) => {
    const gzipped = await httpsFetcher(`${base}/gzip`, { signal: signal() });
    assert.equal(await gzipped.text(), "圧縮した本文");
    assert.equal(gzipped.headers.get("content-encoding"), null);
    assert.equal(gzipped.headers.get("content-length"), null);
    assert.equal(await (await httpsFetcher(`${base}/br`, { signal: signal() })).text(), "compressed text");
    assert.match(String(seen[0]?.["accept-encoding"]), /gzip/);
  });
});

test("httpsFetcher fails the read of a body that does not decode", async () => {
  await withServer(async (base) => {
    const response = await httpsFetcher(`${base}/broken`, { signal: signal() });
    await assert.rejects(response.text());
  });
});
