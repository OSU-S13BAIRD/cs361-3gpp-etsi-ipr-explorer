#!/usr/bin/env bash
set -Eeuo pipefail

# Start the Main Program and all four microservices as independent processes.
# Compatible with the older Bash version included with macOS.

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT_DIR/.run"
LOG_DIR="$RUN_DIR/logs"
PID_FILE="$RUN_DIR/processes.tsv"
DETACH=0
NO_BROWSER=0
STARTUP_TIMEOUT="${STARTUP_TIMEOUT:-25}"

mkdir -p "$LOG_DIR"

usage() {
  cat <<EOF
Usage:
  bash run_integrated_project.sh start [--detach] [--no-browser]
  bash run_integrated_project.sh status
  bash run_integrated_project.sh logs
  bash run_integrated_project.sh follow
  bash run_integrated_project.sh test
  bash run_integrated_project.sh stop
EOF
}

is_running() {
  kill -0 "$1" 2>/dev/null
}

start_one() {
  role="$1"
  name="$2"
  command="$3"
  endpoint="$4"
  log="$LOG_DIR/${role}.log"

  : >"$log"
  # Launch one shell process that immediately execs the requested Python program.
  # The recorded PID therefore becomes the service process PID rather than a
  # wrapper/subshell PID, which makes process separation easy to demonstrate.
  quoted_root=$(printf %q "$ROOT_DIR")
  if [ "$DETACH" -eq 1 ]; then
    nohup bash -lc "cd $quoted_root && exec $command" >>"$log" 2>&1 </dev/null &
  else
    bash -lc "cd $quoted_root && exec $command" >>"$log" 2>&1 &
  fi
  pid=$!
  printf '%s\t%s\t%s\t%s\t%s\n' "$role" "$name" "$pid" "$endpoint" "$log" >>"$PID_FILE"
  echo "Started $role — $name (PID $pid)"
}

wait_for_endpoint() {
  role="$1"
  name="$2"
  pid="$3"
  endpoint="$4"
  log="$5"
  attempts=0
  maximum=$((STARTUP_TIMEOUT * 2))

  while [ "$attempts" -lt "$maximum" ]; do
    if ! is_running "$pid"; then
      echo "$role exited during startup: $name" >&2
      tail -n 80 "$log" >&2 || true
      return 1
    fi
    response=$(curl --silent --show-error --fail \
      --connect-timeout 1 --max-time 2 "$endpoint" 2>/dev/null || true)
    if [ -n "$response" ] && \
      printf '%s' "$response" | grep -Eq '"pid"[[:space:]]*:[[:space:]]*'"$pid"'([,}[:space:]]|$)'; then
      echo "Ready: $role at $endpoint (verified PID $pid)"
      return 0
    fi
    sleep 0.5
    attempts=$((attempts + 1))
  done

  echo "Timed out waiting for $role at $endpoint" >&2
  tail -n 80 "$log" >&2 || true
  return 1
}

status() {
  if [ ! -s "$PID_FILE" ]; then
    echo "No recorded integrated-project processes are running."
    return 1
  fi

  printf '\n%-14s %-34s %-8s %-9s %s\n' "ROLE" "PROGRAM" "PID" "STATE" "ENDPOINT"
  printf '%-14s %-34s %-8s %-9s %s\n' "--------------" "----------------------------------" "--------" "---------" "-------------------------------"

  while IFS="$(printf '\t')" read -r role name pid endpoint log; do
    if is_running "$pid"; then
      state="RUNNING"
    else
      state="STOPPED"
    fi
    printf '%-14s %-34.34s %-8s %-9s %s\n' "$role" "$name" "$pid" "$state" "$endpoint"
  done <"$PID_FILE"

  echo
  echo "Operating-system process evidence:"
  pids="$(cut -f3 "$PID_FILE" | paste -sd, -)"
  if [ -n "$pids" ]; then
    ps -p "$pids" -o pid=,ppid=,stat=,etime=,command= 2>/dev/null || true
  fi
}

stop_all() {
  if [ ! -s "$PID_FILE" ]; then
    rm -f "$PID_FILE"
    echo "No recorded processes to stop."
    return 0
  fi

  echo "Stopping the Main Program and four microservices..."
  while IFS="$(printf '\t')" read -r role name pid endpoint log; do
    if is_running "$pid"; then
      kill "$pid" 2>/dev/null || true
    fi
  done <"$PID_FILE"

  sleep 0.8

  while IFS="$(printf '\t')" read -r role name pid endpoint log; do
    if is_running "$pid"; then
      kill -9 "$pid" 2>/dev/null || true
    fi
  done <"$PID_FILE"

  rm -f "$PID_FILE"
  echo "All recorded processes stopped."
}

start_all() {
  if [ -s "$PID_FILE" ]; then
    echo "Stopping any previously recorded processes first."
    stop_all
  fi
  : >"$PID_FILE"

  start_one "SMALL_POOL" "ETSI Source Catalog" \
    "python3 services/source_catalog_service.py --port 8101" \
    "http://127.0.0.1:8101/health"
  start_one "BIG_POOL_1" "Dataset Validator & Summary" \
    "python3 services/dataset_validator_service.py --port 8102" \
    "http://127.0.0.1:8102/health"
  start_one "BIG_POOL_2" "Field Help & Source Warnings" \
    "python3 services/field_help_service.py --port 8103" \
    "http://127.0.0.1:8103/health"
  start_one "BIG_POOL_3" "CSV Export" \
    "python3 services/csv_export_service.py --port 8104" \
    "http://127.0.0.1:8104/health"
  start_one "MAIN_PROGRAM" "3GPP ETSI IPR Submission Explorer" \
    "python3 app.py --no-browser --no-services --port 8000" \
    "http://127.0.0.1:8000/health"

  trap 'stop_all' INT TERM
  if [ "$DETACH" -eq 0 ]; then
    trap 'stop_all' EXIT
  fi

  while IFS="$(printf '\t')" read -r role name pid endpoint log; do
    wait_for_endpoint "$role" "$name" "$pid" "$endpoint" "$log"
  done <"$PID_FILE"

  status

  if [ "$NO_BROWSER" -eq 0 ] && command -v open >/dev/null 2>&1; then
    open "http://127.0.0.1:8000/" >/dev/null 2>&1 || true
  fi

  echo
  echo "The integrated project is ready at http://127.0.0.1:8000/"
  echo "Show the PID table above during the process-separation portion of the video."
  echo "Logs are in: $LOG_DIR"

  if [ "$DETACH" -eq 1 ]; then
    trap - EXIT INT TERM
    echo "The programs are running in the background."
    echo "Stop them later with: bash run_integrated_project.sh stop"
    return 0
  fi

  echo "Press Ctrl+C to stop all five processes."
  while :; do
    sleep 1
    while IFS="$(printf '\t')" read -r role name pid endpoint log; do
      if ! is_running "$pid"; then
        echo "$role exited unexpectedly: $name" >&2
        tail -n 80 "$log" >&2 || true
        return 1
      fi
    done <"$PID_FILE"
  done
}

show_logs() {
  found=0
  for log in "$LOG_DIR"/*.log; do
    if [ -f "$log" ]; then
      found=1
      echo
      echo "===== $log ====="
      tail -n 100 "$log"
    fi
  done
  if [ "$found" -eq 0 ]; then
    echo "No logs found."
  fi
}

follow_logs() {
  set -- "$LOG_DIR"/*.log
  if [ ! -f "$1" ]; then
    echo "No logs found."
    exit 1
  fi
  tail -f "$@"
}

action="${1:-start}"
shift || true

while [ "$#" -gt 0 ]; do
  case "$1" in
    --detach) DETACH=1 ;;
    --no-browser) NO_BROWSER=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $1" >&2; usage; exit 2 ;;
  esac
  shift
done

case "$action" in
  start) start_all ;;
  status) status ;;
  logs) show_logs ;;
  follow) follow_logs ;;
  test) cd "$ROOT_DIR"; python3 -m unittest discover -s tests -v ;;
  stop) stop_all ;;
  help|-h|--help) usage ;;
  *) echo "Unknown action: $action" >&2; usage; exit 2 ;;
esac
