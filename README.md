# Marble horde

Prototype: a horde-survival game where you are a marble and momentum is the weapon.
Tilt the phone to roll. Hit enemies fast and they fly; get caught slow and you take damage.

The question this answers: **is ramming a crowd with a tilted marble fun within 30 seconds?**

## Run it

`npm run dev` serves the page. Touch drag, arrow keys and WASD work anywhere.

Tilt on iPhone needs an **https** page opened in Safari. A plain `http://` LAN address will not
get sensor data, so use a tunnel or a static host. Turn on Orientation Lock while testing.

## Test it

    npm install
    pip install playwright      # uses your installed Google Chrome
    npm test

The smoke test checks tilt mapping, a ramp jump, a pit fall, and plays with a simple bot.
It prints results and writes screenshots to `shots/`; it has no assertions yet.
