// ============================================
// VIEW: turns mission data into HTML. No rules here.
// ============================================

const gameView = {
    chart: null,            // Chart.js chart
    modeFor: () => "both",  // How to show a word. The Controller replaces this with the Model's rule.

    // Put Malayalam script and transliteration in the order this player needs.
    // Returns { main, sub, mode }. sub is "" when it shouldn't show.
    readable: function (item, forcedMode) {
        const mode = forcedMode || this.modeFor(item);
        const script = `<span lang="ml">${item.ml}</span>`;
        const latin = `<span>${item.tr}</span>`;

        if (mode === "translit-first") return { main: latin, sub: script, mode };
        if (mode === "script-only") return { main: script, sub: "", mode };
        return { main: script, sub: latin, mode };
    },

    // AI text could contain "<" or other HTML
    safe: function (text) {
        const box = document.createElement("div");
        box.textContent = text || "";
        return box.innerHTML;
    },

    // A copy of an AI word with every part made safe
    safeWord: function (word) {
        return { ml: this.safe(word.ml), tr: this.safe(word.tr), en: this.safe(word.en) };
    },

    // For a group of words, use the most supportive mode, so no word stands out
    sharedMode: function (items) {
        const order = ["translit-first", "both", "script-only"];   // most help to least
        const levels = items.map(item => order.indexOf(this.modeFor(item)));
        return order[Math.min(...levels)];
    },

    // Show the character's line in the comic speech bubble.
    // English stays hidden until the player asks for a hint.
    renderLine: function (mission, line) {
        document.querySelector("#speech").classList.remove("is-reacting");
        document.querySelector("#speaker-avatar").textContent = mission.avatar || "🙂";
        document.querySelector("#panel-caption").textContent =
            mission.id === "challenge" ? "Daily challenge" : `Mission ${mission.id} · ${mission.title}`;

        const words = line.ask ? null : this.readable(line.prompt);

        // When the transliteration is hidden, it moves into the hint
        const hintTranslit = words && words.mode === "script-only" ? `${line.prompt.tr} · ` : "";
        const hint = hintTranslit + line.prompt.en +
            (line.answer ? ` · Your reply starts with "${line.answer.tr.slice(0, 3)}..."` : "");

        // Challenge lines ask a question in English instead of a Malayalam line
        const said = line.ask
            ? `<p class="big-line">${line.ask}</p>`
            : `<p class="big-line">${words.main}</p>
               ${words.sub ? `<p class="translit">${words.sub}</p>` : ""}`;
        document.querySelector("#speech").innerHTML = `
            <p class="muted small">${mission.speaker}</p>
            ${said}
            <p id="prompt-english" class="muted" hidden>${hint}</p>
        `;
    },

    // The character answers back in the speech bubble
    renderReaction: function (mission, reaction) {
        const words = this.readable(reaction);
        const speech = document.querySelector("#speech");
        speech.innerHTML = `
            <p class="muted small">${mission.speaker}</p>
            <p class="big-line">${words.main}</p>
            ${words.sub ? `<p class="translit">${words.sub}</p>` : ""}
            <p class="muted">${reaction.en}</p>
        `;
        speech.classList.add("is-reacting");
    },

    // Show the 3 reply buttons: Malayalam + transliteration only (no English)
    renderChoices: function (choices) {
        const list = document.querySelector("#choices");
        list.innerHTML = "";
        const mode = this.sharedMode(choices);

        choices.forEach((choice, index) => {
            const words = this.readable(choice);
            const li = document.createElement("li");
            const button = document.createElement("button");
            button.className = "choice";
            button.dataset.index = index;
            button.innerHTML = `
                <span class="choice-letter" aria-hidden="true">${"ABC"[index]}</span>
                <span class="choice-text">
                    <span>${words.main}</span>
                    ${words.sub ? `<span class="muted small">${words.sub}</span>` : ""}
                </span>
            `;
            li.appendChild(button);
            list.appendChild(li);
        });
    },

    // Show the right reply area: "choose", "type" or "build"
    showReplyMode: function (mode) {
        document.querySelector("#choices").hidden = mode !== "choose";
        document.querySelector("#type-box").hidden = mode !== "type";
        document.querySelector("#build-box").hidden = mode !== "build";
        document.querySelector("#speak-box").hidden = mode !== "speak";
        document.querySelector("#check-button").hidden = mode === "speak";

        const headings = { choose: "Choose your reply", type: "Type your reply", build: "Build your reply" };
        document.querySelector("#reply-heading").textContent = headings[mode];
    },

    // Show the typing box with the correct answer as the goal
    renderTypeBox: function (answer) {
        document.querySelector("#type-goal").textContent = `"${answer.en}"`;
        const input = document.querySelector("#type-input");
        input.value = "";
        input.className = "type-input";
        input.disabled = false;
        input.focus();
    },

    // Color the typing box green or red after checking
    markTyped: function (isCorrect) {
        const input = document.querySelector("#type-input");
        input.classList.remove("is-correct", "is-wrong");
        input.classList.add(isCorrect ? "is-correct" : "is-wrong");
        if (isCorrect) input.disabled = true;
    },

    // bank: all tiles (shuffled). built: positions in the bank, in the order tapped.
    renderTiles: function (bank, built) {
        const row = document.querySelector("#built-row");
        const bankArea = document.querySelector("#tile-bank");
        row.className = "built-row";
        row.innerHTML = "";
        bankArea.innerHTML = "";
        const mode = this.sharedMode(bank);

        // Tapped tiles, in order
        built.forEach((bankIndex, position) => {
            const tile = bank[bankIndex];
            const words = this.readable(tile);
            row.innerHTML += `
                <button class="tile" data-built="${position}" aria-label="Remove ${tile.tr}">
                    <span class="tile-ml">${words.main}</span>
                    ${words.sub ? `<span class="tile-tr">${words.sub}</span>` : ""}
                </button>`;
        });

        // The bank: used tiles stay as gray gaps
        bank.forEach((tile, index) => {
            const used = built.includes(index);
            const words = this.readable(tile);
            bankArea.innerHTML += `
                <button class="tile ${used ? "is-used" : ""}" data-bank="${index}" ${used ? "disabled" : ""}>
                    <span class="tile-ml">${words.main}</span>
                    ${words.sub ? `<span class="tile-tr">${words.sub}</span>` : ""}
                </button>`;
        });
    },

    renderBuildGoal: function (answer) {
        document.querySelector("#build-goal").textContent = `"${answer.en}"`;
    },

    markBuilt: function (isCorrect) {
        document.querySelector("#built-row").classList.add(isCorrect ? "is-correct" : "is-wrong");
    },

    renderSpeakBox: function (answer) {
        document.querySelector("#speak-goal").textContent = `"${answer.en}"`;
        this.setListening("#mic-button", false);
        this.showSpeakStatus("Tap the mic and say it out loud");
    },

    setListening: function (selector, isListening) {
        const mic = document.querySelector(selector);
        mic.classList.toggle("is-listening", isListening);
        mic.setAttribute("aria-label", isListening ? "Listening" : "Start speaking");
    },

    showSpeakStatus: function (message) {
        document.querySelector("#speak-status").textContent = message;
    },

    // Ask before counting a mismatch as wrong
    showSpeakConfirm: function (heardText) {
        document.querySelector("#heard-text").textContent = `"${heardText}"`;
        document.querySelector("#speak-confirm").hidden = false;
        document.querySelector("#mic-button").hidden = true;
    },

    hideSpeakConfirm: function () {
        document.querySelector("#speak-confirm").hidden = true;
        document.querySelector("#mic-button").hidden = false;
    },

    // Show script, transliteration and English together, after they've tried
    showReveal: function (answer) {
        const reveal = document.querySelector("#result-reveal");
        reveal.innerHTML = `
            <span class="reveal-ml" lang="ml">${answer.ml}</span>
            <span>${answer.tr} · "${answer.en}"</span>`;
        reveal.hidden = false;
    },

    // Highlight the reply the user picked
    showSelected: function (index) {
        document.querySelectorAll(".choice").forEach(function (button) {
            button.classList.remove("is-selected");
        });
        const selected = document.querySelector(`.choice[data-index="${index}"]`);
        if (selected) {
            selected.classList.add("is-selected");
        }
    },

    // Color a reply green (correct) or red (wrong) after checking
    markChoice: function (index, isCorrect) {
        const button = document.querySelector(`.choice[data-index="${index}"]`);
        if (button) {
            button.classList.remove("is-selected");
            button.classList.add(isCorrect ? "is-correct" : "is-wrong");
            // A wrong reply can't be picked again
            if (!isCorrect) {
                button.disabled = true;
            }
        }
    },

    // Reveal the English meaning of the character's line
    showHint: function () {
        const english = document.querySelector("#prompt-english");
        if (english) {
            english.hidden = false;
        }
    },

    // Update the progress bar and the "1/3" counter
    updateProgress: function (done, total) {
        document.querySelector("#progress-fill").style.width = (done / total * 100) + "%";
        document.querySelector("#progress-count").textContent = `${Math.min(done + 1, total)}/${total}`;
    },

    // Small message under the choices (for example "Choose a reply first.")
    showFeedback: function (message) {
        document.querySelector("#feedback").textContent = message;
    },

    // Slide up the green or red result sheet after Check
    showResult: function (isCorrect, title, message, buttonLabel) {
        document.querySelector("#result-reveal").hidden = true;   // only speak lines turn this on        
        const sheet = document.querySelector("#result-sheet");
        sheet.classList.toggle("is-correct", isCorrect);
        sheet.classList.toggle("is-wrong", !isCorrect);
        document.querySelector("#result-title").textContent = title;
        document.querySelector("#result-message").textContent = message;
        document.querySelector("#result-button").textContent = buttonLabel;
        sheet.hidden = false;
        document.querySelector("#result-button").focus();
    },

    hideResult: function () {
        document.querySelector("#result-sheet").hidden = true;
    },
    
    // Show the home screen with streak, words learned, stars, and the Continue button
    renderHome: function (data) {
        document.querySelector("#home-streak").textContent = data.streak;
        document.querySelector("#home-words").textContent = data.words;
        document.querySelector("#home-stars").textContent = data.stars;

        const button = document.querySelector("#continue-button");

        if (data.current) {
            document.querySelector("#continue-eyebrow").textContent = `Continue · Mission ${data.current.id}`;
            document.querySelector("#continue-title").textContent = data.current.title;
            document.querySelector("#continue-goal").textContent = data.current.goal;
            button.textContent = data.done === 0 ? "Start" : "Continue";
            button.dataset.target = "mission";
            button.dataset.missionId = data.current.id;
        } else {
            // Every mission is finished
            document.querySelector("#continue-eyebrow").textContent = "All missions done!";
            document.querySelector("#continue-title").textContent = "More stories coming soon";
            document.querySelector("#continue-goal").textContent = "Replay any mission to earn more stars";
            button.textContent = "Map";
            button.dataset.target = "mission-map";
        }

        // Fill the mini bar: missions done out of missions playable
        document.querySelector("#continue-progress").style.width = (data.done / data.playable * 100) + "%";

        // Challenge card
        const challengeButton = document.querySelector("#challenge-button");
        const status = document.querySelector("#challenge-status");
        
        if (data.words === 0) {
            status.textContent = "Finish Mission 1 to unlock";
            challengeButton.disabled = true;
        } else if (data.challengeDone) {
            status.textContent = "✓ Done for today. Play again for practice";
            challengeButton.disabled = false;
            challengeButton.textContent = "Play again";
        } else {
            status.textContent = "Keep your streak going";
            challengeButton.disabled = false;
            challengeButton.textContent = "Start challenge";
        }
    },

    // Build the radio cards from LEVELS, and fill in the current answers
    renderProfileForm: function (levels, profile, isFirstTime) {
        document.querySelector("#profile-title").textContent = isFirstTime ? "Welcome to Kathakal!" : "Your profile";
        document.querySelector("#profile-intro").textContent = isFirstTime
            ? "Tell Kili a little about you, so your missions fit."
            : "Change these any time. Your progress stays the same.";
        document.querySelector("#profile-save").textContent = isFirstTime ? "Start learning" : "Save";
        document.querySelector("#profile-name").value = profile ? profile.name : "";

        [["speak", "#speak-options"], ["read", "#read-options"]].forEach(([group, selector]) => {
            const area = document.querySelector(selector);
            area.innerHTML = "";
            levels[group].forEach((level, i) => {
                const checked = profile && profile[group] === level.id ? "checked" : "";
                area.innerHTML += `
                    <label class="level-option">
                        <input type="radio" name="${group}" value="${level.id}" ${checked}>
                        <span>${level.label}${level.hint ? `<span class="level-hint">${level.hint}</span>` : ""}</span>
                    </label>`;
            });
        });

        // Goals: checkboxes, because people can pick more than one
        const goalArea = document.querySelector("#goal-options");
        goalArea.innerHTML = "";
        levels.goals.forEach(goal => {
            const checked = profile && profile.goals && profile.goals.includes(goal.id) ? "checked" : "";
            goalArea.innerHTML += `
                <label class="level-option">
                    <input type="checkbox" name="goals" value="${goal.id}" ${checked}>
                    <span>${goal.label}</span>
                </label>`;
        });
    },

    // First time: show one step. Editing: show every step except the welcome.
    showProfileStep: function (step, isWizard) {
        const steps = document.querySelectorAll("#profile-form .onboard-step");
        const lastStep = steps.length - 1;

        steps.forEach(el => {
            const n = Number(el.dataset.step);
            el.hidden = isWizard ? n !== step : n === 0;
        });

        document.querySelector("#profile .home-header").hidden = isWizard;   // the welcome step has its own
        document.querySelector(".step-nav").hidden = !isWizard;
        document.querySelector("#profile-save").hidden = isWizard;
        document.querySelector("#step-back").hidden = step === 0;
        document.querySelector("#step-count").hidden = !isWizard || step === 0;
        document.querySelector("#step-count").textContent = `${step} of ${lastStep}`;
        document.querySelector("#step-next").textContent =
            step === 0 ? "Get started" : step === lastStep ? "Start learning" : "Next";
        this.showProfileError("");

        // Move focus to the new question, so keyboard and screen reader users start there
        const firstInput = document.querySelector(`.onboard-step[data-step="${step}"] input`);
        if (isWizard && firstInput) firstInput.focus();
    },

    showProfileError: function (message) {
        document.querySelector("#profile-error").textContent = message;
    },

    renderGreeting: function (name) {
        document.querySelector("#home-name").textContent = name || "friend";
    },

        // ---------- Chat ----------
    renderChatStart: function (partner) {
        document.querySelector("#chat-title").textContent = partner.name;
        document.querySelector("#chat-avatar").textContent = partner.avatar;
        document.querySelector("#chat-log").innerHTML = "";
        document.querySelector("#chat-input").value = "";
        this.showChatStatus("");
    },

    // message: { role: "player", text } or { role: "character", reply: { ml, tr, en } }
    renderChatMessage: function (message) {
        const li = document.createElement("li");
        li.className = `chat-bubble from-${message.role}`;

        if (message.role === "player") {
            li.textContent = message.text;   // textContent is always safe
        } else {
            const words = this.readable(this.safeWord(message.reply));
            li.innerHTML = `
                <span class="chat-main">${words.main}</span>
                ${words.sub ? `<span class="small">${words.sub}</span>` : ""}
                <details><summary class="small muted">English</summary><span class="small">${this.safe(message.reply.en)}</span></details>`;
        }
        this.addToChat(li);
    },

    renderCorrection: function (correction) {
        const better = this.safeWord(correction.better);
        const li = document.createElement("li");
        li.className = "chat-correction";
        li.innerHTML = `💡 Better: <span lang="ml">${better.ml}</span> <span class="muted">(${better.tr})</span>
                        <br><span class="small">${this.safe(correction.note)}</span>`;
        this.addToChat(li);
    },

    addToChat: function (li) {
        document.querySelector("#chat-log").appendChild(li);
        li.scrollIntoView({ behavior: "smooth", block: "end" });   // keep the newest message in view
    },

    showChatStatus: function (message) {
        document.querySelector("#chat-status").textContent = message;
    },

    fillChatInput: function (text) {
        const input = document.querySelector("#chat-input");
        input.value = text;
        input.focus();
    },

    // ---------- Story ----------
    renderStory: function (story) {
        document.querySelector("#story-title").textContent = story.title;
        document.querySelector("#story-text").textContent = story.text;
        document.querySelector("#story-words").innerHTML = story.words.map(word => {
            const w = this.readable(word);
            return `<li>${w.main} ${w.sub ? `(${w.sub})` : ""}: ${word.en}</li>`;
        }).join("");
        document.querySelector("#story-input").value = "";
        document.querySelector("#story-result").hidden = true;
        this.showStoryStatus("");
    },

    addStoryText: function (text) {
        const box = document.querySelector("#story-input");
        box.value = (box.value + " " + text).trim();   // each spoken sentence adds on
    },

    showStoryStatus: function (message) {
        document.querySelector("#story-status").textContent = message;
    },

    renderStoryResult: function (result) {
        const stars = Math.max(0, Math.min(3, Number(result.stars) || 0));   // keep it 0 to 3
        const area = document.querySelector("#story-result");
        area.innerHTML = `
            <p class="result-title">${"⭐".repeat(stars)}${"☆".repeat(3 - stars)}</p>
            <ol class="story-check">
                ${(result.sentences || []).map(s => `
                    <li>
                        <span>${s.ok ? "✓" : "✗"} ${this.safe(s.en)}</span>
                        ${!s.ok && s.better ? `<br><span lang="ml">${this.safe(s.better.ml)}</span>
                            <span class="small muted">${this.safe(s.better.tr)}</span>` : ""}
                    </li>`).join("")}
            </ol>
            <p class="small">${this.safe(result.tip)}</p>`;
        area.hidden = false;
        area.scrollIntoView({ behavior: "smooth" });
    },

    // Build the map. Each mission: { id, title, state, stars, icon }
    renderMap: function (missions) {
        const path = document.querySelector("#mission-path");
        path.innerHTML = "";

        missions.forEach(function (mission) {
            const li = document.createElement("li");
            li.className = `mission-item state-${mission.state}`;

            // Locked missions are a plain icon. Done and current ones are buttons.
            let node;
            if (mission.state === "locked") {
                node = `<span class="mission-node" aria-hidden="true">${mission.icon || "🔒"}</span>`;
            } else {
                const label = mission.state === "done"
                    ? `Mission ${mission.id}: ${mission.title}. Done, ${mission.stars} of 3 stars. Play again`
                    : `Mission ${mission.id}: ${mission.title}. Up next`;
                const symbol = mission.state === "done" ? "✓" : "▶";
                node = `<button class="mission-node" data-target="mission" data-mission-id="${mission.id}"
                            aria-label="${label}">${symbol}</button>`;
            }

            const tag = mission.state === "current" ? `<span class="start-tag" aria-hidden="true">START</span>` : "";

            // Filled stars, then gray ones for the stars not earned yet
            const stars = mission.state === "done"
                ? `<p class="mission-stars" aria-hidden="true">${"★".repeat(mission.stars)}<span class="star-empty">${"★".repeat(3 - mission.stars)}</span></p>`
                : "";

            li.innerHTML = `${tag}${node}<p class="mission-name">${mission.title}</p>${stars}`;
            path.appendChild(li);
        });
    },

    // Show one card, or the "deck is empty" message if there are no words yet
    renderFlashcard: function (word, index, total) {
        const empty = document.querySelector("#deck-empty");
        const deck = document.querySelector("#deck");

        if (!word) {
            empty.hidden = false;
            deck.hidden = true;
            return;
        }
        empty.hidden = true;
        deck.hidden = false;

        document.querySelector("#card-ml").textContent = word.ml;
        document.querySelector("#card-tr").textContent = word.tr;
        document.querySelector("#card-en").textContent = word.en;
        document.querySelector("#card-back-ml").textContent = word.ml;
        document.querySelector("#card-count").textContent = `${index + 1} / ${total}`;
        this.flipCard(false);
    },

    // Turn the card over. Screen readers only hear the side that's showing.
    flipCard: function (showBack) {
        const card = document.querySelector("#flashcard");
        card.classList.toggle("is-flipped", showBack);
        card.setAttribute("aria-pressed", showBack);
        document.querySelector(".flashcard-front").setAttribute("aria-hidden", showBack);
        document.querySelector(".flashcard-back").setAttribute("aria-hidden", !showBack);
    },

    renderProgressPage: function (data) {
        document.querySelector("#stat-streak").textContent = `🔥 ${data.streak}`;
        document.querySelector("#stat-words").textContent = data.words;
        document.querySelector("#stat-missions").textContent = `${data.done}/${data.playable}`;
        document.querySelector("#stat-stars").textContent = `⭐ ${data.stars}`;
        this.renderChart(data.weekly);
    },

    // Bar chart of new words per day
    renderChart: function (weekly) {
        const labels = weekly.map(day => day.label);
        const counts = weekly.map(day => day.count);

        // Text version for screen readers
        document.querySelector("#chart-summary").textContent =
            "New words per day: " + weekly.map(day => `${day.label} ${day.count}`).join(", ");

        // If Chart.js didn't load, keep just the text version
        if (typeof Chart === "undefined") return;

        if (this.chart) {
            this.chart.data.labels = labels;
            this.chart.data.datasets[0].data = counts;
            this.chart.update();
            return;
        }

        // First time: make the chart
        this.chart = new Chart(document.querySelector("#words-chart"), {
            type: "bar",
            data: {
                labels: labels,
                datasets: [{
                    label: "New words",
                    data: counts,
                    backgroundColor: "#3BAF4F",   // Kili green
                    borderColor: "#1B1B1B",       // comic outline
                    borderWidth: 2,
                    borderRadius: 6
                }]
            },
            options: {
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 } },
                    x: { grid: { display: false } }
                }
            }
        });
    },
};