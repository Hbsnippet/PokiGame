# Wreckoon

A 3D browser game made for Poki. A raccoon drags a wrecking ball through a toy town. Rubble sticks to the ball and makes it bigger, until it can flatten the giant landmark before the 60 seconds run out. Each landmark fights back in its own way, and dashing dodges it. Every few size-ups you pick one of three powers, so rounds play differently. Coins buy upgrades and new balls, and there are six towns that repeat with tougher buildings.

Controls: drag in circles on a phone, circle the mouse on a computer (click first), or use WASD / arrow keys. Dash with the blue button or a second finger on a phone, and with Space or a click on a computer. Esc or P pauses.

## Run it

```
npm install
npm run dev      # test page on http://localhost:8080
npm test         # a bot plays the game to check difficulty
npm run build    # writes dist/, preview/ and docs/
```

- `dist/index.html` is the file to upload to Poki. It loads the Poki SDK.
- `docs/index.html` is the public web page, without ads or video buttons. Vercel builds and serves it using `vercel.json`. GitHub Pages can also serve it from the `main` branch and the `/docs` folder. It is committed, so run `npm run build` before you commit game changes.
- `preview/index.html` is a test copy without the SDK. Its "video" buttons give the reward straight away.

Everything (code, font, models, sound) is inside one HTML file of about 700 KB, so nothing is loaded from other sites except the Poki SDK.

## Where things are

| File | What it does |
| --- | --- |
| `src/config.js` | All balance numbers: timer, prices, building strength, towns, ball skins |
| `src/sim.js` | Game rules and physics, no graphics |
| `src/render.js`, `src/models.js` | 3D view and models, built in code with three.js |
| `src/main.js` | Input, screens, saving |
| `src/sdk.js` | Poki events and ads |
| `src/i18n.js` | Text in English, Spanish, Portuguese, French, German and Hindi |
| `tools/bot.mjs` | Bot that plays through the towns: `node tools/bot.mjs 20` |

## Where the ads are

- `commercialBreak` after each round, before the next one. Poki decides whether an ad shows.
- `rewardedBreak` for +15 seconds when time runs out (once per round), for taking all three powers instead of one, and for double coins on the result screen.
