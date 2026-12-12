import { Router } from "express";
import crypto from "crypto";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { buildMcpServer } from "../mcp/server.js";

const router = Router();

// Constant-time secret comparison
function secretOk(given) {
  const expected = process.env.MCP_SECRET || "";
  const a = Buffer.from(String(given));
  const b = Buffer.from(expected);
  return expected.length >= 16 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post("/:secret", async (req, res) => {
  if (!secretOk(req.params.secret)) return res.status(401).json({ error: "Unauthorized" });
  try {
    const server = buildMcpServer();
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error("MCP error:", e);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null });
    }
  }
});

// Stateless mode: no GET (SSE) or DELETE
const notAllowed = (req, res) =>
  res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
router.get("/:secret", notAllowed);
router.delete("/:secret", notAllowed);

export default router;