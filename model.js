// ============================================
// MODEL: owns the mission data and the rules
// ============================================

const STORAGE_KEY = "kathakal-progress";

// A date (ex "2026-12-16"), in the player's time zone
function dateKey(date) {
    return date.toLocaleDateString("en-CA"); // Canada's date format YYYY-MM-DD is easier to use as a key
}

// The date n days ago (ex daysAgo(1) is yesterday)
function daysAgo(n) {
    const date = new Date();
    date.setDate(date.getDate() - n);
    return date;
}

// Make typed text easy to compare: lowercase, no spaces or punctuation,
// and double letters count as one ("Sukhamaanu." and "sukhamanu" match)
function normalize(text) {
    return text
        .toLowerCase()
        .replace(/[^a-z\u0D00-\u0D7F]/g, "")    // keep only a-z and Malayalam letters
        .replace(/(.)\1+/g, "$1")               // "aa" becomes "a", "ll" becomes "l"
        .replace(/h/g, "")                      // "kh", "ch", "th": h is optional
}

const PROFILE_KEY = "kathakal-profile";

// The choices for each level. The View builds the form from these.
const LEVELS = {
    speak: [
        { id: "new", label: "I'm brand new to Malayalam" },
        { id: "understand", label: "I understand some, but I don't really speak it", hint: "Often true if you grew up hearing it" },
        { id: "everyday", label: "I speak everyday Malayalam, but not formal or complex topics" },
        { id: "comfortable", label: "I'm comfortable in most conversations" }
    ],
    read: [
        { id: "none", label: "I can't read Malayalam script yet" },
        { id: "some", label: "I know some letters" },
        { id: "slow", label: "I can read slowly" },
        { id: "fluent", label: "I read and write comfortably" }
    ],
    goals: [
        { id: "family", label: "🗣️ Talking with family and friends" },
        { id: "read", label: "📖 Reading and writing (signs, messages, letters)" },
        { id: "culture", label: "🌴 Feeling more connected to Kerala and the culture" },
        { id: "travel", label: "✈️ Getting around on a trip" }
    ]
};

// How many correct answers before a word moves to the next display stage
const SCRIPT_STEPS = { scriptFirst: 3, scriptOnly: 6 };

// Who you can chat with. The server has matching ids (amma, auntie, uncle).
const CHAT_PARTNERS = {
    amma: { name: "Amma", avatar: "👩🏽", opener: { ml: "മോളേ, കഴിച്ചോ?", tr: "mole, kazhicho?", en: "Sweetheart, have you eaten?" } },
    auntie: { name: "Auntie", avatar: "📞", opener: { ml: "ഹലോ! സുഖമാണോ?", tr: "halo! sukhamaano?", en: "Hello! Are you doing well?" } },
    uncle: { name: "Uncle", avatar: "🧔🏽", opener: { ml: "ചായ വേണോ?", tr: "chaaya veno?", en: "Want some tea?" } }
};

// Used when a line doesn't have its own reaction
const DEFAULT_REACTIONS = {
    right: { ml: "ആഹാ, കൊള്ളാം!", tr: "aahaa, kollaam!", en: "Oh, nice!" },
    wrong: { ml: "ങേ? എന്താ?", tr: "nge? enthaa?", en: "Huh? What?" }
};

const gameModel = {
    missions: [],
    stories: [],
    progress: null,
    challenge: null,
    profile: null,

    // Load all missions from the JSON file
    loadMissions: async function () {
        const response = await fetch("data/missions.json");

        // If the response isn't ok, throw an error
        if (!response.ok) { throw new Error("Could not load missions"); }
        const data = await response.json();     // Turn the response into JSON
        this.missions = data.missions;          // Save the missions array into this.missions
        this.stories = data.stories || [];      // load stories if any
    },

    // Find one mission by its id ("challenge" = daily challenge)
    getMission: function (id) {
        if (id === "challenge") return this.challenge;
        return this.missions.find(mission => mission.id === id);
    },

    // The rule: is the chosen reply the correct one?
    checkAnswer: function (missionId, lineIndex, choiceIndex) {
        const mission = this.getMission(missionId);
        const line = mission.lines[lineIndex];
        const choice = line.choices[choiceIndex];

        return choice.correct === true;
    },

    // The rule for "type" lines: does the typed text match the answer?
    checkTyped: function (missionId, lineIndex, typed) {
        const line = this.getMission(missionId).lines[lineIndex];
        const accepted = [line.answer.tr, line.answer.ml, ...(line.accept || [])];
        return accepted.some(answer => normalize(answer) === normalize(typed));
    },

     // The tiles for a "build" line, mixed up with the decoys
    getTileBank: function (line) {
        return shuffle([...line.tiles, ...(line.extra || [])]);
    },

    // The rule for "build" lines: are the tiles in the right order?
    checkBuilt: function (missionId, lineIndex, builtWords) {
        const line = this.getMission(missionId).lines[lineIndex];
        const correct = line.tiles.map(tile => tile.ml);
        return builtWords.join(" ") === correct.join(" ");
    },

    // The rule for "speak" lines
    checkSpoken: function (missionId, lineIndex, heard) {
        const line = this.getMission(missionId).lines[lineIndex];
        const accepted = [line.answer.ml, line.answer.tr, ...(line.accept || [])].map(normalize);
        return heard.some(text => {
            const said = normalize(text);
            return accepted.some(answer => said === answer || said.includes(answer));
        });
    },

    // What the character says back: the reply's own reaction, then the line's, then a default
    getReaction: function (line, isCorrect, reply) {
        if (reply && reply.react) return reply.react;
        const key = isCorrect ? "right" : "wrong";
        if (line.react && line.react[key]) return line.react[key];
        return DEFAULT_REACTIONS[key];
    },

    // Talk to our Vercel function. Gives back the AI's JSON, or throws an Error with a friendly message.
    askAI: async function (body) {
        const response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        // On other sites the reply is a 404 page, not JSON, so don't crash on it
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Chat only works on the Vercel site.");
        return data;
    },

    getStory: function (id) {
        return this.stories.find(story => story.id === id);
    },

    // What a new player starts with
    emptyProgress: function () {
        return {
            completed: [],        // finished mission ids
            stars: {},            // best stars per mission like { "1": 3 }
            words: [],            // learned words: { ml, tr, en }
            wordLog: {},          // new words per day like { "2026-12-16": 3 }
            streak: 0,
            lastPlayed: null,     // date of the last finished mission/challenge
            challengesDone: 0,
            lastChallenge: null,
            known: {},            // correct answers per word, for example { "നമസ്കാരം!": 4 }
        };
    },

    // Load saved progress, or start new if there isn't any
    loadProgress: function () {
        const saved = localStorage.getItem(STORAGE_KEY);
        this.progress = saved ? { ...this.emptyProgress(), ...JSON.parse(saved) } : this.emptyProgress();
    },

    saveProgress: function () {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
    },

    resetProgress: function () {
        this.progress = this.emptyProgress();
        this.saveProgress();
    },

    // ---------- Profile (separate from progress) ----------

    loadProfile: function () {
        const saved = localStorage.getItem(PROFILE_KEY);
        this.profile = saved ? JSON.parse(saved) : null;   // null means "hasn't onboarded yet"
    },

    saveProfile: function (profile) {
        this.profile = profile;
        localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    },

    hasProfile: function () {
        return this.profile !== null;
    },

    // Count a correct answer for this word
    recordCorrect: function (item) {
        if (!item || !item.ml) return;
        this.progress.known[item.ml] = (this.progress.known[item.ml] || 0) + 1;
        this.saveProgress();
    },

    // "translit-first", "both" or "script-only" for one word
    getWordMode: function (item) {
        const level = this.profile ? this.profile.read : "some";
        const wantsReading = this.profile && this.profile.goals ? this.profile.goals.includes("read") : false;
        const count = this.progress.known[item.ml] || 0;

        if (level === "fluent") return "script-only";

        if (level === "none") {
            if (!wantsReading) return "translit-first";   // speaking is the goal, so don't push script
            if (count >= SCRIPT_STEPS.scriptOnly) return "script-only";
            if (count >= SCRIPT_STEPS.scriptFirst) return "both";
            return "translit-first";
        }

        // "some" or "slow" readers: drop the transliteration once they know the word well
        return count >= SCRIPT_STEPS.scriptOnly ? "script-only" : "both";
    },
    
    // Each line's correct reply is a word or phrase the player learns
    getMissionWords: function (mission) {
        return mission.lines.map(line => line.choices.find(choice => choice.correct));
    },

    getMissionWords: function (mission) {
        return mission.lines.map(line => line.answer || line.choices.find(choice => choice.correct));
    },

    // Called when a mission is finished. Returns what the player earned.
    completeMission: function (id, mistakes) {
        const mission = this.getMission(id);

        // Stars: keep the best score if they replay
        const stars = mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1;
        const best = this.progress.stars[id] || 0;
        this.progress.stars[id] = Math.max(best, stars);

        if (!this.progress.completed.includes(id)) {
            this.progress.completed.push(id);
        }

        // Words: add new ones, skip ones they already know
        let newWords = 0;
        this.getMissionWords(mission).forEach(word => {
            const alreadyKnown = this.progress.words.some(known => known.ml === word.ml);
            if (!alreadyKnown) {
                this.progress.words.push({ ml: word.ml, tr: word.tr, en: word.en });
                newWords++;
            }
        });

        // Log today's new words
        const today = dateKey(new Date());
        this.progress.wordLog[today] = (this.progress.wordLog[today] || 0) + newWords;

        this.updateStreak();
        this.saveProgress();
        return { stars: stars, newWords: newWords };
    },

    // Playing today keeps the streak going if they also played yesterday
    updateStreak: function () {
        const today = dateKey(new Date());
        const yesterday = dateKey(daysAgo(1));

        if (this.progress.lastPlayed === today) return;
        this.progress.streak = this.progress.lastPlayed === yesterday ? this.progress.streak + 1 : 1;
        this.progress.lastPlayed = today;
    },

    // A streak only counts if they played today or yesterday
    getStreak: function () {
        const last = this.progress.lastPlayed;
        if (last === dateKey(new Date()) || last === dateKey(daysAgo(1))) {
            return this.progress.streak;
        }
        return 0;
    },

    // Total stars earned across all missions
    getTotalStars: function () {
        const missionStars = Object.values(this.progress.stars).reduce((sum, n) => sum + n, 0);
        return missionStars + this.progress.challengesDone;
    },

    // Every word or phrase in the game, used as wrong answers in the challenge
    getAllWords: function () {
        const all = [];
        this.missions.forEach(mission => {
            mission.lines.forEach(line => {
                const words = line.choices ? line.choices : [line.answer];
                words.forEach(word => {
                    if (!all.some(known => known.ml === word.ml)) {
                        all.push({ ml: word.ml, tr: word.tr, en: word.en });
                    }
                });
            });
        });
        return all;
    },

    // Make a mini mission from up to 5 learned words.
    // Questions take turns: choose, type, choose, type, choose.
    buildChallenge: function () {
        const picked = shuffle([...this.progress.words]).slice(0, 5);
        if (picked.length === 0) return null;

        const allWords = this.getAllWords();

        const lines = picked.map((word, i) => {
            const ask = `How do you say "${word.en}"?`;

            if (i % 2 === 1) {
                // Odd questions: type it
                return { type: "type", ask: ask, prompt: { en: "Think back to your missions." }, answer: word, accept: [] };
            }

            // Even questions: choose from 3 (the answer plus 2 other words)
            const wrong = shuffle(allWords.filter(other => other.ml !== word.ml)).slice(0, 2);
            return {
                ask: ask,
                prompt: { en: `It starts with "${word.tr.slice(0, 3)}..."` },
                choices: shuffle([
                    { ...word, correct: true },
                    { ...wrong[0], correct: false },
                    { ...wrong[1], correct: false }
                ])
            };
        });

        this.challenge = { id: "challenge", title: "Daily challenge", speaker: "Kili", avatar: "🦜", lines: lines };
        return this.challenge;
    },

    // Finishing the challenge counts once per day for stars and streak
    completeChallenge: function () {
        const today = dateKey(new Date());
        const firstToday = this.progress.lastChallenge !== today;
        if (firstToday) {
            this.progress.challengesDone++;
            this.progress.lastChallenge = today;
        }
        this.updateStreak();
        this.saveProgress();
        return firstToday;
    },

    challengeDoneToday: function () {
        return this.progress.lastChallenge === dateKey(new Date());
    },

    // New words for each of the last 7 days, oldest first, for the chart
    getWeeklyWords: function () {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const date = daysAgo(i);
            days.push({
                label: date.toLocaleDateString("en-US", { weekday: "short" }),   // "Mon", "Tue"...
                count: this.progress.wordLog[dateKey(date)] || 0
            });
        }
        return days;
    },

    // Missions that have lines written
    getPlayableMissions: function () {
        return this.missions.filter(mission => mission.lines.length > 0);
    },

    // The first playable mission the player hasn't finished yet
    getCurrentMission: function () {
        return this.getPlayableMissions().find(mission => !this.progress.completed.includes(mission.id));
    },

    // "done", "current" or "locked", for the map
    getMissionState: function (id) {
        if (this.progress.completed.includes(id)) return "done";

        const current = this.getCurrentMission();
        if (current && current.id === id) return "current";

        return "locked";
    }
};

 // Mix up an array
function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];   // swap the two items
    }
    return array;
}