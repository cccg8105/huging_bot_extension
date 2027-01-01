import crypto from "node:crypto";
import http from "node:http";
import type { ExecutionResultDTO, WorkflowDefinition } from "../src/modules/automation/workflow.types";
import type { BridgeCompletePayload, BridgeProgressPayload } from "./types";

export interface BridgeServerOptions {
  jobId: string;
  workflow: WorkflowDefinition;
  params: Record<string, string>;
  onProgress?: (payload: BridgeProgressPayload) => void;
}

export interface BridgeServerHandle {
  port: number;
  token: string;
  waitForCompletion: (timeoutMs: number) => Promise<ExecutionResultDTO>;
  close: () => Promise<void>;
}

function readJsonBody(req: http.IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf-8");
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

/** Levanta un servidor HTTP efimero en 127.0.0.1 con token Bearer de un solo uso [BR-01]. */
export async function startBridgeServer(
  options: BridgeServerOptions,
): Promise<BridgeServerHandle> {
  const token = crypto.randomBytes(24).toString("hex");
  let resolveCompletion!: (result: ExecutionResultDTO) => void;
  let rejectCompletion!: (err: Error) => void;
  let completed = false;

  const completionPromise = new Promise<ExecutionResultDTO>((resolve, reject) => {
    resolveCompletion = resolve;
    rejectCompletion = reject;
  });

  const server = http.createServer(async (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader !== `Bearer ${token}`) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "Unauthorized" }));
      return;
    }

    const url = req.url ?? "/";
    if (req.method === "GET" && url === "/job") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          jobId: options.jobId,
          workflow: options.workflow,
          params: options.params,
        }),
      );
      return;
    }

    if (req.method === "POST" && url === "/event") {
      try {
        const payload = (await readJsonBody(req)) as BridgeProgressPayload;
        options.onProgress?.(payload);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false }));
      }
      return;
    }

    if (req.method === "POST" && url === "/complete") {
      try {
        const payload = (await readJsonBody(req)) as BridgeCompletePayload;
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        if (!completed) {
          completed = true;
          resolveCompletion(payload.result);
        }
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false }));
      }
      return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "Not found" }));
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("No se pudo obtener el puerto efimero del bridge.");
  }

  return {
    port: address.port,
    token,
    waitForCompletion: (timeoutMs: number) =>
      new Promise<ExecutionResultDTO>((resolve, reject) => {
        const timer = setTimeout(() => {
          if (!completed) {
            completed = true;
            reject(new Error(`Timeout esperando respuesta de la extension (${timeoutMs}ms).`));
          }
        }, timeoutMs);

        completionPromise.then(
          (res) => {
            clearTimeout(timer);
            resolve(res);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          },
        );
      }),
    close: () =>
      new Promise<void>((resolve) => {
        if (!completed) {
          completed = true;
          rejectCompletion(new Error("Bridge cerrado antes de completar."));
        }
        server.close(() => resolve());
      }),
  };
}
