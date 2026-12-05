import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isMissingPackage, loadSdk, SDK_PACKAGES } from "../packages/chaff/src/backends/sdk-import.ts";
import { loadBackend } from "../packages/chaff/src/judge.ts";

/** The error Node throws for a package that is not installed, as it words it. */
const notFound = (name: string, code = "ERR_MODULE_NOT_FOUND"): Error =>
  Object.assign(new Error(`Cannot find package '${name}' imported from /work/node_modules/chaffjs/dist/backends/openai.js`), { code });

describe("loadSdk: a package that is not installed becomes a value", () => {
  it("returns the module when the import succeeds", async () => {
    const module = { default: "sdk" };
    assert.deepEqual(await loadSdk("openai", () => Promise.resolve(module)), { loaded: module });
  });

  it("names the package when Node cannot find it", async () => {
    assert.deepEqual(await loadSdk("openai", () => Promise.reject(notFound("openai"))), { missing: "openai" });
    assert.deepEqual(await loadSdk("@anthropic-ai/sdk", () => Promise.reject(notFound("@anthropic-ai/sdk"))), { missing: "@anthropic-ai/sdk" });
  });

  it("throws a package missing inside the SDK: that is a broken install, not one to add", async () => {
    const inner = notFound("formdata-node");
    await assert.rejects(
      () => loadSdk("openai", () => Promise.reject(inner)),
      (error) => error === inner,
    );
  });

  it("throws every other failure as it is", async () => {
    const failures: unknown[] = [new SyntaxError("Unexpected token"), notFound("openai", "ERR_PACKAGE_PATH_NOT_EXPORTED"), "a string", undefined, null];
    for (const failure of failures) {
      await assert.rejects(
        () => loadSdk("openai", () => Promise.reject(failure)),
        (error) => error === failure,
      );
    }
  });
});

describe("isMissingPackage", () => {
  it("needs both Node's code and the package's own name", () => {
    assert.equal(isMissingPackage(notFound("openai"), "openai"), true);
    assert.equal(isMissingPackage(notFound("openai-extra"), "openai"), false);
    assert.equal(isMissingPackage(notFound("openai", "ENOENT"), "openai"), false);
    assert.equal(isMissingPackage({ code: "ERR_MODULE_NOT_FOUND", message: 42 }, "openai"), false);
    assert.equal(isMissingPackage({ code: "ERR_MODULE_NOT_FOUND" }, "openai"), false);
    assert.equal(isMissingPackage(new Error("Cannot find package 'openai'"), "openai"), false);
    [undefined, null, "openai", 0].forEach((value) => assert.equal(isMissingPackage(value, "openai"), false));
  });
});

describe("loadBackend", () => {
  it("names each backend's package when its import fails as Node's does", async () => {
    const missing = () => Promise.reject(notFound(SDK_PACKAGES.openai));
    assert.deepEqual(await loadBackend({ backend: "openai", importers: { openai: missing } }), { missing: "openai" });
    const anthropicMissing = () => Promise.reject(notFound(SDK_PACKAGES.anthropic));
    assert.deepEqual(await loadBackend({ backend: "anthropic", importers: { anthropic: anthropicMissing } }), { missing: "@anthropic-ai/sdk" });
  });

  it("loads the installed SDKs and reads their errors", async () => {
    const [openai, anthropic] = await Promise.all([loadBackend({ backend: "openai" }), loadBackend({ backend: "anthropic" })]);
    assert.ok("loaded" in openai && "loaded" in anthropic);
    const OpenAI = (await import("openai")).default;
    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    assert.equal(openai.loaded.isAuthFailure(new OpenAI.AuthenticationError(401, undefined, "unauthorized", new Headers())), true);
    assert.equal(anthropic.loaded.describeFailure(new Anthropic.RateLimitError(429, undefined, "slow down", new Headers()))?.kind, "quota");
    assert.equal(anthropic.loaded.describeFailure(new Error("ECONNREFUSED")), undefined);
  });
});
