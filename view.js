// ============================================
// VIEW: turns mission data into HTML. No rules here.
// ============================================

const gameView = {
    // Show the character's line in the speech bubble
    // English stays hidden until the player asks for a hint
    renderLine: function (mission, line) {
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
        const buttons = document.querySelectorAll(".choice");
        buttons.forEach(function (button) {
            button.classList.remove("is-selected");
        });
        const selectedButton = document.querySelector(`.choice[data-index="${index}"]`);
        if (selectedButton) {
            selectedButton.classList.add("is-selected");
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
    updateProgress: function (lineIndex, total) {
        document.querySelector("#progress-fill").style.width = (lineIndex / total * 100) + "%";
        document.querySelector("#progress-count").textContent = `${lineIndex + 1}/${total}`;
    },

    // Show "Correct!" or "Try again"
    showFeedback: function (message) {
        const feedback = document.querySelector("#feedback");
        feedback.textContent = message;
    }
};