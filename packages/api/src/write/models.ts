// The Claude models the site asks for, in one place (2026-12-26, the author:
// "so we may have to upgrade our model"). Names and prices from Anthropic's
// models and pricing pages that day. A new version is changed here, after its
// migration guide is read: 5.6 takes no forced tool choice, no way to switch
// thinking off, no sampling settings, and refuses a conversation whose
// instructions or tools changed once its thinking is sent back.

export const OPUS = "claude-opus-5-6";
export const SONNET = "claude-sonnet-5-6";
export const HAIKU = "claude-haiku-5-5";

/** As a person reads them. */
export const OPUS_NAME = "Claude Opus 5.6";
export const SONNET_NAME = "Claude Sonnet 5.6";

/** Dollars per million tokens. Haiku's is for a request under 100,000 tokens;
 *  over that it is five times as much. */
export const SONNET_PRICE = { input: 2, output: 10 };
export const HAIKU_PRICE = { input: 0.1, output: 0.5 };
