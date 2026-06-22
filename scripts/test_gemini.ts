import { GoogleGenerativeAI } from "@google/generative-ai";

async function test() {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("No API key");
    
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await response.json();
    console.log("Available models:");
    data.models.forEach((m: any) => console.log(m.name));
  } catch (err: any) {
    console.error("API Error:", err.message);
  }
}

test();
