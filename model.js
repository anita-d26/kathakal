// ============================================
// MODEL: owns the mission data and the rules
// ============================================

const STORAGE_KEY = "kathakal-progress";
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
    }
};