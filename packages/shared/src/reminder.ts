import { z } from "zod";

// One reminder the phone puts on its own calendar for a saved listing: the listing it opens, when it comes (ISO), and
// the words on the notification.
export const Reminder = z.object({
  id: z.string().min(1),
  at: z.iso.datetime(),
  title: z.string().min(1),
  body: z.string().min(1),
});
export type Reminder = z.infer<typeof Reminder>;
