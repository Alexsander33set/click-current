#!/bin/sh
# SPDX-License-Identifier: GPL-2.0-or-later
exec dbus-run-session -- sh -c 'export GIO_USE_VFS=local DBUS_SYSTEM_BUS_ADDRESS="$DBUS_SESSION_BUS_ADDRESS"; exec gjs -m tests/events.js "$@"' sh "$@"
