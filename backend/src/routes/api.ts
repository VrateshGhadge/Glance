import { Router, type ErrorRequestHandler } from "express";
import type { ApiErrorResponse, ServicesResponse } from "../../../shared/types.ts";
import { dashboardQuerySchema } from "../schemas/dashboard-query.ts";
import { buildDashboard } from "../services/dashboard.ts";
import type { ProcessedServiceUsage } from "../services/service-usage.ts";
import { summarizeByService } from "../services/usage-statistics.ts";

export function createApiRouter(dataset: ProcessedServiceUsage): Router {
  const router = Router();
  const services: ServicesResponse = {
    services: summarizeByService(dataset.records).map(({ service, regions }) => ({ service, regions })),
  };

  router.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  router.get("/services", (_request, response) => {
    response.json(services);
  });

  router.get("/dashboard", (request, response) => {
    const query = dashboardQuerySchema.safeParse(request.query);
    if (!query.success) {
      const error: ApiErrorResponse = {
        error: {
          code: "INVALID_QUERY",
          message: "Invalid dashboard query.",
          details: query.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
        },
      };
      response.status(400).json(error);
      return;
    }

    response.json(buildDashboard(dataset, query.data));
  });

  router.use((_request, response) => {
    const error: ApiErrorResponse = {
      error: { code: "NOT_FOUND", message: "API endpoint not found." },
    };
    response.status(404).json(error);
  });

  const handleError: ErrorRequestHandler = (error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }
    console.error(error);
    const body: ApiErrorResponse = {
      error: { code: "INTERNAL_ERROR", message: "The API could not complete the request." },
    };
    response.status(500).json(body);
  };
  router.use(handleError);

  return router;
}
