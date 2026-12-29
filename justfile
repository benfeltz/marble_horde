# Everything you'd want to run here. `just` alone lists it.
export PATH := justfile_directory() / ".venv/bin:" + env("PATH")

default:
    @just --list

# Install what the linters and tests need (once per checkout; the tests drive your own Chrome)
setup:
    npm install
    python3 -m venv .venv
    .venv/bin/pip install -q -r requirements-dev.txt

# Find mistakes without running the game (seconds)
lint:
    npm run lint

# The fast tests, without a browser. Part of lint
unit:
    npm run unit

# Fix what the linters can fix by themselves
fix:
    npx eslint . --fix
    npm run tidy -- --write
    ruff check . --fix

# Check types in src/, building nothing. Part of lint
types *args:
    npm run types -- {{args}}

# Play-test: all suites, or only the ones you name (just test boss arena)
test *suites:
    scripts/test.sh {{suites}}

# Record the runs in test/replay.py again, after changing the game on purpose
record *runs:
    python3 test/replay.py --record {{runs}}

# What a pull request must pass
check: lint build test

# Collect the app's files into www/, checking the cosmetic packs
build:
    npm run build

# Build the website and look at it. BLOG_DIR=/path/to/drafts shows posts kept outside the repo
site:
    node scripts/web.mjs
    @echo "http://localhost:8090/blog/ (Ctrl+C stops it)"
    python3 -m http.server 8090 -b 127.0.0.1 -d _site

# Put a version of the game at marblehorde.app/play: the newest main, or the one you name (just release-web web-3 goes back)
release-web *version:
    scripts/release-web.sh {{version}}

# Try the working copy on a phone, over https so tilt works
phone:
    npm run phone
