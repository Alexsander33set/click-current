// SPDX-License-Identifier: GPL-2.0-or-later
// Run with sh tests/run.sh
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {BatteryMonitor} from '../battery.js';

if (!GLib.getenv('DBUS_SYSTEM_BUS_ADDRESS') ||
    GLib.getenv('DBUS_SYSTEM_BUS_ADDRESS') !== GLib.getenv('DBUS_SESSION_BUS_ADDRESS'))
    throw Error('Run sh tests/run.sh to isolate the simulated services');
const bus = Gio.DBus.session;
const root = '/org/freedesktop/UPower';
const name = 'org.freedesktop.UPower';
const props = 'org.freedesktop.DBus.Properties';
const wait = ms => new Promise(resolve => GLib.timeout_add(0, ms, () => {
    resolve();
    return GLib.SOURCE_REMOVE;
}));
function check(value, label) {
    if (!value)
        throw Error(label);
    print('PASS', label);
}
function own(service) {
    return Gio.bus_own_name_on_connection(bus, service, Gio.BusNameOwnerFlags.NONE, null, null);
}
let owner = own(name);
own('org.freedesktop.login1');
const mouse = root + '/devices/g502';
const mx = root + '/devices/mx';
const bt = root + '/devices/bluetooth';
let paths = [mouse, mx, bt, root + '/devices/keyboard'];
let reads = 0;
let failure = '';
let percentage = 47;
let state = 2;
const api = Gio.DBusExportedObject.wrapJSObject(
    `<node><interface name="${name}"><method name="EnumerateDevices">
    <arg type="ao" direction="out"/></method></interface></node>`, {
        EnumerateDevices() {
            reads++;
            if (failure === 'service')
                throw new Gio.DBusError({code: Gio.DBusError.FAILED, message: 'offline'});
            return paths;
        },
    });
api.export(bus, root);
const devices = paths.map(path => {
    const obj = Gio.DBusExportedObject.wrapJSObject(
        `<node><interface name="${props}"><method name="GetAll">
        <arg type="s" direction="in"/><arg type="a{sv}" direction="out"/>
        </method></interface></node>`, {
            GetAll() {
                if (failure === path)
                    throw new Gio.DBusError({code: Gio.DBusError.FAILED, message: 'unavailable'});
                return {
                    Type: new GLib.Variant('u', path.endsWith('keyboard') ? 6 : 5),
                    Model: new GLib.Variant('s', path === mouse ? 'G502 X' :
                        path === mx ? 'MX Master 3S' : 'Bluetooth Mouse'),
                    State: new GLib.Variant('u', state),
                    Percentage: new GLib.Variant('d', path === mouse ? percentage : 80),
                    BatteryLevel: new GLib.Variant('u', path === bt ? 3 : 1),
                };
            },
        });
    obj.export(bus, path);
    return obj;
});
function changed(key) {
    bus.emit_signal(null, mouse, props, 'PropertiesChanged',
        new GLib.Variant('(sa{sv}as)', [name + '.Device', {}, [key]]));
}
function sleepSignal(sleeping) {
    bus.emit_signal(null, '/org/freedesktop/login1', 'org.freedesktop.login1.Manager',
        'PrepareForSleep', new GLib.Variant('(b)', [sleeping]));
}
let result;
const monitor = new BatteryMonitor(value => result = value);
monitor.start();
await wait(500);
check(result.devices.length === 3 && result.devices[0].percentage === 47 &&
    result.devices[2].percentage === null && result.devices[2].level === 3, 'models, order, coarse level and keyboard filter');
const baseline = reads;
changed('UpdateTime');
sleepSignal(true);
await wait(ARGV.includes('--idle') ? 66000 : 400);
check(reads === baseline, 'no reads on idle, timestamp or sleep');
state = 1;
percentage = 54;
changed('State');
changed('Percentage');
await wait(400);
check(result.devices[0].state === 1 && result.devices[0].percentage === 54 && reads === baseline + 1, 'charging and burst coalescing');
percentage = 100;
state = 4;
sleepSignal(false);
await wait(400);
check(result.devices[1].state === 4 && result.devices[1].percentage === 100, 'resume and full charge');
paths = [mx];
bus.emit_signal(null, root, name, 'DeviceRemoved', new GLib.Variant('(o)', [mouse]));
await wait(400);
check(result.devices.length === 1 && result.devices[0].path === mx, 'disconnect');
paths.push(mouse);
failure = mouse;
bus.emit_signal(null, root, name, 'DeviceAdded', new GLib.Variant('(o)', [mouse]));
await wait(400);
check(result.devices.length === 1 && monitor._retry, 'partial failure on reconnect');
failure = '';
await wait(4100);
check(result.devices.length === 2 && !monitor._retry, 'automatic recovery');
failure = 'service';
await monitor.refresh();
const beforeRetry = reads;
await wait(4200);
check(!result.available && reads === beforeRetry + 1 && !monitor._retry, 'persistent failure stops after one retry');
Gio.bus_unown_name(owner);
await wait(400);
failure = '';
owner = own(name);
await wait(400);
check(result.available && result.devices.length === 2, 'UPower restart');
monitor.stop();
const finalReads = reads;
changed('Percentage');
sleepSignal(false);
await wait(400);
check(reads === finalReads, 'unsubscribe');
