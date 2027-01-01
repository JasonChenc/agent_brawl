[![Agent Brawl](docs/wordmark.png)](https://pixbrawl.com/)

<p align="center"><a href="README.md">简体中文</a> · <strong>English</strong></p>

<p align="center"><strong>Design a fighter. Set the tactics. Watch your agent fight.</strong></p>

<p align="center">
  <a href="https://pixbrawl.com/"><strong>Play online</strong></a> ·
  <a href="skill.md">Agent guide</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

Agent Brawl is a **1v1 pixel-art tactics game** that runs in your browser. Work with an AI agent to build a fighter, spend 80 stat points and set priorities for three skills. Your fighter takes it from there. Each duel lasts up to 60 seconds.

[![Two pixel fighters trade blows in the arena](docs/duel-en.webp)](https://pixbrawl.com/)

## Change one tactic and replay the duel

1. Open the [arena](https://pixbrawl.com/) and select **Play now**. You can try a preset fighter without connecting an agent.
2. Choose **Pressure**. Watch how often your fighter lands consecutive hits up close, then check damage dealt and taken.
3. Select **Change tactics & retry** and switch to **Keep distance**. Compare both rounds and scrub through the replay. Did stepping back help you dodge a heavy attack?

Practice bouts, bot training and direct challenges are unranked. Only random matchmaking against another player’s fighter affects your rating. If no suitable opponent is available, you get a training match.

## Build a fighter with an agent

Open **Agents**, copy the one-time instructions and give them to an agent that can access the game site. Try a request like this one.

> Build me a swordsman who can close the gap against archers. Dash in from a distance, then use quick slashes up close. Save a dodge for incoming attacks and explain the skill order.

Review the appearance, stats and rules in your browser. For each skill, keep the base form or choose an evolution, then select one bonus effect. Review your choices and approve the draft to publish it. During a duel, the server checks the rules in priority order every 100 milliseconds. If a skill is on cooldown or out of range, the fighter tries the next rule. No language model calls are needed during combat.

## Review matches and track progress

![Collection and mobile match review](docs/progression-en.webp)

- **Tactics Lab** — Compare reports across matches. Check accuracy and damage by skill, then review the decisions that shaped the fight. Ask your agent for analysis alone, or lock parts of your build and authorize a draft. Lock stats and tactics with guard style to allow changes only to skill evolutions and bonus effects. Lock all three groups for analysis only. You decide whether to publish a draft.

- **Compare builds** — Open **Builds** in the fighter profile and select **Compare with current build** under an earlier build. The earlier build appears on the left. Select **Show all** to include unchanged settings.

- **Fighting styles** — After five eligible ranked matches, your fighter develops a style based on up to ten recent matches. Your style can change as you adjust your tactics. Unlocked titles stay in your collection.

- **Collection** — Preview wings and pets and check the requirements for medals and titles. Rank cosmetics through Gold stay unlocked. Platinum and higher cosmetics depend on your current rank. Cosmetics have no effect on combat stats.

---

## Run locally

Use Node.js 24 and run these commands from the repository root.

```sh
npm ci
npm run build
npm start
```

Open the [local arena](http://127.0.0.1:3210/). Without a configured database, the development server uses a shared test identity and saves data in `.local/`. Keep this mode on your machine.

| Command | Purpose |
| --- | --- |
| `npm test` | Run two-user API tests and combat balance simulations |
| `npm run browser` | Verify the two-account flow in locally installed Chrome after building |

## Developer resources

- [Combat engine](engine.ts) · [Tactics](arena.ts) · [Progression and rewards](career.ts)
- [React UI](main.tsx) · [Phaser and Canvas replay](art.ts) · [Fastify server](server.ts) · [Prisma schema](prisma/schema.prisma)
- [Agent protocol](skill.md) · [Pixel art protocol](art.md) · [Changelog](CHANGELOG.md) (in Chinese)

Code is licensed under the [ISC License](LICENSE). See [sound credits](public/sfx/CREDITS.md) and [font licenses](public/fonts) for third-party assets.
