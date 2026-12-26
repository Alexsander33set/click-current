<h1 align="center">Click Current</h1>

<p align="center"><strong>Your mouse battery, at a glance.</strong></p>

<p align="center">
  See the charge in your GNOME top bar. Click the indicator for the mouse model, battery level, and charging status.
</p>

<p align="center">
  <strong><a href="https://github.com/Alexsander33set/click-current/releases/latest">Download the extension ZIP</a></strong> · <a href="#install">Install</a> · <a href="#compatibility">Compatibility</a> · <a href="https://github.com/Alexsander33set/click-current/issues/new/choose">Support</a>
</p>

<p align="center">
  <img src="docs/click-current.png" width="360" alt="Click Current showing a Logitech G502 X LIGHTSPEED at 95% and discharging">
</p>

## What you get

- **Battery level in the top bar.** See a percentage when your mouse reports one, or a level such as **Low** when that’s all the device provides.
- **One menu for your mice.** Check each mouse’s battery and charging status. With multiple percentage readings, the top bar shows the lowest one.
- **Updates as you use it.** The indicator follows UPower events without periodic polling. It also checks on startup, after resume and when you open the menu. Failed reads are retried once. Use **Refresh battery** to reread the latest value available from UPower.

## Compatibility

Click Current targets **GNOME Shell 46** and requires a mouse whose battery is reported by **UPower**. It was tested on Zorin OS with a Logitech G502 X LIGHTSPEED and in an isolated Ubuntu 24.04 LTS environment with simulated UPower devices. The extension uses the libraries provided by GNOME Shell and GJS.

If you’re unsure whether your mouse is supported, run `upower -d` and look for its model under a device of type `mouse`.

## Install

1. On the [latest GitHub release](https://github.com/Alexsander33set/click-current/releases/latest), download the `.shell-extension.zip` under **Assets**.
2. In your download folder, run:

   ```sh
   gnome-extensions install click-current@alexsander33set.github.io.shell-extension.zip
   ```

3. On Wayland, sign out and back in. Enable **Click Current** in the Extensions app.

You can follow the [original v1 submission on GNOME Extensions](https://extensions.gnome.org/review/79483).

<details>
<summary>Build from source</summary>

```sh
git clone https://github.com/Alexsander33set/click-current.git
cd click-current
gnome-extensions pack --extra-source=battery.js --extra-source=COPYING
```

Install the generated ZIP with the command above.

Run `sh tests/run.sh --idle` to test simulated mice and service failures on a private D-Bus, including 66 seconds without battery changes.

</details>

## Source and support

- [`battery.js`](battery.js) reads battery data over the system D-Bus and orders the devices for display.
- [`extension.js`](extension.js) builds the panel indicator and menu and controls their lifetime.
- [`stylesheet.css`](stylesheet.css) sets the layout and the charge bar colors.

Use the [bug report form](https://github.com/Alexsander33set/click-current/issues/new/choose) for battery readings, compatibility, or display problems. The form asks for your system, mouse model, and whether UPower reports its battery.

## License

[GPL-2.0-or-later](COPYING).
