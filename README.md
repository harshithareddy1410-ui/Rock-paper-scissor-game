# Rock Paper Scissors - Neon Arena

A modern, responsive Rock Paper Scissors game built with **HTML5, CSS3 and vanilla JavaScript**.
No frameworks, no backend, no database - just open it in a browser.

## Features

- Welcome screen with clear "How to Play" instructions
- Glassmorphism UI with a dark neon gaming theme (purple / blue / cyan gradients)
- Best-of-5 match mode with a round counter and round-result tracker
- 3-2-1 countdown animation before the computer's move is revealed
- Animated win, lose and draw messages
- Confetti celebration on round wins and on winning the match
- Live scoreboard: player, computer and draws
- Final winner announcement after 5 rounds
- Play Again, Reset Game and Main Menu buttons
- Further moves are blocked once the match is over
- Sound effects (generated in the browser) with a mute / unmute button
- Keyboard shortcuts: `R` = Rock, `P` = Paper, `S` = Scissors
- Fully responsive: mobile, tablet and desktop

## Project Structure

```
rock-paper-scissors/
│
├── index.html   - page structure (welcome screen, game screen, final modal)
├── style.css    - all styling and animations
├── script.js    - game logic, sounds and effects
└── README.md    - this file
```

## How to Run

1. Open the `rock-paper-scissors` folder in Visual Studio Code.
2. Install the **Live Server** extension (by Ritwick Dey) if you do not have it.
3. Right-click `index.html` and choose **Open with Live Server**.

You can also simply double-click `index.html` to open it in your browser.

## Game Rules

- Rock beats Scissors
- Paper beats Rock
- Scissors beats Paper
- A match is exactly 5 rounds. Draws count as played rounds.
- After round 5, the player with the higher score wins. Equal scores mean a tie.

## Customising

- Change colours in the `:root` block at the top of `style.css`.
- Change the number of rounds with `TOTAL_ROUNDS` at the top of `script.js`.
- Change the countdown speed with `COUNTDOWN_STEP_MS` in `script.js`.

## Technologies

HTML5 - CSS3 (Flexbox, Grid, backdrop-filter, keyframe animations) - JavaScript ES6 (Web Audio API, Canvas API)
