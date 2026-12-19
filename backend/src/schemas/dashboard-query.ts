import { z } from "zod";

export const dashboardQuerySchema = z.strictObject({
  service: z.string().trim().min(1).toLowerCase().optional(),
  startDate: z.iso.date().optional(),
  endDate: z.iso.date().optional(),
  search: z.string().trim().toLowerCase().optional(),
}).refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate, {
  path: ["endDate"],
  message: "End date must be on or after start date",
});
