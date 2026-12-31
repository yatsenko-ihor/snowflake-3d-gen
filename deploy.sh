#!/usr/bin/env bash
# Build the app and publish it to a subfolder of the GitHub Pages site.
#   ./deploy.sh             test, build, commit and push to the site
#   ./deploy.sh --dry-run   the same without the commit and the push
# Only PAGES_DIR is replaced; the rest of the site is left alone.
set -eo pipefail

# git must not open a pager (less) and wait for a key in a terminal
export GIT_PAGER=cat

PAGES_REPO="${PAGES_REPO:-git@github.com:yatsenko-ihor/yatsenko-ihor.github.io.git}"
PAGES_DIR="${PAGES_DIR:-snowflake-3d-gen}"
PAGES_URL="https://yatsenko-ihor.github.io/$PAGES_DIR/"

DRY_RUN=0
case "${1:-}" in
    '') ;;
    --dry-run) DRY_RUN=1 ;;
    *) echo "Usage: $0 [--dry-run]" >&2; exit 2 ;;
esac

# an empty name or a path would delete more than the app's own folder
if [[ ! "$PAGES_DIR" =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]]; then
    echo "PAGES_DIR must be a plain folder name, got '$PAGES_DIR'" >&2
    exit 2
fi

cd "$(dirname "$0")"

# Vite needs Node 20.19+ or 22.12+; fall back to nvm and .nvmrc
node_ok() {
    command -v node >/dev/null && node -e '
        const [a, b] = process.versions.node.split(".").map(Number)
        process.exit((a === 20 && b >= 19) || (a === 22 && b >= 12) || a > 22 ? 0 : 1)'
}
if ! node_ok; then
    NVM_SH="${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    [[ -s "$NVM_SH" ]] && source "$NVM_SH" --no-use && nvm use >/dev/null
    node_ok || { echo 'Node 20.19+ or 22.12+ is required' >&2; exit 1; }
fi

[[ -d node_modules ]] || npm ci
npm test
# relative asset paths work in any subfolder
npm run build -- --base=./ --sourcemap=false

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git clone --quiet --depth 1 "$PAGES_REPO" "$work"

rm -rf "${work:?}/$PAGES_DIR"
cp -R dist "$work/$PAGES_DIR"
git -C "$work" add --all -- "$PAGES_DIR"

if git -C "$work" diff --cached --quiet; then
    echo "Nothing changed: $PAGES_URL"
    exit 0
fi

git -C "$work" diff --cached --stat
if ((DRY_RUN)); then
    echo 'Dry run: nothing was pushed.'
    exit 0
fi

source_commit="$(git rev-parse --short HEAD)"
git -C "$work" commit --quiet -m "deploy $PAGES_DIR from $source_commit"
git -C "$work" push --quiet
echo "Deployed. In a minute or two: $PAGES_URL"
