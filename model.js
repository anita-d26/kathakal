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

const gameModel = {
    missions: [],
    progress: null,

    // Load all missions from the JSON file
    loadMissions: async function () {
        const response = await fetch("data/missions.json");

        // If the response isn't ok, throw an error
        if (!response.ok) { throw new Error("Could not load missions"); }

        // Turn the response into JSON
        const data = await response.json();

        // Save the missions array into this.missions
        this.missions = data.missions;
    },

    // Find one mission by its id
    getMission: function (id) {
        return this.missions.find(mission => mission.id === id);
    },

    // The rule: is the chosen reply the correct one?
    checkAnswer: function (missionId, lineIndex, choiceIndex) {
        const mission = this.getMission(missionId);
        const line = mission.lines[lineIndex];
        const choice = line.choices[choiceIndex];

        return choice.correct === true;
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
            lastChallenge: null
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
        // Each line's correct reply is a word or phrase the player learns
    getMissionWords: function (mission) {
        return mission.lines.map(line => line.choices.find(choice => choice.correct));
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

        // Log today's new words (for the chart later)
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

        if (this.progress.lastPlayed === today) return;   // already counted today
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

    getTotalStars: function () {
        return Object.values(this.progress.stars).reduce((sum, n) => sum + n, 0);
    }
};