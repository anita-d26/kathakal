// ============================================
// VIEW: turns mission data into HTML. No rules here.
// ============================================

const gameView = {
    // Show the character's line in the comic speech bubble.
    // English stays hidden until the player asks for a hint.
    renderLine: function (mission, line) {
        document.querySelector("#speaker-avatar").textContent = mission.avatar || "🙂";

        const speech = document.querySelector("#speech");
        speech.innerHTML = `
            <p class="muted small">${mission.speaker}</p>
            <p class="big-line" lang="ml">${line.prompt.ml}</p>
            <p class="translit">${line.prompt.tr}</p>
            <p id="prompt-english" class="muted" hidden>${line.prompt.en}</p>
        `;
    },

    // Show the 3 reply buttons: Malayalam + transliteration only (no English)
    renderChoices: function (choices) {
        const list = document.querySelector("#choices");
        list.innerHTML = "";

        choices.forEach(function (choice, index) {
            const li = document.createElement("li");
            const button = document.createElement("button");
            button.className = "choice";
            button.dataset.index = index;
            button.innerHTML = `
                <span class="choice-letter" aria-hidden="true">${"ABC"[index]}</span>
                <span class="choice-text">
                    <span lang="ml">${choice.ml}</span>
                    <span class="muted small">${choice.tr}</span>
                </span>
            `;
            li.appendChild(button);
            list.appendChild(li);
        });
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
    }
};