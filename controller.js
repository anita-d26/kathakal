// ============================================
// CONTROLLER: handles user actions
// ============================================

// ---------- Navigation ----------

function showView(targetId) {
    const views = document.querySelectorAll(".view");
    views.forEach(view => {
        view.hidden = view.id !== targetId;
    });

    const navButtons = document.querySelectorAll(".nav-button");
    navButtons.forEach(button => {
        button.classList.remove("is-active");
    });

    // Only highlight buttons in the bottom nav
    const activeButton = document.querySelector(`.nav-button[data-target="${targetId}"]`);
    if (activeButton) {
        activeButton.classList.add("is-active");
    }
}


// ---------- Mission gameplay ----------

// What's happening in the current mission
const missionState = {
    missionId: 1,
    lineIndex: 0,
    selected: null
};

function showCurrentLine() {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];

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
}

function handleCheckClick() {
    if (missionState.selected === null) {
        gameView.showFeedback("Choose a reply first.");
        return;
    }

    const mission = gameModel.getMission(missionState.missionId);
    const isCorrect = gameModel.checkAnswer(missionState.missionId, missionState.lineIndex, missionState.selected);

    if (isCorrect) {
        // Show what the reply meant, now that they've answered
        const chosen = mission.lines[missionState.lineIndex].choices[missionState.selected];
        gameView.showFeedback(`Correct! "${chosen.tr}" means "${chosen.en}."`);

        // Clear the selection so a quick second click can't skip a line
        missionState.selected = null;
        missionState.lineIndex++;

        if (missionState.lineIndex < mission.lines.length) {
            setTimeout(showCurrentLine, 1500);
        } else {
            gameView.updateProgress(mission.lines.length - 1, mission.lines.length);
            document.querySelector("#progress-fill").style.width = "100%";
            gameView.showFeedback("Mission complete! 🎉");
        }
    } else {
        gameView.showFeedback("Not quite. Try another reply.");
    }
}

function handleHintClick() {
    gameView.showHint();
}


// ---------- Start ----------

document.addEventListener("DOMContentLoaded", async function () {
    // Any button with a data-target switches views (nav, Continue Mission, back buttons)
    const viewButtons = document.querySelectorAll("[data-target]");
    viewButtons.forEach(button => {
        button.addEventListener("click", function () {
            showView(button.dataset.target);
        });
    });

    // Mission buttons
    document.querySelector("#choices").addEventListener("click", handleChoiceClick);
    document.querySelector("#check-button").addEventListener("click", handleCheckClick);
    document.querySelector("#hint-button").addEventListener("click", handleHintClick);

    // Load mission data, then show the first line
    try {
        await gameModel.loadMissions();
        showCurrentLine();
    } catch (error) {
        console.error(error);
        gameView.showFeedback("Missions could not be loaded.");
    }
});