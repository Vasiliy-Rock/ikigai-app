// server/index.ts
import express from "express";
/*import fetch from "node-fetch";*/

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

const OPENROUTER_KEY = process.env.OPENROUTER_KEY;

app.get("/", (_, res) => {
  res.send("Ikigai OpenRouter backend работает!");
});

app.post("/api/ikigai", async (req, res) => {
  try {
    const { answers } = req.body;
    const prompt = `
      На основе твоих ответов:
      Люблю: ${answers.whatYouLove?.join(", ") || ""}
      Умею: ${answers.whatYouAreGoodAt?.join(", ") || ""}
      Нужно миру: ${answers.whatTheWorldNeeds?.join(", ") || ""}
      За это платят: ${answers.whatYouCanBePaidFor?.join(", ") || ""}

      Сформулируй:
      1. Страсть;
      2. Миссия;
      3. Работа;
      4. Призвание;
      5. Общие рекомендации.
      Верни в формате JSON!
    `;

    const gptres = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENROUTER_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://ВАШ_САЙТ.netlify.app/",
          "X-Title": "Ikigai App",
        },
        body: JSON.stringify({
          model: "openchat/openchat-3.5-0106",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.7,
        }),
      },
    );
    const data = await gptres.json();
    let result;
    try {
      result = JSON.parse(data.choices?.[0]?.message?.content || "{}");
    } catch {
      result = { text: data.choices?.[0]?.message?.content || String(data) };
    }
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e.message || e });
  }
});

app.listen(PORT, () => {
  console.log("Server started at port " + PORT);
});

/*import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";


const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`serving on port ${port}`);
    },
  );
})();
*/
