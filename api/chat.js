// api/chat.js
// Runs on Vercel's server

// The characters live here, on the server, so players can't send their own instructions
const CHARACTERS = {
    amma: "Amma, the player's mom in Kerala. Warm, and always worried about whether they've eaten.",
    auntie: "a chatty auntie calling from Kerala. Asks nosy but loving questions.",
    uncle: "the tea stall uncle. Friendly, jokes a little, talks about tea and snacks."
};

const CHAT_SHAPE = `{"reply":{"ml":"...","tr":"...","en":"..."},"correction":null}
or, if the player made a mistake or used English:
{"reply":{...},"correction":{"better":{"ml":"...","tr":"...","en":"..."},"note":"one short sentence in English"}}`;

const STORY_SHAPE = `{"stars":0,"sentences":[{"en":"...","ok":true,"better":{"ml":"...","tr":"..."}}],"tip":"one short sentence in English"}`;

function chatInstructions(character, level) {
    return `You play ${CHARACTERS[character]} in Kathakal, a game for learning Malayalam.
The player's speaking level is "${level}". Reply in 1 or 2 short sentences of casual Kerala Malayalam, with simple words.
Stay in character and keep the conversation going, often with a question.
The player's text may come from speech recognition, so ignore small spelling slips.
If the player's Malayalam has a real mistake, or they used English, still answer what they meant, then show the better way to say it.
"tr" is a simple English-letter spelling, like "chaaya venam".
Answer only with JSON in this shape: ${CHAT_SHAPE}`;
}

function storyInstructions(story) {
    return `The player is learning Malayalam. They were shown this story in English:
"${story}"
Their message is their attempt to tell it in Malayalam. It may come from speech recognition.
For each English sentence, check whether its meaning is there. Exact words don't matter.
For sentences that are missing or wrong, set ok to false and give a simple Kerala Malayalam version.
stars: 3 if all the meaning is there, 2 if most, 1 if some, 0 if none.
Answer only with JSON in this shape: ${STORY_SHAPE}`;
}

export default async function handler(req, res) {
    if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });

    const { mode, character, level, story, messages } = req.body || {};

    // Limits, so nobody can use your key as a free general chatbot
    const okMessages = Array.isArray(messages) && messages.length > 0 && messages.length <= 20 &&
        messages.every(m => typeof m.text === "string" && m.text.length <= 400);
    if (!okMessages) return res.status(400).json({ error: "Bad messages" });

    let instructions;
    if (mode === "chat" && CHARACTERS[character]) {
        instructions = chatInstructions(character, String(level || "new").slice(0, 20));
    } else if (mode === "story" && typeof story === "string" && story.length <= 800) {
        instructions = storyInstructions(story);
    } else {
        return res.status(400).json({ error: "Unknown mode" });
    }

    // Gemini needs the conversation to start with the player, so add a starter if the character spoke first
    const contents = messages.map(m => ({
        role: m.role === "player" ? "user" : "model",
        parts: [{ text: m.text }]
    }));
    if (contents[0].role === "model") {
        contents.unshift({ role: "user", parts: [{ text: "(The player opens the chat.)" }] });
    }

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: instructions }] },
                    contents,
                    generationConfig: { responseMimeType: "application/json" }   // ask for JSON onl y
                })
            }
        );

        if (!response.ok) {
            console.error("Gemini said:", response.status, await response.text());
            const busy = response.status === 429;
            return res.status(busy ? 429 : 502).json({
                error: busy ? "Too many tries. Wait a minute." : "The AI didn't answer. Try again."
            });
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        return res.status(200).json(JSON.parse(text));
    } catch (error) {
        return res.status(500).json({ error: "Something went wrong. Try again." });
    }
}