An experimental mobile web game made with Antigravity inspired by an on-the-ground "auto rick" ride in Mumbai.

Published on [itch.io](https://vibepanda.itch.io/autorick) or available as a Progressive Web App (PWA) [here](https://viknanda.github.io/autorick-game/).

## How it is put together

A 3D rickshaw game in five cities: Mumbai, Delhi, Bengaluru, Chennai and Kolkata.
No build step: serve this folder over HTTP and open `index.html`, for example `npx serve`.

- `js/sim.js` the rules: driving, traffic, horn, combos, passengers, chai turbo, weather and puddles. No graphics, so it can be run and tested in Node.
- `js/garage.js` rickshaws, paint and upgrades: prices, what they do, and saving.
- `js/riders.js` who you pick up, what they like and what they say.
- `js/cities.js` what makes each city play differently: traffic, weather, passengers and what people shout.
- `js/looks.js` how each city looks: colours, shops, sky, vehicles and the order its streets and landmarks come in.
- `js/landmarks.js` the sights, one function per 48 m block; `js/street.js` the buildings, trees and carts between them.
- `js/world.js` sky, road and the endless loop of blocks; `js/models.js` vehicles and people. All modelled in code.
- To add a city, add an entry to `cities.js` and `looks.js` with the same id, and any new blocks to `landmarks.js`.
  Only one city is on the graphics chip at a time: `Stage.visit()` throws the old one away first.
- `js/stage.js` camera, lights, effects and picture quality levels.
- `js/bars.js` the 3D handlebar: throttle, brake lever, bulb horn and speedometer. `layBars()` in `main.js` lays the touch areas over it.
- `main.js` has two ways to drive, `sides` and `pedals`: hold a side to turn and tip the phone, or slide the left thumb to steer with
  Go and Brake under the right one (what phones start with). Players pick on the controls card, and each has its own practice.
- `js/tilt.js` the phone as a pedal. On claude.ai it needs the `motion` capability, and works in a browser but not in the Claude app.
- `js/phone.js` the drawing of a phone being tipped: in the question before the first ride, on the level card and in the practice.
- `js/main.js`, `style.css` touch controls and the on-screen display.
- `js/arch.js` the start screen's palace arch, drawn to fit any screen; the camera points through its opening.
- `js/sound.js`, `audio/groove.wav`, `audio/title.mp3` live sound effects and two original loops: one for driving, and a dancing
  start screen tune in Raag Bhupali with dholak and claps. `audio/silence.wav` plays along
  so that iPhones count the game as media; without it the silent switch mutes everything.
- `fonts/names-*.woff2` hold only the letters of the five city names, so a new city needs its own.
- `vendor/three.min.js` is three.js 0.188, bundled and minified.
- `service-worker.js` makes it work offline. List every new file of the game in it.
- `game.js` is not the game: it moves on people whose browser still has the first game's page saved.
- `classic/` is the first AutoRick. It is offered when a device cannot show the 3D game.
