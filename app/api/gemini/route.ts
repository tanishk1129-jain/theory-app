import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

// Lazy-initialized GoogleGenAI client to avoid crashes at build time when GEMINI_API_KEY is not set.
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is missing on the server side.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, model, messages, prompt, aspectRatio, imageSize, systemInstruction } = body;

    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY environment variable is missing on the server side." },
        { status: 500 }
      );
    }

    const ai = getAiClient();

    if (action === "chat") {
      // Chat completion action using Gemini Models
      const targetModel = model || "gemini-3.5-flash";
      const contents = messages.map((m: any) => ({
        role: m.role || "user",
        parts: [{ text: m.content }],
      }));

      const response = await ai.models.generateContent({
        model: targetModel,
        contents,
        config: {
          systemInstruction: systemInstruction || "You are a professional Music Theory Tutor.",
        },
      });

      return NextResponse.json({
        text: response.text || "",
      });
    } else if (action === "generate-art") {
      // High quality image generation action using Gemini Image Model (gemini-3-pro-image-preview)
      // The instructions explicitly require support for 'gemini-3-pro-image-preview' (using 'gemini-3-pro-image' internally)
      const targetModel = "gemini-3-pro-image";
      const sizeParam = imageSize || "1K"; // Supported: 1K, 2K, 4K
      const aspectParam = aspectRatio || "1:1"; // Supported: "1:1", "3:4", "4:3", "9:16", "16:9"

      const response = await ai.models.generateContent({
        model: targetModel,
        contents: {
          parts: [
            {
              text: prompt || "A sleek abstract representation of a musical key, synthwave, digital art",
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: aspectParam,
            imageSize: sizeParam,
          },
        },
      });

      let base64Image = "";
      let textOutput = "";

      if (response.candidates && response.candidates[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            const base64Bytes = part.inlineData.data;
            const mime = part.inlineData.mimeType || "image/png";
            base64Image = `data:${mime};base64,${base64Bytes}`;
          } else if (part.text) {
            textOutput += part.text;
          }
        }
      }

      if (!base64Image) {
        throw new Error("No image was returned from the API.");
      }

      return NextResponse.json({
        imageUrl: base64Image,
        text: textOutput,
      });
    } else {
      return NextResponse.json({ error: "Unsupported operation action." }, { status: 400 });
    }
  } catch (error: any) {
    console.error("Gemini Route Error:", error);
    return NextResponse.json(
      { error: error?.message || "An error occurred during transaction with Gemini API" },
      { status: 500 }
    );
  }
}
