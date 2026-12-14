#!/bin/sh
# The gate, kept under its usual name: `sh tools/gate.sh [unit...] [--fast]` == `./dev gate ...`.
exec sh "$(dirname "$0")/../dev" gate "$@"
