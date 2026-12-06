import type OpenAI from "openai";
import { toFailure } from "./types.ts";
import type { Failure, Judge, LoadedBackend, Prompt } from "./types.ts";
import type { Texts } from "../ui.ts";

type OpenAIResponse = { readonly choices: readonly { readonly message: { readonly content: string | null } }[] };

/** judge が使うのは chat.completions.create だけ。最小の面だけを要求する。 */
export type OpenAIClient = {
  readonly chat: { readonly completions: { readonly create: (params: OpenAI.ChatCompletionCreateParamsNonStreaming) => Promise<OpenAIResponse> } };
};

export const hasCredentials = (): boolean => (process.env["OPENAI_API_KEY"] ?? "").length > 0;

export type OpenAIModule = typeof import("openai");

/** Loaded only when this backend is chosen: plain lint never needs the SDK, so chaff does not install it. */
export const importSdk = (): Promise<OpenAIModule> => import("openai");

const isAuthFailure = (sdk: OpenAIModule, error: unknown): boolean => error instanceof sdk.default.APIError && error.status === 401;

/** API が返した失敗だけを拾う。ネットワーク断やコードの誤りは、握りつぶさずそのまま投げる。 */
const describeFailure = (sdk: OpenAIModule, error: unknown): Failure | undefined => {
  if (!(error instanceof sdk.default.APIError)) return undefined;
  const raw: { status: unknown; message: unknown } = error;
  return toFailure(raw);
};

/**
 * 同じ JSON schema をそのまま使う。包みかたが違うだけで、返させる形は provider で変えない。
 * 変えると、provider を替えたときに判定の意味まで変わる。
 */
const judge =
  (sdk: OpenAIModule, client?: OpenAIClient): Judge =>
  async (prompt: Prompt): Promise<string> => {
    const openai: OpenAIClient = client ?? new sdk.default();
    const response = await openai.chat.completions.create({
      model: prompt.model,
      messages: [
        { role: "system", content: prompt.system },
        { role: "user", content: prompt.user },
      ],
      response_format: { type: "json_schema", json_schema: { name: "verdict", schema: prompt.schema, strict: true } },
    });
    const body = response.choices[0]?.message.content;
    if (body === null || body === undefined) throw new Error("判定が返りませんでした");
    return body;
  };

export const SETUP_HINT: Texts<string> = { ja: "OPENAI_API_KEY を設定してください。", en: "Set OPENAI_API_KEY." };

export const backendOf = (sdk: OpenAIModule, client?: OpenAIClient): LoadedBackend => ({
  judge: judge(sdk, client),
  isAuthFailure: (error) => isAuthFailure(sdk, error),
  describeFailure: (error) => describeFailure(sdk, error),
});
