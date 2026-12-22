import { z } from "zod";

// The part of Resend's reply to POST /emails/batch that we use, when it is asked for permissive validation:
// index is the position in the batch of an email it refused. Its message can hold an address, so it is not kept.
export const ResendBatchReply = z.object({
  errors: z.array(z.object({ index: z.number().int() })).default([]),
});
export type ResendBatchReply = z.infer<typeof ResendBatchReply>;
