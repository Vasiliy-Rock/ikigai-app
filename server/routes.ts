import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { openai } from "./replit_integrations/image/index"; // Re-using openai client from image integration

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // === Ikigai Routes ===

  // List Entries
  app.get(api.ikigai.listEntries.path, isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const entries = await storage.getEntries(userId);
    res.json(entries);
  });

  // Create Entry
  app.post(api.ikigai.createEntry.path, isAuthenticated, async (req: any, res) => {
    try {
      const input = api.ikigai.createEntry.input.parse(req.body);
      
      // Ensure userId matches authenticated user
      if (input.userId !== req.user.claims.sub) {
        return res.status(401).json({ message: "Unauthorized: User ID mismatch" });
      }

      const entry = await storage.createEntry(input);
      res.status(201).json(entry);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Update Entry
  app.put(api.ikigai.updateEntry.path, isAuthenticated, async (req: any, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.ikigai.updateEntry.input.parse(req.body);
      
      const existing = await storage.getEntry(id);
      if (!existing) return res.status(404).json({ message: "Entry not found" });
      if (existing.userId !== req.user.claims.sub) return res.status(401).json({ message: "Unauthorized" });

      const updated = await storage.updateEntry(id, input);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  // Delete Entry
  app.delete(api.ikigai.deleteEntry.path, isAuthenticated, async (req: any, res) => {
    const id = parseInt(req.params.id);
    const existing = await storage.getEntry(id);
    if (!existing) return res.status(404).json({ message: "Entry not found" });
    if (existing.userId !== req.user.claims.sub) return res.status(401).json({ message: "Unauthorized" });

    await storage.deleteEntry(id);
    res.status(204).send();
  });

  // Get Latest Result
  app.get(api.ikigai.getLatestResult.path, isAuthenticated, async (req: any, res) => {
    const userId = req.user.claims.sub;
    const result = await storage.getLatestResult(userId);
    res.json(result || null);
  });

  // Generate Analysis
  app.post(api.ikigai.generateAnalysis.path, isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const entries = await storage.getEntries(userId);

      if (entries.length === 0) {
        return res.status(400).json({ message: "No entries to analyze. Please add some inputs first." });
      }

      // Group entries by category
      const grouped = entries.reduce((acc, entry) => {
        acc[entry.category] = acc[entry.category] || [];
        acc[entry.category].push(entry.content);
        return acc;
      }, {} as Record<string, string[]>);

      const prompt = `
        Analyze the following user entries for their Ikigai (Reason for Being).
        
        What they love:
        ${(grouped['love'] || []).join('\n- ')}

        What they are good at:
        ${(grouped['good_at'] || []).join('\n- ')}

        What the world needs:
        ${(grouped['world_needs'] || []).join('\n- ')}

        What they can be paid for:
        ${(grouped['paid_for'] || []).join('\n- ')}

        Based on these inputs, identify the intersections:
        - Passion (Love + Good At)
        - Mission (Love + World Needs)
        - Vocation (World Needs + Paid For)
        - Profession (Good At + Paid For)
        
        And finally, synthesize their potential Ikigai (Center).
        Provide 3 concrete suggestions for careers or projects.

        Return ONLY a valid JSON object with this structure:
        {
          "passion": "string",
          "mission": "string",
          "vocation": "string",
          "profession": "string",
          "ikigai": "string",
          "suggestions": ["string", "string", "string"]
        }
      `;

      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      });

      const analysisContent = response.choices[0]?.message?.content;
      if (!analysisContent) throw new Error("Failed to generate analysis");

      const analysisData = JSON.parse(analysisContent);

      const savedResult = await storage.createResult({
        userId,
        analysis: analysisData,
      });

      res.json(savedResult);

    } catch (error) {
      console.error("Analysis error:", error);
      res.status(500).json({ message: "Failed to generate analysis" });
    }
  });

  return httpServer;
}
