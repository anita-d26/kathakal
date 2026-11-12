// ============================================
// MODEL: owns the mission data and the rules
// ============================================

const gameModel = {
    missions: [],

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
    }
};