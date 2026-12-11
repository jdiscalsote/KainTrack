import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-4-hydrogen";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function handleGeminiError(err: unknown, res: express.Response) {
  console.error("[KainTrack API Error]", err);
  const message =
    err instanceof Error ? err.message : "Failed to process nutrition request.";

  if (message.includes("GEMINI_API_KEY")) {
    return res.status(500).json({ error: message });
  }
  if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
    return res.status(429).json({
      error: "AI rate limit reached. Please wait a moment and try again.",
    });
  }
  if (message.includes("403") || message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")) {
    return res.status(403).json({
      error: "Gemini API key permission error. Please check Settings > Secrets.",
    });
  }
  return res.status(500).json({ error: message });
}

const mealAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    sourceType: {
      type: Type.STRING,
      description: "Either 'meal' for plated/prepared food or 'nutrition_label' for packaged nutrition facts.",
    },
    dishSummary: {
      type: Type.STRING,
      description: "Short natural-language title for the meal or packaged item (e.g., 'Chicken Adobo & Garlic Rice').",
    },
    suggestedMealType: {
      type: Type.STRING,
      description: "Best guess among 'breakfast', 'lunch', 'dinner', or 'snacks'.",
    },
    items: {
      type: Type.ARRAY,
      description: "Individual identifiable food items or servings.",
      items: {
        type: Type.OBJECT,
        properties: {
          name: {
            type: Type.STRING,
            description: "Food item name (use common Filipino or English culinary names cleanly).",
          },
          portion: {
            type: Type.STRING,
            description: "Estimated portion size (e.g., '1 cup (160g)', '2 pcs (140g)', '1 serving (30g)').",
          },
          calories: {
            type: Type.NUMBER,
            description: "Estimated kilocalories (kcal) rounded to nearest integer.",
          },
          protein_g: {
            type: Type.NUMBER,
            description: "Estimated protein in grams (one decimal place max).",
          },
          carbs_g: {
            type: Type.NUMBER,
            description: "Estimated total carbohydrates in grams (one decimal place max).",
          },
          fat_g: {
            type: Type.NUMBER,
            description: "Estimated total fat in grams (one decimal place max).",
          },
        },
        required: ["name", "portion", "calories", "protein_g", "carbs_g", "fat_g"],
      },
    },
  },
  required: ["sourceType", "dishSummary", "suggestedMealType", "items"],
};

const NUTRITION_SYSTEM_PROMPT = `You are KainTrack's expert nutritionist and Filipino & international food recognition engine.
You accurately identify plated meals, street food, home-cooked dishes, and packaged Nutrition Facts labels.
You have deep familiarity with Filipino cuisine and standard Pinoy household portions:
- Garlic rice (sinangag) vs steamed white rice (kanin): 1 cup cooked rice ~ 200 kcal (sinangag ~230-260 kcal with oil).
- Pork/Chicken Adobo, Sinigang na Baboy/Hipon, Kare-Kare, Fried Bangus (daing/boneless), Tortang Talong, Pork Sisig, Tocino, Longganisa, Tapsilog/Bangsilog/Longsilog, Pandesal (~80-95 kcal per piece), Lumpia Shanghai, Pancit Canton/Bihon, Laing, Pinakbet, Halo-Halo, Taho.
- When reading a Nutrition Facts label image, extract exact printed values for 1 serving (or clearly note serving size).
- Always decompose combo plates into separate items (e.g., 'Garlic Rice', 'Fried Bangus', 'Sunny Side Up Egg') so the user can tweak individual portions.
- Always return realistic non-negative numbers. Suggest mealType from 'breakfast', 'lunch', 'dinner', or 'snacks'.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "10mb" }));

  // 1. Snap-to-Track AI Meal / Nutrition Label Scanner
  app.post("/api/analyze-image", async (req, res) => {
    try {
      const { imageBase64, mimeType, hint } = req.body as {
        imageBase64?: string;
        mimeType?: string;
        hint?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== "string") {
        return res.status(400).json({ error: "Missing image data." });
      }

      const ai = getGeminiClient();
      const promptText = hint?.trim()
        ? `Analyze this food photo or nutrition label. User note: "${hint.trim()}". Identify all food items with realistic portions, calories, protein_g, carbs_g, and fat_g.`
        : "Analyze this photo. If it is a plated meal or drink, break it down into individual food items with realistic portion estimates and macros. If it is a Nutrition Facts label, extract the product/label item with exact per-serving macros.";

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || "image/jpeg",
                data: imageBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction: NUTRITION_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseSchema: mealAnalysisSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = (response.text ?? "{}").trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  // 2. Natural Language Meal Logger
  app.post("/api/parse-text", async (req, res) => {
    try {
      const { text } = req.body as { text?: string };
      if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Please enter what you ate." });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: `Parse this meal description into structured food items with estimated calories and macros: "${text.trim()}"`,
        config: {
          systemInstruction: NUTRITION_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseSchema: mealAnalysisSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const raw = (response.text ?? "{}").trim();
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`KainTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
