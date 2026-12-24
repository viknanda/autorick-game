# AutoRick 2.0: Mumbai (playable prototype)

A 3D version of AutoRick, kept apart from the live game in the folder above. No build step:
serve this folder over HTTP and open `index.html`, for example `npx serve mumbai`.

- `js/sim.js` the rules: driving, traffic, horn, combos, passengers, chai turbo, weather and puddles. No graphics, so it can be run and tested in Node.
- `js/garage.js` rickshaws, paint and upgrades: prices, what they do, and saving.
- `js/riders.js` who you pick up, what they like and what they say.
- `js/world.js`, `js/models.js` the street and everything on it, all modelled in code.
- `js/stage.js` camera, lights, effects and picture quality levels.
- `js/main.js`, `style.css` touch controls and the on-screen display.
- `js/sound.js`, `audio/groove.wav` live sound effects and the original music loop. `audio/silence.wav` plays along
  so that iPhones count the game as media; without it the silent switch mutes everything.
- `vendor/three.min.js` is three.js 0.188, bundled and minified.
