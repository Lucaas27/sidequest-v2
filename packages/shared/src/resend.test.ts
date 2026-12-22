import { describe, expect, it } from "vitest";
import { ResendBatchReply } from "./resend.ts";

describe("ResendBatchReply", () => {
  it("reads the positions of refused emails", () => {
    const errors = [{ index: 1, message: "Invalid `to` field" }];
    expect(ResendBatchReply.parse({ data: [{ id: "1" }], errors }).errors).toEqual([{ index: 1 }]);
  });

  it("reads a reply without errors", () => {
    expect(ResendBatchReply.parse({ data: [{ id: "1" }] }).errors).toEqual([]);
  });

  it("refuses errors without a whole-number position", () => {
    expect(ResendBatchReply.safeParse({ errors: [{ message: "no" }] }).success).toBe(false);
    expect(ResendBatchReply.safeParse({ errors: [{ index: 1.5 }] }).success).toBe(false);
  });
});
