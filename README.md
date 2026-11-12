# Kathakal

**Kathakal** (കഥകൾ, Malayalam for "stories") is a browser game that teaches beginner Malayalam through short story missions set in everyday Kerala scenes.

Live site: https://anita-d26.github.io/kathakal/

## Why I'm building this

Most language-learning apps don't offer Malayalam. Many people from Kerala living in other countries, and their families, can understand some Malayalam but can't speak or read it confidently. Kathakal makes practice feel like a game, with real-life scenes and short sessions that fit between daily activities.

## Features

- **Story missions:** short dialogues where choosing the right word or phrase moves the story forward
- **Script support:** every word is shown in Malayalam script, transliteration, and English
- **Mission map:** shows completed, current, and locked missions
- **Practice:** flashcard review, speaking practice, and writing practice by tracing or typing
- **Daily challenge:** a quick practice round that keeps your streak going
- **Progress tracking:** completed missions, streaks, words learned, and a progress chart
- **AI conversation partner:** after a mission, practice a short conversation in that scene, with hints when you get stuck
- **Stretch goal:** unlockable cultural notes about Kerala food and traditions

## Pages

- **Home:** today's challenge, current streak, and a customizable layout
- **Mission Map:** your path through the missions
- **Practice:** speaking, writing, and flashcard review
- **Progress:** stats and a chart of what you've learned

## Built with

- HTML, CSS, and JavaScript
- MVC structure (Model, View, Controller)
- JSON for mission content
- localStorage for saving progress
- Chart.js for the progress chart (planned)
- Figma for wireframes and mockups


## Running it locally

Because the game loads mission data from a JSON file, open it with a local server (for example, VS Code Live Server) instead of double-clicking `index.html`.

## Author

Anita Daniel