# Marble horde

Prototype: a horde-survival game where you are a marble and momentum is the weapon.
Pick a class with a tap ability (arrow, fireball, knockback or shield) and unlock skills between runs.
Two modes: a generated dungeon with XP and levels, and the original arena with waves.
Tilt the phone to roll. Hit enemies fast and they fly; get caught slow and you take damage.

The question this answers: **is ramming a crowd with a tilted marble fun within 30 seconds?**

## Run it

`npm run dev` serves the page. Touch drag, arrow keys and WASD work anywhere.

Tilt on iPhone needs an **https** page opened in Safari. A plain `http://` LAN address will not
get sensor data, so use a tunnel or a static host. Turn on Orientation Lock while testing.

Art, sound and the iPhone app are covered in `ASSETS.md`.

## Test it

    npm install
    pip install playwright      # uses your installed Google Chrome
    npm test

The smoke test checks tilt mapping, a ramp jump, a pit fall, and plays with a simple bot.
`test/assets.py` checks every file format and fallback. `test/skills.py` checks every ability and skill. `test/boss.py` fights every boss.
`test/dungeon.py` generates 400 floors, rolls through 16 of them and plays with bots.
All of them fail on a broken check and write screenshots to `shots/`.
