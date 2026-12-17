// ============================================
// CONTROLLER: handles user actions and connects
// the Model (data and rules) to the View (screen)
// ============================================

// ---------- Navigation ----------

function showView(targetId) {
    document.querySelectorAll(".view").forEach(view => {
        view.hidden = view.id !== targetId;
    });

    document.querySelectorAll(".nav-button").forEach(button => {
        button.classList.remove("is-active");
    });

    // Only highlight buttons in the bottom nav
    const activeButton = document.querySelector(`.nav-button[data-target="${targetId}"]`);
    if (activeButton) {
        activeButton.classList.add("is-active");
    }

    // Hide the nav during a mission so players can focus
    document.body.classList.toggle("in-mission", targetId === "mission");

    // Starting a mission from Home or the Map always begins at line 1
    if (targetId === "mission") {
        startMission(missionState.missionId);
    }

    window.scrollTo(0, 0);
}


// ---------- Mission gameplay ----------

// What's happening in the current mission
const missionState = {
    missionId: 1,
    lineIndex: 0,
    selected: null,
    next: null,         // what the result sheet's button does: "retry", "next" or "finish"
    mistakes: 0          // number of mistakes made in the current mission
};

function startMission(id) {
    if (gameModel.missions.length === 0) return;   // data not loaded yet
    missionState.missionId = id;
    missionState.lineIndex = 0;
    missionState.mistakes = 0;
    showCurrentLine();
}

function showCurrentLine() {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];

    gameView.hideResult();
    gameView.renderLine(mission, line);
    gameView.renderChoices(line.choices);
    gameView.updateProgress(missionState.lineIndex, mission.lines.length);
    gameView.showFeedback("");
    missionState.selected = null;
}

function handleChoiceClick(event) {
    const button = event.target.closest(".choice");
    if (!button) return;

    missionState.selected = Number(button.dataset.index);
    gameView.showSelected(missionState.selected);
    gameView.showFeedback("");
}

function handleCheckClick() {
    if (missionState.selected === null) {
        gameView.showFeedback("Choose a reply first.");
        return;
    }

    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];
    const chosen = line.choices[missionState.selected];
    const isCorrect = gameModel.checkAnswer(missionState.missionId, missionState.lineIndex, missionState.selected);

    gameView.markChoice(missionState.selected, isCorrect);

    if (isCorrect) {
        const isLastLine = missionState.lineIndex === mission.lines.length - 1;
        missionState.next = isLastLine ? "finish" : "next";
        gameView.showResult(true, "നന്നായി! Well done!", `"${chosen.tr}" means "${chosen.en}"`,
            isLastLine ? "Finish mission" : "Continue");
    } else {
        missionState.mistakes++;
        missionState.next = "retry";
        gameView.showResult(false, "Not quite", "Read the line again and try another reply.", "Try again");
    }

    missionState.selected = null;   // a second click can't count twice
}

// The button on the result sheet
function handleResultClick() {
    const mission = gameModel.getMission(missionState.missionId);

    if (missionState.next === "retry") {
        gameView.hideResult();
    } else if (missionState.next === "next") {
        missionState.lineIndex++;
        showCurrentLine();
    } else if (missionState.next === "finish") {
        gameView.updateProgress(mission.lines.length, mission.lines.length);

        const earned = gameModel.completeMission(mission.id, missionState.mistakes);
        const stars = "⭐".repeat(earned.stars);
        missionState.next = "map";
        gameView.showResult(true, `Mission complete! ${stars}`,
            `You learned ${earned.newWords} new words`, "Back to the map");
    } else if (missionState.next === "map") {
        gameView.hideResult();
        showView("mission-map");
    }
}

function handleHintClick() {
    gameView.showHint();
}


// ---------- Start ----------

document.addEventListener("DOMContentLoaded", async function () {
    // Any button with a data-target switches views (nav, Continue, map nodes, back buttons)
    document.querySelectorAll("[data-target]").forEach(button => {
        button.addEventListener("click", function () {
            showView(button.dataset.target);
        });
    });

    // Mission buttons
    document.querySelector("#choices").addEventListener("click", handleChoiceClick);
    document.querySelector("#check-button").addEventListener("click", handleCheckClick);
    document.querySelector("#hint-button").addEventListener("click", handleHintClick);
    document.querySelector("#result-button").addEventListener("click", handleResultClick);

    gameModel.loadProgress(); // Load saved progress or start new if there isn't any

    // Load mission data
    try {
        await gameModel.loadMissions();
    } catch (error) {
        console.error(error);
        gameView.showFeedback("Missions could not be loaded.");
    }
});
