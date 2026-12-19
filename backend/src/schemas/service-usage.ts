import { z } from "zod";

const label = z.string().refine((value) => value.trim().length > 0, {
  message: "Expected a non-blank label",
});

export const serviceUsageRowsSchema = z.array(z.unknown());

export const serviceUsageRecordSchema = z.strictObject({
  date: z.iso.date(),
  service: label,
  region: label,
  requests: z.int().nonnegative(),
  errors: z.int().nonnegative(),
  p95_ms: z.number().nonnegative().nullish(),
  cost_usd: z.number(),
}).refine((record) => record.errors <= record.requests, {
  path: ["errors"],
  message: "Errors cannot exceed requests",
});

export type SourceUsageRecord = z.infer<typeof serviceUsageRecordSchema>;
