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
    document.body.classList.toggle("in-mission", ["mission", "chat", "story"].includes(targetId));

    // Keep the nav hidden until the first profile is saved
    document.body.classList.toggle("onboarding", !gameModel.hasProfile());

    if (targetId === "profile") {
        profileState.isWizard = !gameModel.hasProfile();
        profileState.step = 0;
        gameView.renderProfileForm(LEVELS, gameModel.profile, profileState.isWizard);
        gameView.showProfileStep(profileState.step, profileState.isWizard);
    }

    if (targetId === "mission") {
        startMission(missionState.missionId);
    } else if (targetId === "chat") {
        startChat(chatState.partner);
    } else if (targetId === "story") {
        startStory(storyState.storyId);
    } else {
        refreshPages();
    }
    window.scrollTo(0, 0);
}

// Get numbers from the Model and hand them to the View
function refreshPages() {
    gameView.renderGreeting(gameModel.profile && gameModel.profile.name);
    const summary = {
        streak: gameModel.getStreak(),
        words: gameModel.progress.words.length,
        stars: gameModel.getTotalStars(),
        done: gameModel.progress.completed.length,
        playable: gameModel.getPlayableMissions().length,
        current: gameModel.getCurrentMission(),
        challengeDone: gameModel.challengeDoneToday(),
        weekly: gameModel.getWeeklyWords()
    };

    gameView.renderHome(summary);
    gameView.renderProgressPage(summary);

    gameView.renderMap(gameModel.missions.map(mission => ({
        id: mission.id,
        title: mission.title,
        icon: mission.icon,
        state: gameModel.getMissionState(mission.id),
        stars: gameModel.progress.stars[mission.id] || 0
    })));
    showFlashcard();
}

// One listener for every data-target button
function handleNavClick(event) {
    const button = event.target.closest("[data-target]");
    if (!button || button.disabled) return;

    // Buttons that start a mission say which one
    if (button.dataset.missionId) {
        const id = button.dataset.missionId;
        missionState.missionId = id === "challenge" ? "challenge" : Number(id);
    }
    if (button.dataset.chatWith) chatState.partner = button.dataset.chatWith;
    if (button.dataset.storyId) storyState.storyId = button.dataset.storyId;
    showView(button.dataset.target);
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

// The current "build" line: the shuffled tiles and which ones were tapped
const buildState = {
    bank: [],
    built: []      // bank positions, in the order the player tapped them
};

function startMission(id) {
    if (gameModel.missions.length === 0) return;   // data not loaded yet
    
    // Make a fresh set of challenge questions every time
    if (id === "challenge" && !gameModel.buildChallenge()) {
        showView("home");
        return;
    }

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

    if (line.type === "type") {
        gameView.showReplyMode("type");
        gameView.renderTypeBox(line.answer);
    } else if (line.type === "build") {
        gameView.showReplyMode("build");
        buildState.bank = gameModel.getTileBank(line);
        buildState.built = [];
        gameView.renderBuildGoal(line.answer);
        gameView.renderTiles(buildState.bank, buildState.built);
    } else if (line.type === "speak") {
        gameView.showReplyMode("speak");
        gameView.renderSpeakBox(line.answer);
    } else {
        gameView.showReplyMode("choose");
        gameView.renderChoices(line.choices);
    }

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

// Tap a bank tile to add it, or a built tile to send it back
function handleTileClick(event) {
    const tile = event.target.closest(".tile");
    if (!tile || tile.disabled) return;

    if (tile.dataset.bank !== undefined) {
        buildState.built.push(Number(tile.dataset.bank));
    } else if (tile.dataset.built !== undefined) {
        buildState.built.splice(Number(tile.dataset.built), 1);
    }

    gameView.renderTiles(buildState.bank, buildState.built);
    gameView.showFeedback("");
}

function handleCheckClick() {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];
    let isCorrect;
    let reply;

    if (line.type === "type") {
        const typed = document.querySelector("#type-input").value;
        if (typed.trim() === "") {
            gameView.showFeedback("Type a reply first.");
            return;
        }
        isCorrect = gameModel.checkTyped(missionState.missionId, missionState.lineIndex, typed);
        gameView.markTyped(isCorrect);
        reply = line.answer;
    } else if (line.type === "build") {
        if (buildState.built.length === 0) {
            gameView.showFeedback("Tap the words to build your reply.");
            return;
        }
        const words = buildState.built.map(index => buildState.bank[index].ml);
        isCorrect = gameModel.checkBuilt(missionState.missionId, missionState.lineIndex, words);
        gameView.markBuilt(isCorrect);
        reply = line.answer;
    } else {
        if (missionState.selected === null) {
            gameView.showFeedback("Choose a reply first.");
            return;
        }
        isCorrect = gameModel.checkAnswer(missionState.missionId, missionState.lineIndex, missionState.selected);
        gameView.markChoice(missionState.selected, isCorrect);
        reply = line.choices[missionState.selected];
        missionState.selected = null;
    }

    gameView.renderReaction(mission, gameModel.getReaction(line, isCorrect, reply));

    if (isCorrect) {
        gameModel.recordCorrect(reply);
        const isLastLine = missionState.lineIndex === mission.lines.length - 1;
        missionState.next = isLastLine ? "finish" : "next";
        gameView.showResult(true, "നന്നായി! Well done!", `"${reply.tr}" means "${reply.en}"`,
            isLastLine ? "Finish" : "Continue");
    } else {
        missionState.mistakes++;
        missionState.next = "retry";
        const messages = {
            type: "Check your spelling, or tap Hint for a clue.",
            build: "Check the word order. Tap a word to send it back."
        };
        const message = messages[line.type] || "Read the line again and try another reply.";
        gameView.showResult(false, "Not quite", message, "Try again");
    }
}

// The button on the result sheet
function handleResultClick() {
    const mission = gameModel.getMission(missionState.missionId);

    if (missionState.next === "retry") {
        gameView.hideResult();
        gameView.renderLine(mission, mission.lines[missionState.lineIndex]);
        document.querySelector("#type-input").focus();
    } else if (missionState.next === "next") {
        missionState.lineIndex++;
        showCurrentLine();
    } else if (missionState.next === "finish") {
        gameView.updateProgress(mission.lines.length, mission.lines.length);

        if (mission.id === "challenge") {
            const firstToday = gameModel.completeChallenge();
            const streak = gameModel.getStreak();
            missionState.next = "home";
            gameView.showResult(true, "Challenge complete! 🔥",
                firstToday ? `+1 star. Your streak is ${streak} ${streak === 1 ? "day" : "days"}` : "Nice practice!",
                "Back home");
        } else {
            const earned = gameModel.completeMission(mission.id, missionState.mistakes);
            const stars = "⭐".repeat(earned.stars);
            missionState.next = "mission-map";
            gameView.showResult(true, `Mission complete! ${stars}`,
                `You learned ${earned.newWords} new words`, "Back to the map");
        }
    } else {
        // "home" or "mission-map": go to that page
        gameView.hideResult();
        showView(missionState.next);
    }
}

function handleHintClick() {
    gameView.showHint();
}

// ---------- Say it: speech recognition ----------

// webkitSpeechRecognition / SpeechRecognition
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const SPEECH_ERRORS = {
    "not-allowed": "Microphone is blocked. Allow it in the address bar, or type instead.",
    "no-speech": "I didn't hear anything. Tap the mic and try again.",
    "network": "Speech needs the internet. Check your connection.",
    "language-not-supported": "This browser can't recognize Malayalam yet. Try Chrome, or type instead."
};

// Listen once in Malayalam. onHeard gets the guesses, onStatus gets messages to show.
function listen(micSelector, onHeard, onStatus) {
    if (!SpeechRecognition) {
        onStatus("This browser can't listen. Try Chrome, or type instead.");
        return;
    }
    const recognizer = new SpeechRecognition();
    recognizer.lang = "ml-IN";
    recognizer.maxAlternatives = 3;

    recognizer.onstart = () => { gameView.setListening(micSelector, true); onStatus("Listening..."); };
    recognizer.onresult = (event) => {
        onStatus("");
        onHeard(Array.from(event.results[0]).map(guess => guess.transcript));
    };
    recognizer.onerror = (event) => onStatus(SPEECH_ERRORS[event.error] || "Something went wrong. Try again.");
    recognizer.onend = () => gameView.setListening(micSelector, false);
    recognizer.start();
}

function handleMicClick() {
    listen("#mic-button", checkSpokenAnswer, message => gameView.showSpeakStatus(message));
}

function checkSpokenAnswer(heard) {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];
    const isCorrect = gameModel.checkSpoken(missionState.missionId, missionState.lineIndex, heard);

    if (isCorrect) {
        gameView.renderReaction(mission, gameModel.getReaction(line, true));
        gameModel.recordCorrect(line.answer);
        const isLastLine = missionState.lineIndex === mission.lines.length - 1;
        missionState.next = isLastLine ? "finish" : "next";
        gameView.showResult(true, "നന്നായി! Well done!", "Here's how it's written:", isLastLine ? "Finish" : "Continue");
        gameView.showReveal(line.answer);
    } else {
        // Don't count it yet. The browser might have misheard.
        gameView.showSpeakConfirm(heard[0]);
    }
}

// "Yes, that's it": now it counts as a mistake
function handleConfirmYes() {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];
    missionState.mistakes++;
    missionState.next = "retry";
    gameView.hideSpeakConfirm();
    gameView.renderReaction(mission, gameModel.getReaction(line, false));
    gameView.showResult(false, "Not quite", "Here's the reply. Say it out loud, then try again:", "Try again");
    gameView.showReveal(line.answer);
}

// "No, try again": the browser misheard, so there's no penalty
function handleConfirmNo() {
    gameView.hideSpeakConfirm();
    gameView.showSpeakStatus("No problem. Tap the mic and try again.");
}

// Skip without a penalty, and reveal the reply so they still learn it
function handleSkipSpeak() {
    const mission = gameModel.getMission(missionState.missionId);
    const line = mission.lines[missionState.lineIndex];
    const isLastLine = missionState.lineIndex === mission.lines.length - 1;
    missionState.next = isLastLine ? "finish" : "next";
    gameView.showResult(true, "Skipped for now", "Here's the reply for next time:", isLastLine ? "Finish" : "Continue");
    gameView.showReveal(line.answer);
}

// ---------- Chat ----------

const chatState = { partner: "amma", messages: [], busy: false };

function startChat(partnerId) {
    const partner = CHAT_PARTNERS[partnerId];
    chatState.messages = [{ role: "character", text: partner.opener.ml }];
    gameView.renderChatStart(partner);
    gameView.renderChatMessage({ role: "character", reply: partner.opener });
}

async function handleChatSubmit(event) {
    event.preventDefault();
    const input = document.querySelector("#chat-input");
    const text = input.value.trim();
    if (text === "" || chatState.busy) return;   // busy: wait for the last answer first

    chatState.busy = true;
    input.value = "";
    gameView.renderChatMessage({ role: "player", text });
    chatState.messages.push({ role: "player", text });
    gameView.showChatStatus(`${CHAT_PARTNERS[chatState.partner].name} is typing...`);

    try {
        const data = await gameModel.askAI({
            mode: "chat",
            character: chatState.partner,
            level: gameModel.profile ? gameModel.profile.speak : "new",
            messages: chatState.messages.slice(-19)   // the server takes up to 20
        });
        if (data.correction) gameView.renderCorrection(data.correction);
        gameView.renderChatMessage({ role: "character", reply: data.reply });
        chatState.messages.push({ role: "character", text: data.reply.ml });
        gameView.showChatStatus("");
    } catch (error) {
        chatState.messages.pop();   // the AI never answered, so take it back out
        input.value = text;         // and put it back in the box to resend
        gameView.showChatStatus(error.message);
    }
    chatState.busy = false;
}

function handleChatMic() {
    listen("#chat-mic", heard => gameView.fillChatInput(heard[0]), message => gameView.showChatStatus(message));
}

// ---------- Story ----------

const storyState = { storyId: "chai", busy: false };

function startStory(id) {
    gameView.renderStory(gameModel.getStory(id));
}

async function handleStorySubmit(event) {
    event.preventDefault();
    const text = document.querySelector("#story-input").value.trim();
    if (text === "") {
        gameView.showStoryStatus("Tell the story first, by speaking or typing.");
        return;
    }
    if (storyState.busy) return;

    storyState.busy = true;
    gameView.showStoryStatus("Checking your story...");
    try {
        const result = await gameModel.askAI({
            mode: "story",
            story: gameModel.getStory(storyState.storyId).text,
            messages: [{ role: "player", text }]
        });
        gameView.showStoryStatus("");
        gameView.renderStoryResult(result);
    } catch (error) {
        gameView.showStoryStatus(error.message);
    }
    storyState.busy = false;
}

function handleStoryMic() {
    listen("#story-mic", heard => gameView.addStoryText(heard[0]), message => gameView.showStoryStatus(message));
}

// ---------- Practice: flashcards ----------

// Which card is showing, and whether it's flipped
const deckState = { index: 0, flipped: false };

function showFlashcard() {
    const words = gameModel.progress.words;
    if (deckState.index >= words.length) deckState.index = 0;
    deckState.flipped = false;
    gameView.renderFlashcard(words[deckState.index], deckState.index, words.length);
}

function handleFlashcardClick() {
    deckState.flipped = !deckState.flipped;
    gameView.flipCard(deckState.flipped);
}

// step is -1 (back) or 1 (forward). It wraps around at the ends.
function handleDeckMove(step) {
    const total = gameModel.progress.words.length;
    deckState.index = (deckState.index + step + total) % total;
    showFlashcard();
}

// ---------- Profile and onboarding ----------

const profileState = { step: 0, isWizard: false };
const LAST_STEP = 4;

// Gives back an error message, or "" if this step is answered
function checkProfileStep(form, step) {
    if (step === 2 && !form.elements.speak.value) return "Pick the one that fits best.";
    if (step === 3 && !form.elements.read.value) return "Pick the one that fits best.";
    return "";
}

function handleStepNext() {
    const form = document.querySelector("#profile-form");
    const error = checkProfileStep(form, profileState.step);
    if (error) {
        gameView.showProfileError(error);
        return;
    }
    if (profileState.step === LAST_STEP) {
        form.requestSubmit();   // runs handleProfileSubmit, like pressing a submit button
        return;
    }
    profileState.step++;
    gameView.showProfileStep(profileState.step, true);
}

function handleStepBack() {
    profileState.step--;
    gameView.showProfileStep(profileState.step, true);
}

// ---------- Profile ----------

function handleProfileSubmit(event) {
    event.preventDefault();   // a form submit would reload the page by default

    const form = event.target;

    // Pressing Enter in the name box submits the form. Mid-walkthrough, treat that as Next.
    if (profileState.isWizard && profileState.step < LAST_STEP) {
        handleStepNext();
        return;
    }
    const error = checkProfileStep(form, 2) || checkProfileStep(form, 3);
    if (error) {
        gameView.showProfileError(error);
        return;
    }

    gameModel.saveProfile({
        name: form.elements["profile-name"].value.trim(),
        speak: form.elements.speak.value,   // the value of the checked radio in the "speak" group
        read: form.elements.read.value,
        goals: Array.from(form.querySelectorAll('input[name="goals"]:checked')).map(box => box.value)
    });
    showView("home");
}

// ---------- Start ----------

document.addEventListener("DOMContentLoaded", async function () {
    document.addEventListener("click", handleNavClick);  // One listener on the whole page for every data-target button,

    // Mission buttons
    document.querySelector("#choices").addEventListener("click", handleChoiceClick);
    document.querySelector("#check-button").addEventListener("click", handleCheckClick);
    document.querySelector("#hint-button").addEventListener("click", handleHintClick);
    document.querySelector("#result-button").addEventListener("click", handleResultClick);
    document.querySelector("#mic-button").addEventListener("click", handleMicClick);
    document.querySelector("#skip-speak").addEventListener("click", handleSkipSpeak);
    document.querySelector("#confirm-yes").addEventListener("click", handleConfirmYes);
    document.querySelector("#confirm-no").addEventListener("click", handleConfirmNo);
    document.querySelector("#build-box").addEventListener("click", handleTileClick);
    document.querySelector("#profile-form").addEventListener("submit", handleProfileSubmit);
    document.querySelector("#chat-form").addEventListener("submit", handleChatSubmit);
    document.querySelector("#step-next").addEventListener("click", handleStepNext);
    document.querySelector("#step-back").addEventListener("click", handleStepBack);
    document.querySelector("#chat-mic").addEventListener("click", handleChatMic);
    document.querySelector("#story-form").addEventListener("submit", handleStorySubmit);
    document.querySelector("#story-mic").addEventListener("click", handleStoryMic);
    document.querySelector("#type-input").addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            handleCheckClick();
        }
    });

    // Practice buttons
    document.querySelector("#flashcard").addEventListener("click", handleFlashcardClick);
    document.querySelector("#card-prev").addEventListener("click", () => handleDeckMove(-1));
    document.querySelector("#card-next").addEventListener("click", () => handleDeckMove(1));
    gameModel.loadProgress(); // Load saved progress or start new if there isn't any
    gameModel.loadProfile();
    gameView.modeFor = item => gameModel.getWordMode(item);

    // Load mission data
    try {
        await gameModel.loadMissions();
        refreshPages();
        showView(gameModel.hasProfile() ? "home" : "profile");     // First visit? Show the welcome form instead of Home
    } catch (error) {
        console.error(error);
        gameView.showFeedback("Missions could not be loaded.");
    }
});
