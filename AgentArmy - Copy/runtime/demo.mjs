import { defaultRegistry } from "@agentarmy/providers";

console.log("=== AGENT ARMY DEMO ===\n");

const registry = defaultRegistry();
const provider = registry.require("openai");

console.log("Step 1: Generating marketing copy with GPT-4o...\n");

const textResult = await provider.generateText({
  prompt: "Write a Facebook post for Agent Army, an AI-powered marketing platform that generates content and posts automatically. Highlight that it creates real text and images using GPT-4o and DALL-E, then publishes directly to social media. Perfect for businesses that want professional marketing without the overhead. Confident, practical tone. No emojis, no hashtags. 1-2 paragraphs."
});

console.log("Text generated (Real):", !textResult.stub);
console.log(textResult.text);

console.log("\nStep 2: Generating image with DALL-E 3...\n");

const imageResult = await provider.generateImage({
  prompt: "Army of friendly robots working at computer stations creating social media content, screens showing Facebook and Instagram posts, modern tech office, bright energetic atmosphere, blue and orange accents, 3D render style"
});

console.log("Image generated:", imageResult.bytes.length, "bytes");
console.log("Real image:", !imageResult.stub);

console.log("\nStep 3: Posting to Facebook...\n");

const pageId = process.env.FACEBOOK_PAGE_ID;
const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
const version = process.env.FACEBOOK_GRAPH_VERSION || "v24.0";

const url = `https://graph.facebook.com/${version}/${pageId}/photos`;

const formData = new FormData();
formData.append("source", new Blob([imageResult.bytes], { type: "image/png" }), "agent-army.png");
formData.append("message", textResult.text);
formData.append("access_token", token);

const res = await fetch(url, { method: "POST", body: formData });
const json = await res.json();

if (json.id || json.post_id) {
  console.log("SUCCESS! Posted to Facebook");
  console.log("Post ID:", json.post_id || json.id);
} else {
  console.log("Error:", json);
}
