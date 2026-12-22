import type { Mailer, Message, SendManyResult } from "./mailer.ts";

export type FakeMailer = Mailer & {
  // Every email that went out, from send and sendMany.
  sent: Message[];
  // Every call to sendMany, whatever its outcome.
  batches: { messages: Message[]; key: string }[];
  // What sendMany answers. Set it to choose an outcome; it stays until changed.
  manyResult: SendManyResult;
};

export function createFakeMailer(): FakeMailer {
  const fake: FakeMailer = {
    sent: [],
    batches: [],
    manyResult: { outcome: "sent", refused: [] },
    async send(message) {
      fake.sent.push(message);
    },
    async sendMany(messages, key) {
      const result = fake.manyResult;
      fake.batches.push({ messages, key });
      if (result.outcome === "sent") fake.sent.push(...messages.filter((_, i) => !result.refused.includes(i)));
      return result;
    },
  };
  return fake;
}
