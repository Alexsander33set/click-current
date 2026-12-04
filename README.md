# Click Current

![Click Current panel and battery menu](docs/click-current.png)

See your wireless mouse battery in the GNOME top bar. Open the menu to check the mouse model, battery level and charge status. Use **Refresh battery** to read the latest value from UPower.

Click Current works with mice that report their batteries through UPower. It shows a level such as **Low** when a device reports a category instead of a percentage. If several mice report percentages, the panel shows the lowest one and the menu lists every detected mouse.

## Compatibility

- GNOME Shell 46 with UPower
- Tested on Zorin OS with a Logitech G502 X LIGHTSPEED
- Reconnection and multiple mice were also tested with a simulated UPower service

## Install locally

From the source directory, build and install the bundle.

```sh
gnome-extensions pack --extra-source=battery.js --extra-source=COPYING
gnome-extensions install click-current@alexsander33set.github.io.shell-extension.zip
```

On Wayland, sign out and back in so GNOME Shell discovers the new extension. Then enable **Click Current** in the Extensions app.

## Code and maintenance

`extension.js` builds the panel indicator and menu. `battery.js` reads UPower over the system D-Bus. It listens for changes to battery state and device presence, and releases its subscriptions, timers and in-flight operations when the extension is disabled.

To report a problem, include your GNOME Shell version, mouse model, and whether the mouse appears in `upower -d`. The serial number is unnecessary.

Click Current was developed with AI assistance. Before submitting it to GNOME Extensions, the maintainer should read both JavaScript files and verify that they can explain, debug and maintain them. See the [GNOME extension review guidelines](https://gjs.guide/extensions/review-guidelines/review-guidelines.html#extensions-must-not-be-ai-generated).

## License

GPL-2.0-or-later. See [COPYING](COPYING).
