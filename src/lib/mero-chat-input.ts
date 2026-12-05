export type MeroConversationMessage =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string };

export type TrustedMeroMessage = Extract<MeroConversationMessage, { role: "user" }>;

/** Treat browser-supplied assistant replies as untrusted; only user turns become model history. */
export function filterTrustedMeroHistory(
  messages: readonly MeroConversationMessage[],
): TrustedMeroMessage[] {
  return messages
    .filter((message): message is TrustedMeroMessage => message.role === "user")
    .slice(-20);
}