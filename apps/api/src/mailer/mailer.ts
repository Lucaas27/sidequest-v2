export type Message = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  // Extra email headers, such as List-Unsubscribe.
  headers?: Record<string, string>;
};

export type SendManyResult =
  // The batch went out, except the messages at these positions.
  | { outcome: "sent"; refused: number[] }
  // Nothing was sent. The status is null when no call was made.
  | { outcome: "refused"; status: number | null }
  // It may have been sent. The status is null when no answer came.
  | { outcome: "unknown"; status: number | null };

// All email goes through this interface so providers can be swapped and tests can use a fake.
export type Mailer = {
  send(message: Message): Promise<void>;
  // Sends up to 100 separate emails in one call. A failed call is a result and does not throw.
  // The same key with the same messages is sent only once within 24 hours.
  sendMany(messages: Message[], key: string): Promise<SendManyResult>;
};
