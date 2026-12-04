<h1 align="center">Click Current</h1>

<p align="center"><strong>Your mouse battery, at a glance.</strong></p>

<p align="center">
  See the charge in your GNOME top bar. Click the indicator for the mouse model, battery level, and charging status.
</p>

<p align="center">
  <img src="docs/click-current.png" width="360" alt="Click Current showing a Logitech G502 X LIGHTSPEED at 95% and discharging">
</p>

<p align="center">
  <a href="#install">Install from source</a> · <a href="#compatibility">Check compatibility</a> · <a href="https://github.com/Alexsander33set/click-current/issues">Report an issue</a>
</p>

## What you get

- **Battery level in the top bar.** See a percentage when your mouse reports one, or a level such as **Low** when that’s all the device provides.
- **One menu for your mice.** Check each mouse’s battery and charging status. With multiple percentage readings, the top bar shows the lowest one.
- **Updates as you use it.** The indicator follows UPower events, with a periodic check as a fallback. Use **Refresh battery** to reread the latest value available from UPower.

## Compatibility

Click Current targets **GNOME Shell 46** and requires a mouse whose battery is reported by **UPower**. It was tested on Zorin OS with a Logitech G502 X LIGHTSPEED. Multiple mice and reconnection were also tested with a simulated UPower service.

If you’re unsure whether your mouse is supported, run `upower -d` and look for its model under a device of type `mouse`.

## Install

Clone the repository and build the bundle.

```sh
git clone https://github.com/Alexsander33set/click-current.git
cd click-current
gnome-extensions pack --extra-source=battery.js --extra-source=COPYING
gnome-extensions install click-current@alexsander33set.github.io.shell-extension.zip
```

Sign out and back in on Wayland so GNOME Shell discovers the extension. Then enable **Click Current** in the Extensions app.

## Source and support

- [`battery.js`](battery.js) reads battery data over the system D-Bus and orders the devices for display.
- [`extension.js`](extension.js) builds the panel indicator and menu and controls their lifetime.
- [`stylesheet.css`](stylesheet.css) sets the layout and the charge bar colors.

To report a problem, include your GNOME Shell version, mouse model, and whether UPower lists the mouse. Omit the serial number.

Click Current was developed with AI assistance. Before submitting it to GNOME Extensions, the maintainer should read both JavaScript files and verify they can explain, debug, and maintain them. [GNOME extension review guidelines](https://gjs.guide/extensions/review-guidelines/review-guidelines.html#extensions-must-not-be-ai-generated)

## License

[GPL-2.0-or-later](COPYING).
