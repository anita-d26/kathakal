# Kathakal

Kathakal (കഥകൾ, Malayalam for "stories") is a game that teaches beginner Malayalam through short story missions set in everyday Kerala scenes.

**Live site:** https://kathakal-eight.vercel.app

## Why I'm building this

Most language-learning apps don't offer Malayalam. Many people from Kerala living in other countries, and their families, can understand some Malayalam but can't speak or read it confidently. Kathakal makes practice feel like a game, with real-life scenes and short sessions that fit between daily activities.

## Features

- **Story missions:** short conversations with characters like a neighbor auntie, Ammachi and a tea stall uncle. Every line shows Malayalam script, transliteration and (with a hint) English.
- **Four kinds of exercises:**
  - **Choose** the right reply from three options
  - **Type** the reply in English letters or Malayalam. Spelling is forgiving, since there's no single standard way to write Malayalam in English letters.
  - **Build** the reply by putting Malayalam word tiles in the right order
  - **Say** the reply out loud with speech recognition (compatible with Chrome), with a skip option when speaking isn't possible
- **Mission map:** completed missions show stars, the current mission is highlighted, and later missions unlock in order
- **Stars:** 3 for a perfect mission, 2 for one or two mistakes, 1 for more
- **Flashcards:** every learned word becomes a card that flips to show its meaning
- **Daily challenge:** a quick review of learned words that keeps your streak going
- **Progress page:** streak, words learned, missions done, stars and a chart of new words per day
- **Saved progress:** everything is saved in the browser, so it's still there next time

## Pages

- **Home:** stats, continue your next mission, today's challenge and word of the day
- **Missions:** your path through the story missions
- **Practice:** flashcards of everything you've learned
- **Progress:** stats and a chart of new words this week

## Built with

- HTML, CSS and JavaScript
- MVC structure: `model.js` (data, rules and saved progress), `view.js` (what's on screen) and `controller.js` (user actions)
- JSON for mission content (`data/missions.json`)
- localStorage for saving progress
- Chart.js for the progress chart
- Web Speech API for the speaking exercises
- Figma for wireframes and mockups

## Running it locally

Because the game loads mission data from a JSON file, open it with a local server (for example, VS Code Live Server) instead of double-clicking `index.html`. Use Chrome to try the speaking exercises.

## Thanks

Thanks to my family for checking the Malayalam <3

## Author

Anita Daniel