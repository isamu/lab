// A Fetcher (fetch-page.ts) on node:https instead of Node's fetch. Node's fetch (undici) always
// sends a Sec-Fetch-Mode header, and web.archive.org answers any request carrying one with HTTP 429; node:https sends
// only the headers it is given. Redirects are followed and a compressed body is decoded, as fetch would.
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { pipeline, Readable, type Transform } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import type { Fetcher } from "./fetch-page.ts";

const MAX_REDIRECTS = 10;
const REDIRECT_MIN = 300;
const REDIRECT_MAX = 399;
const ACCEPT_ENCODING = "gzip, deflate, br";
/** Headers that describe the encoded body; they no longer hold once it is decoded. */
const ENCODED_BODY_HEADERS = new Set(["content-encoding", "content-length"]);

const DECODERS: Readonly<Record<string, () => Transform>> = {
  gzip: createGunzip,
  "x-gzip": createGunzip,
  deflate: createInflate,
  br: createBrotliDecompress,
};

const isRedirect = (status: number, location: string | undefined): location is string =>
  status >= REDIRECT_MIN && status <= REDIRECT_MAX && location !== undefined;

const responseHeaders = (message: IncomingMessage): Headers => {
  const headers = new Headers();
  Object.entries(message.headers).forEach(([name, value]) => {
    if (value === undefined || ENCODED_BODY_HEADERS.has(name)) return;
    (Array.isArray(value) ? value : [value]).forEach((item) => headers.append(name, item));
  });
  return headers;
};

const decodedBody = (message: IncomingMessage): Readable => {
  const encoding = (message.headers["content-encoding"] ?? "identity").trim().toLowerCase();
  if (encoding === "identity") return message;
  const decoder = DECODERS[encoding];
  if (decoder === undefined) throw new Error(`unsupported content-encoding: ${encoding}`);
  // The callback is required; an error still reaches the reader, because pipeline destroys the decoder with it.
  return pipeline(message, decoder(), () => undefined);
};

const getOnce = (url: string, signal: AbortSignal, userAgent: string): Promise<IncomingMessage> =>
  new Promise((resolve, reject) => {
    const send = new URL(url).protocol === "http:" ? httpRequest : httpsRequest;
    const outgoing = send(url, { method: "GET", headers: { "user-agent": userAgent, "accept-encoding": ACCEPT_ENCODING }, signal }, resolve);
    outgoing.on("error", reject);
    outgoing.end();
  });

const follow = async (url: string, signal: AbortSignal, userAgent: string, redirectsLeft: number): Promise<Response> => {
  const message = await getOnce(url, signal, userAgent);
  const status = message.statusCode ?? 0;
  if (!isRedirect(status, message.headers.location)) {
    const body = Readable.toWeb(decodedBody(message));
    return new Response(body, { status, headers: responseHeaders(message) });
  }
  message.resume();
  if (redirectsLeft === 0) throw new Error(`${url}: more than ${MAX_REDIRECTS} redirects`);
  return follow(new URL(message.headers.location, url).href, signal, userAgent, redirectsLeft - 1);
};

/** A Fetcher that names itself to the server as userAgent. */
export const httpsFetcherAs =
  (userAgent: string): Fetcher =>
  (url, init) =>
    follow(url, init.signal, userAgent, MAX_REDIRECTS);
