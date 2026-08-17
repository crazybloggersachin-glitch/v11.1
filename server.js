import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json({ limit: "64kb" }));

// API key Render Environment Variables से आएगी
const key = process.env.GEMINI_API_KEY;

if (!key) {
  throw new Error("GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({
  apiKey: key
});

// ===============================
// FRONTEND
// ===============================

// index.html को मुख्य URL पर दिखाना
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// बाकी frontend files serve करना
app.use(express.static(__dirname));

// ===============================
// HEALTH CHECK
// ===============================

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "Poonam AI V11.1"
  });
});

// ===============================
// GEMINI CHAT API
// ===============================

app.post("/chat", async (req, res) => {
  try {
    const {
      message,
      history = [],
      memory = {}
    } = req.body || {};

    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        error: "message required"
      });
    }

    const system = `
You are Poonam AI V11.1.

The user is called Boss.
Your name is Poonam.

Be warm, friendly, helpful and natural.

You understand:
- Hindi
- English
- Urdu
- Punjabi

Reply in the same language that the user uses.

Use the supplied conversation history when useful.

Use supplied memory when useful.

Never invent personal facts.

Never claim that an app action was completed unless it was actually completed.

Memory:
${JSON.stringify(memory).slice(0, 4000)}
`;

    const contents = [
      ...history
        .slice(-30)
        .map((x) => ({
          role:
            x.who === "user"
              ? "user"
              : "model",
          parts: [
            {
              text: String(x.text).slice(0, 5000)
            }
          ]
        })),

      {
        role: "user",
        parts: [
          {
            text: message.slice(0, 8000)
          }
        ]
      }
    ];

    const result =
      await ai.models.generateContent({
        model: "gemini-2.5-flash",
        config: {
          systemInstruction: system
        },
        contents
      });

    res.json({
      reply:
        result.text ||
        "Boss, अभी जवाब नहीं मिला।"
    });

  } catch (error) {

    console.error(
      "Gemini error:",
      error
    );

    res.status(500).json({
      error: "AI request failed"
    });
  }
});

// ===============================
// SERVER
// ===============================

const PORT =
  process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(
    `Poonam AI V11.1 running on port ${PORT}`
  );
});
