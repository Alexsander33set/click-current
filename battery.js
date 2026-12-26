// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const UPOWER = 'org.freedesktop.UPower';
const UPOWER_PATH = '/org/freedesktop/UPower';
const DEVICE = `${UPOWER}.Device`;
const PROPERTIES = 'org.freedesktop.DBus.Properties';
const UPOWER_DEVICE_TYPE_MOUSE = 5;
const COARSE_LEVELS = new Set([3, 4, 6, 7, 8]);
const BATTERY_PROPERTIES = new Set([
    'Type', 'Model', 'IsPresent', 'State', 'Percentage', 'BatteryLevel',
]);

function mouseBattery(path, properties) {
    const read = name => properties[name]?.deepUnpack();
    if (read('Type') !== UPOWER_DEVICE_TYPE_MOUSE || read('IsPresent') === false)
        return null;

    const level = read('BatteryLevel');
    const percentage = read('Percentage');
    const hasPercentage = !COARSE_LEVELS.has(level) &&
        Number.isFinite(percentage) && percentage >= 0 && percentage <= 100;

    return {
        path,
        model: read('Model')?.trim() ?? '',
        state: read('State') ?? 0,
        percentage: hasPercentage ? Math.round(percentage) : null,
        level: COARSE_LEVELS.has(level) ? level : null,
    };
}

function compareBatteries(first, second) {
    const byPercentage = (first.percentage ?? Infinity) - (second.percentage ?? Infinity);
    const byLevelAvailability = Number(first.level === null) - Number(second.level === null);
    return byPercentage || byLevelAvailability || first.model.localeCompare(second.model) ||
        first.path.localeCompare(second.path);
}

export class BatteryMonitor {
    constructor(publish) {
        this._publish = publish;
        this._bus = null;
        this._cancel = new Gio.Cancellable();
        this._signals = [];
        this._ownerWatch = 0;
        this._retry = 0;
        this._debounce = 0;
        this._reading = false;
        this._queued = false;
    }

    start() {
        this.refresh();
    }

    async _connect() {
        const bus = await new Promise((resolve, reject) => {
            Gio.bus_get(Gio.BusType.SYSTEM, this._cancel, (_source, result) => {
                try {
                    resolve(Gio.bus_get_finish(result));
                } catch (error) {
                    reject(error);
                }
            });
        });
        if (this._cancel.is_cancelled())
            return;

        this._bus = bus;
        this._signals.push(bus.signal_subscribe(
            'org.freedesktop.login1', 'org.freedesktop.login1.Manager',
            'PrepareForSleep', '/org/freedesktop/login1', null, Gio.DBusSignalFlags.NONE,
            (_bus, _sender, _path, _interface, _signal, parameters) => {
                const [sleeping] = parameters.deepUnpack();
                if (!sleeping)
                    this._scheduleRefresh();
            }));
        for (const member of ['DeviceAdded', 'DeviceRemoved']) {
            this._signals.push(this._bus.signal_subscribe(
                UPOWER, UPOWER, member, UPOWER_PATH, null,
                Gio.DBusSignalFlags.NONE, () => this._scheduleRefresh()));
        }
        this._signals.push(this._bus.signal_subscribe(
            UPOWER, PROPERTIES, 'PropertiesChanged', null, DEVICE,
            Gio.DBusSignalFlags.NONE,
            (_bus, _sender, _path, _interface, _signal, parameters) => {
                const [, changed, invalidated] = parameters.deepUnpack();
                const properties = [...Object.keys(changed), ...invalidated];
                if (properties.some(name => BATTERY_PROPERTIES.has(name)))
                    this._scheduleRefresh();
            }));
        this._ownerWatch = Gio.bus_watch_name_on_connection(
            this._bus, UPOWER, Gio.BusNameWatcherFlags.NONE,
            () => this.refresh(), () => this.refresh());
    }

    stop() {
        this._cancel.cancel();
        this._publish = null;
        for (const signal of this._signals)
            this._bus.signal_unsubscribe(signal);
        this._signals = [];
        if (this._ownerWatch) {
            Gio.bus_unwatch_name(this._ownerWatch);
            this._ownerWatch = 0;
        }
        if (this._retry) {
            GLib.Source.remove(this._retry);
            this._retry = 0;
        }
        if (this._debounce) {
            GLib.Source.remove(this._debounce);
            this._debounce = 0;
        }
        this._bus = null;
    }

    _scheduleRefresh() {
        if (this._debounce || this._cancel.is_cancelled())
            return;

        this._debounce = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._debounce = 0;
            this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }

    async refresh(retry = true) {
        if (this._cancel.is_cancelled())
            return;
        if (this._retry) {
            GLib.Source.remove(this._retry);
            this._retry = 0;
        }
        if (this._reading) {
            this._queued = true;
            return;
        }

        this._reading = true;
        try {
            do {
                this._queued = false;
                const {failed, ...result} = await this._read();
                if (this._queued)
                    retry = true;
                else if (retry && failed && !this._cancel.is_cancelled()) {
                    // Retry a transient failure once, even if no further signal arrives.
                    this._retry = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 3, () => {
                        this._retry = 0;
                        this.refresh(false);
                        return GLib.SOURCE_REMOVE;
                    });
                }
                if (!this._queued && !this._cancel.is_cancelled())
                    this._publish(result);
            } while (this._queued && !this._cancel.is_cancelled());
        } catch (error) {
            if (!this._cancel.is_cancelled())
                console.error(error);
        } finally {
            this._reading = false;
        }
    }

    async _read() {
        let paths;
        try {
            if (!this._bus)
                await this._connect();
            if (this._cancel.is_cancelled())
                return {available: false, devices: [], failed: true};
            [paths] = await this._call(UPOWER_PATH, UPOWER, 'EnumerateDevices', null);
        } catch {
            return {available: false, devices: [], failed: true};
        }

        let failed = false;
        const devices = await Promise.all(paths.map(async path => {
            const parameters = new GLib.Variant('(s)', [DEVICE]);
            let properties;
            try {
                [properties] = await this._call(path, PROPERTIES, 'GetAll', parameters);
            } catch {
                // A peripheral can disappear between enumeration and the property read.
                failed = true;
                return null;
            }
            return mouseBattery(path, properties);
        }));
        return {available: true, failed, devices: devices.filter(Boolean).sort(compareBatteries)};
    }

    _call(path, iface, method, parameters) {
        return new Promise((resolve, reject) => {
            this._bus.call(UPOWER, path, iface, method, parameters, null,
                Gio.DBusCallFlags.NO_AUTO_START, 3000, this._cancel, (connection, result) => {
                    try {
                        resolve(connection.call_finish(result).deepUnpack());
                    } catch (error) {
                        reject(error);
                    }
                });
        });
    }
}
