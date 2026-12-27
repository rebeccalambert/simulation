# Best Laid Plans

A life sim for your phone. You steer one broke 18-year-old. You make the plan; personality, other people and bad luck have other ideas.

Play it on GitHub Pages, then on iPhone use **Share → Add to Home Screen** to install it. It works offline. Everything is saved on the device, so use **Menu → Back up or restore** to keep a copy.

## How it's built

Plain HTML, CSS and JavaScript. No build step and no dependencies: what's in the repo is what gets served.

| File | What it does |
|---|---|
| `js/data.js` | Traits, jobs, actions, homes, names, prices |
| `js/events.js` | All the trouble: when it can happen, why, and what each choice does |
| `js/variants.js` | The most common trouble, told other ways |
| `js/temptations.js` | Bad ideas that turn up when you're weak enough to like them |
| `js/body.js`, `js/body-events.js` | Eating, exercise and smoking: habits, slow damage, warnings and what they lead to |
| `js/vices.js`, `js/vice-events.js` | Bad ideas you go looking for: getting drunk, pills, crime, and what follows |
| `js/grudges.js`, `js/grudge-events.js` | Affairs, rumors, sabotage, blackmail, temper and revenge, and people getting you back |
| `js/chapter-events.js` | Life by decade, and the chapter markers |
| `js/twists.js` | Mornings when the day itself is different |
| `js/places.js`, `js/place-events.js` | Going out to the gym, school and bar, meeting people, and moving house |
| `js/goals.js` | Life goals |
| `js/career.js`, `js/career-events.js` | What promotions take, bluffing, and managing, coasting or owning a business |
| `js/partner.js`, `js/partner-events.js` | What your partner wants, asks for, and does without you |
| `js/storylines.js`, `js/story-events.js` | Three stories that last weeks: a rival, a friend's business, and a sibling who turns up |
| `js/family.js`, `js/family-events.js` | Marriage, pregnancy, children, custody, and carrying on after a death |
| `js/sim.js` | The rules. No DOM, seeded randomness, so it can run without a browser |
| `js/render.js` | Draws the dollhouse and everyone in it |
| `js/ui.js` | Screens, taps and the clock |
| `js/save.js` | Saving, backup and restore |
| `sw.js` | Offline play |

Every person runs on the same rules and `S.playerId` says which one you control. When you die, that's how you carry on as a spouse or child.

## Working on it

```bash
npm start
```

```bash
npm test
```

`npm run balance` plays whole lives automatically and reports how long people live, how they die and how much money they have. Run it after changing numbers.
