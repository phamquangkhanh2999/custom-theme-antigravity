#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DAEMON_JS="$REPO_ROOT/daemon/theme_daemon.js"
PAYLOAD_JS="$REPO_ROOT/dist/theme_payload.js"
BUILD_PY="$REPO_ROOT/scripts/build_payload.py"
PID_FILE="$REPO_ROOT/daemon.pid"
LOG_FILE="$REPO_ROOT/daemon.log"

SERVICE_LABEL="io.antigravity.custom-theme"
SYSTEMD_UNIT="antigravity-custom-theme.service"

find_node() {
    if ! command -v node >/dev/null 2>&1; then
        echo "[install-unix] Error: Node.js not found in PATH. Install Node.js >= 22." >&2
        exit 1
    fi
    local node_bin
    node_bin="$(command -v node)"
    local major
    major="$("$node_bin" -p "process.versions.node.split('.')[0]")"
    if [ "$major" -lt 22 ]; then
        echo "[install-unix] Error: Node.js >= 22 is required (found v$major at $node_bin)." >&2
        exit 1
    fi
    printf '%s\n' "$node_bin"
}

ensure_payload() {
    if [ -f "$PAYLOAD_JS" ] && [ "${AGY_REBUILD:-0}" != "1" ]; then
        return 0
    fi
    local node_bin
    node_bin="$(find_node)"
    "$node_bin" "$SCRIPT_DIR/build.js"
}

seed_config() {
    local config_path="${AGY_CONFIG_PATH:-$REPO_ROOT/theme_config.json}"
    if [ ! -f "$config_path" ]; then
        cp -n "$REPO_ROOT/theme_config.example.json" "$config_path"
    fi
}

stop_existing_pid() {
    local node_bin
    node_bin="$(find_node)"
    "$node_bin" "$SCRIPT_DIR/process-control.js" stop "$REPO_ROOT"
}

xml_escape() {
    local value="$1"
    value="${value//&/\&amp;}"
    value="${value//</\&lt;}"
    value="${value//>/\&gt;}"
    value="${value//\"/\&quot;}"
    printf '%s' "$value"
}

systemd_quote() {
    local value="$1"
    value="${value//\\/\\\\}"
    value="${value//\"/\\\"}"
    value="${value//%/%%}"
    printf '"%s"' "$value"
}

install_macos() {
    local node_bin="$1"
    local plist_dir="$HOME/Library/LaunchAgents"
    local plist_path="$plist_dir/$SERVICE_LABEL.plist"
    mkdir -p "$plist_dir"

    cat > "$plist_path" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>$SERVICE_LABEL</string>
    <key>ProgramArguments</key>
    <array>
        <string>$(xml_escape "$node_bin")</string>
        <string>$(xml_escape "$DAEMON_JS")</string>
    </array>
    <key>WorkingDirectory</key>
    <string>$(xml_escape "$REPO_ROOT")</string>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>$(xml_escape "$LOG_FILE")</string>
    <key>StandardErrorPath</key>
    <string>$(xml_escape "$LOG_FILE")</string>
</dict>
</plist>
EOF

    local uid_num
    uid_num="$(id -u)"
    launchctl bootout "gui/$uid_num/$SERVICE_LABEL" >/dev/null 2>&1 || launchctl unload "$plist_path" >/dev/null 2>&1 || true
    if launchctl bootstrap "gui/$uid_num" "$plist_path" >/dev/null 2>&1; then
        echo "[install-unix] LaunchAgent loaded via bootstrap: $plist_path"
    else
        launchctl load -w "$plist_path"
        echo "[install-unix] LaunchAgent loaded: $plist_path"
    fi
}

install_linux() {
    local node_bin="$1"
    if command -v systemctl >/dev/null 2>&1 && systemctl --user status >/dev/null 2>&1; then
        local unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
        local unit_path="$unit_dir/$SYSTEMD_UNIT"
        mkdir -p "$unit_dir"

        cat > "$unit_path" <<EOF
[Unit]
Description=Antigravity Custom Theme Daemon
After=graphical-session.target

[Service]
Type=simple
WorkingDirectory=$(systemd_quote "$REPO_ROOT")
ExecStart=$(systemd_quote "$node_bin") $(systemd_quote "$DAEMON_JS")
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
EOF

        systemctl --user daemon-reload
        systemctl --user enable "$SYSTEMD_UNIT"
        systemctl --user restart "$SYSTEMD_UNIT"
        echo "[install-unix] systemd user service active: $unit_path"
    else
        echo "[install-unix] systemd --user unavailable; starting background process with nohup."
        nohup "$node_bin" "$DAEMON_JS" >> "$LOG_FILE" 2>&1 &
        echo "[install-unix] Daemon started (PID $!). Logs: $LOG_FILE"
    fi
}

seed_config
cmd="${1:-install}"
case "$cmd" in
    --foreground|foreground|run)
        NODE_BIN="$(find_node)"
        ensure_payload
        if [ "$(uname -s)" = "Darwin" ]; then
            launchctl bootout "gui/$(id -u)/$SERVICE_LABEL" >/dev/null 2>&1 || true
        elif command -v systemctl >/dev/null 2>&1; then
            systemctl --user stop "$SYSTEMD_UNIT" >/dev/null 2>&1 || true
        fi
        stop_existing_pid
        exec "$NODE_BIN" "$DAEMON_JS"
        ;;
    stop)
        if [ "$(uname -s)" = "Darwin" ]; then
            launchctl bootout "gui/$(id -u)/$SERVICE_LABEL" >/dev/null 2>&1 || true
        elif command -v systemctl >/dev/null 2>&1; then
            systemctl --user stop "$SYSTEMD_UNIT" >/dev/null 2>&1 || true
        fi
        stop_existing_pid
        echo "[install-unix] Stopped."
        ;;
    status)
        if [ -f "$PID_FILE" ]; then
            pid="$(tr -d '[:space:]' < "$PID_FILE" || true)"
            if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
                echo "[install-unix] Running (PID $pid)"
                exit 0
            fi
        fi
        echo "[install-unix] Not running."
        exit 1
        ;;
    install)
        NODE_BIN="$(find_node)"
        ensure_payload
        stop_existing_pid
        OS_NAME="$(uname -s)"
        case "$OS_NAME" in
            Darwin) install_macos "$NODE_BIN" ;;
            Linux)  install_linux "$NODE_BIN" ;;
            *)
                echo "[install-unix] Unsupported OS '$OS_NAME' for auto-start; running in background."
                nohup "$NODE_BIN" "$DAEMON_JS" >> "$LOG_FILE" 2>&1 &
                ;;
        esac
        ;;
    *)
        echo "Usage: $0 [install|--foreground|stop|status]" >&2
        exit 2
        ;;
esac
