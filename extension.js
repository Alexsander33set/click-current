// SPDX-License-Identifier: GPL-2.0-or-later

import Cairo from 'cairo';
import Clutter from 'gi://Clutter';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {Extension, gettext as _} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {BatteryMonitor} from './battery.js';

function stateLabel(state) {
    switch (state) {
    case 1: return _('Charging');
    case 2: return _('Discharging');
    case 3: return _('Empty');
    case 4: return _('Fully charged');
    case 5: return _('Waiting to charge');
    case 6: return _('Waiting to discharge');
    default: return _('Charge state unknown');
    }
}

function chargeLabel(battery) {
    if (battery.percentage !== null)
        return _('%d%%').format(battery.percentage);

    switch (battery.level) {
    case 3: return _('Low');
    case 4: return _('Critical');
    case 6: return _('Normal');
    case 7: return _('High');
    case 8: return _('Full');
    default: return _('Unavailable');
    }
}

function chargeBand(percentage) {
    if (percentage <= 10)
        return 'critical';
    if (percentage <= 25)
        return 'low';
    return 'normal';
}

function paintMouse(area) {
    const [width, height] = area.get_surface_size();
    const context = area.get_context();
    const color = area.get_theme_node().get_foreground_color();
    const size = Math.min(width, height);

    context.translate((width - size) / 2, (height - size) / 2);
    context.scale(size / 20, size / 20);
    context.setLineCap(Cairo.LineCap.ROUND);
    context.setLineJoin(Cairo.LineJoin.ROUND);
    context.setLineWidth(1.5);
    context.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255);
    context.moveTo(4.3, 8);
    context.curveTo(4.3, 4.7, 6.7, 2.3, 10, 2.3);
    context.curveTo(13.3, 2.3, 15.7, 4.7, 15.7, 8);
    context.lineTo(15.7, 12);
    context.curveTo(15.7, 15.3, 13.3, 17.7, 10, 17.7);
    context.curveTo(6.7, 17.7, 4.3, 15.3, 4.3, 12);
    context.closePath();
    context.stroke();

    context.setLineWidth(1.3);
    context.moveTo(10.2, 5.5);
    context.lineTo(8.4, 9.9);
    context.lineTo(11.5, 9.9);
    context.lineTo(9.8, 14.2);
    context.stroke();
    context.$dispose();
}

function mouseMark(styleClass) {
    const mark = new St.DrawingArea({style_class: styleClass});
    mark.connect('repaint', paintMouse);
    return mark;
}

function chargeBar(percentage) {
    const bar = new St.DrawingArea({
        style_class: `click-current-bar click-current-${chargeBand(percentage)}`,
        x_expand: true,
    });
    bar.connect('repaint', area => {
        const [width, height] = area.get_surface_size();
        const context = area.get_context();
        const color = area.get_theme_node().get_foreground_color();
        const track = area.get_theme_node().get_background_color();
        const radius = height / 2;

        context.setLineCap(Cairo.LineCap.ROUND);
        context.setLineWidth(height);
        context.setSourceRGBA(track.red / 255, track.green / 255, track.blue / 255, track.alpha / 255);
        context.moveTo(radius, radius);
        context.lineTo(width - radius, radius);
        context.stroke();
        if (percentage > 0) {
            const length = (width - height) * percentage / 100;
            const start = area.get_text_direction() === Clutter.TextDirection.RTL
                ? width - radius : radius;
            const end = start === radius ? start + length : start - length;
            context.setSourceRGBA(color.red / 255, color.green / 255, color.blue / 255, color.alpha / 255);
            context.moveTo(start, radius);
            context.lineTo(end, radius);
            context.stroke();
        }
        context.$dispose();
    });
    return bar;
}

export default class ClickCurrent extends Extension {
    enable() {
        this._indicator = new PanelMenu.Button(0.5, this.metadata.name);
        const panelBox = new St.BoxLayout({style_class: 'click-current-panel'});
        panelBox.add_child(mouseMark('click-current-panel-mark'));
        this._label = new St.Label({text: '—', y_align: Clutter.ActorAlign.CENTER});
        panelBox.add_child(this._label);
        this._indicator.add_child(panelBox);
        Main.panel.addToStatusArea(this.uuid, this._indicator);

        const menu = this._indicator.menu;
        const section = new PopupMenu.PopupMenuSection();
        menu.addMenuItem(section);
        const header = new St.BoxLayout({style_class: 'click-current-header'});
        header.add_child(mouseMark('click-current-menu-mark'));
        header.add_child(new St.Label({
            text: this.metadata.name,
            style_class: 'click-current-brand',
            y_align: Clutter.ActorAlign.CENTER,
        }));
        section.box.add_child(header);

        this._devices = new St.BoxLayout({
            vertical: true, style_class: 'click-current-devices',
        });
        section.box.add_child(this._devices);
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        const refresh = menu.addAction(_('Refresh battery'),
            () => this._monitor.refresh(), 'view-refresh-symbolic');
        // Hover gives menu items keyboard focus, which some themes keep highlighting.
        refresh.connectObject('notify::hover', () => {
            if (!refresh.hover && refresh.has_key_focus() && menu.isOpen)
                menu.actor.grab_key_focus();
        }, this._indicator);
        this._menuSignal = menu.connect('open-state-changed', (_menu, open) => {
            if (open)
                this._monitor.refresh();
        });

        this._message(_('Reading mouse batteries…'));
        this._monitor = new BatteryMonitor(result => this._render(result));
        this._monitor.start();
    }

    disable() {
        this._monitor?.stop();
        this._monitor = null;
        if (this._menuSignal) {
            this._indicator.menu.disconnect(this._menuSignal);
            this._menuSignal = 0;
        }
        this._label?.destroy();
        this._devices?.destroy();
        this._indicator?.destroy();
        this._indicator = null;
        this._label = null;
        this._devices = null;
        this._lastResult = null;
    }

    _message(text) {
        this._devices.add_child(new St.Label({text, style_class: 'click-current-message'}));
    }

    _render(result) {
        const signature = JSON.stringify(result);
        if (signature === this._lastResult)
            return;
        this._lastResult = signature;

        const [first] = result.devices;
        const hasLevel = first && (first.percentage !== null || first.level !== null);
        this._label.text = hasLevel ? chargeLabel(first) : '—';
        const description = first
            ? _('%s: %s, %s').format(first.model || _('Wireless mouse'), chargeLabel(first), stateLabel(first.state))
            : _('Mouse battery unavailable');
        this._indicator.set_accessible_name(_('%s. %s').format(this.metadata.name, description));

        this._devices.destroy_all_children();
        if (!result.available) {
            this._message(_('Battery service unavailable'));
        } else if (result.devices.length === 0) {
            this._message(_('No mouse battery detected'));
        } else {
            for (const battery of result.devices)
                this._devices.add_child(this._deviceRow(battery));
        }
    }

    _deviceRow(battery) {
        const body = new St.BoxLayout({
            vertical: true, x_expand: true, style_class: 'click-current-device',
        });
        const model = new St.Label({
            text: battery.model || _('Wireless mouse'),
            style_class: 'click-current-model',
        });
        model.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
        model.clutter_text.line_wrap = true;
        body.add_child(model);

        const details = new St.BoxLayout({
            style_class: 'click-current-details',
        });
        details.add_child(new St.Label({
            text: chargeLabel(battery),
            style_class: 'click-current-value',
            y_align: Clutter.ActorAlign.CENTER,
        }));
        details.add_child(new St.Label({
            text: stateLabel(battery.state),
            style_class: 'click-current-state',
            x_expand: true,
            x_align: Clutter.ActorAlign.END,
            y_align: Clutter.ActorAlign.CENTER,
        }));
        body.add_child(details);
        if (battery.percentage !== null)
            body.add_child(chargeBar(battery.percentage));
        return body;
    }
}
