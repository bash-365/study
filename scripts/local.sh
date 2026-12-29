#!/usr/bin/env bash
# Shows a course on this computer with containers. It needs Podman or Docker, Bash and Git, but no Node.
set -Eeuo pipefail

usage() {
  cat <<'HELP'
scripts/local.sh up <course> [--from <directory>] [--port <number>]
scripts/local.sh down <course>

up       builds study, gets the course, and shows it at http://127.0.0.1:4180/ to this computer only.
         Run it again after a change of study or of the course
down     stops it. Your progress is in your browser, and stays there

<course> is a name from courses/, such as lpic-1, or a course file, such as examples/tiny.json.
--from   a copy of the course's repository that you have, instead of a download
--port   another port. The browser keeps progress by address, so each port has its own
HELP
}
die() { printf 'local.sh: %s\n' "$*" >&2; exit 1; }
say() { printf '%s\n' "$*" >&2; }

command=${1:-} course=${2:-} from='' port=''
case $command in
  up | down) [[ $course && $course != -* ]] || { usage >&2; exit 2; } ;;
  -h | --help | help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac
shift 2
while (($#)); do
  case $1 in
    --from) from=${2:?--from needs a directory}; shift 2 ;;
    --port) port=${2:?--port needs a number}; shift 2 ;;
    *) usage >&2; exit 2 ;;
  esac
done

if [[ -n ${STUDY_ENGINE:-} ]]; then read -ra engine <<<"$STUDY_ENGINE"
elif command -v podman >/dev/null; then engine=(podman)
elif command -v docker >/dev/null; then engine=(docker)
# In the terminal of an editor that is a Flatpak, Podman is outside.
elif [[ -e /.flatpak-info ]] && flatpak-spawn --host podman --version >/dev/null 2>&1; then engine=(flatpak-spawn --host podman)
else die 'Podman or Docker is needed.'
fi

umask 022 # the program in the container is another user, and has to read the course
if [[ $course == *.json ]]; then
  [[ $command == down || -f $course ]] || die "there is no file $course"
  file=$(realpath -m "$course")
  id=$(basename "$file" .json)
fi
cd "$(dirname "$(readlink -f "$0")")/.."
if [[ $course != *.json ]]; then
  [[ $course =~ ^[a-z0-9-]+$ && -f courses/$course.env ]] || die "courses/ has no $course. It has: $(basename -s .env courses/*.env | xargs)"
  id=$course
  file=$PWD/dist-courses/$id/course.json
fi
name=study-${id//[^a-zA-Z0-9_.-]/-}

# Only ever removes a container that this script has made.
remove() {
  "${engine[@]}" container inspect "$name" >/dev/null 2>&1 || return 1
  [[ $("${engine[@]}" container inspect -f '{{index .Config.Labels "study.course"}}' "$name") == "$id" ]] ||
    die "the container $name was not made by this script"
  "${engine[@]}" rm -f "$name" >/dev/null
}

if [[ $command == down ]]; then
  if remove; then say "$name is stopped."; else say "$name was not running."; fi
  exit 0
fi

say 'Building study ...'
log=$("${engine[@]}" build -t localhost/study -f "$PWD/Containerfile" "$PWD" 2>&1) || { say "$log"; die 'study could not be built.'; }

HINT=
if [[ $course != *.json ]]; then
  # shellcheck source=courses/lpic-1.env
  source "courses/$course.env"
  copy=$PWD/dist-courses/$id/source
  mkdir -p "dist-courses/$id"
  if [[ $from ]]; then
    copy=$(realpath -e "$from")
  elif [[ ! -d $copy ]]; then
    say "Downloading $REPOSITORY ..."
    # Only the newest version, and only the directory of the course: the rest can be a hundred times as much.
    git clone --quiet --depth 1 --filter=blob:none --sparse "$REPOSITORY" "$copy"
    git -C "$copy" sparse-checkout set "$DIRECTORY"
  # Never over something that was changed there, and without the internet, what is there will do.
  elif ! { git -C "$copy" fetch --quiet --depth 1 origin HEAD && git -C "$copy" checkout --quiet --detach FETCH_HEAD; }; then
    say "$copy could not be updated, and is used as it is."
  fi
  say "Exporting $id from $copy ..."
  # The exporter is a program of another repository: it can read that, and nothing else.
  "${engine[@]}" run --rm --network none --read-only --tmpfs /tmp --cap-drop all --security-opt label=disable \
    -v "$copy:/source:ro" -w /source "$EXPORT_IMAGE" sh -c "$EXPORT" >"$file.new" ||
    die 'the course could not be exported. What was shown before is still there.'
  mv "$file.new" "$file"
  HINT=${HINT//@/$copy}
fi
port=${port:-${PORT:-4180}}

remove || true
# The whole directory, so that `study serve` also sees a file that an editor or this script has replaced.
"${engine[@]}" run -d --name "$name" --label "study.course=$id" --read-only --cap-drop all \
  --security-opt no-new-privileges --security-opt label=disable \
  -p "127.0.0.1:$port:4180" -v "$(dirname "$file"):/course:ro" \
  localhost/study serve "/course/$(basename "$file")" --host 0.0.0.0 >/dev/null || {
  remove || true
  die "it could not be started. If port $port is in use, choose another with --port."
}
for _ in {1..50}; do
  log=$("${engine[@]}" logs "$name" 2>&1)
  [[ $log != *http://* ]] || break
  [[ $("${engine[@]}" container inspect -f '{{.State.Running}}' "$name") == true ]] || { remove; say "$log"; die 'the course could not be shown.'; }
  sleep 0.2
done
[[ $log == *http://* ]] || { remove; say "$log"; die 'the course did not come up in 10 seconds.'; }
printf '%s\nhttp://127.0.0.1:%s/  (scripts/local.sh down %s stops it)\n' "${log%%$'\n'*}" "$port" "$course"
[[ -z $HINT ]] || printf '%s\n' "$HINT"
