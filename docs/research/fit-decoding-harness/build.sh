#!/usr/bin/env bash
# Throwaway harness used for docs/research/fit-decoding.md. Not part of the app.
#
# Layout it expects (all outside the repo, nothing here is installed globally):
#   $WORK/node_modules/@garmin/fitsdk      <- `npm pack @garmin/fitsdk@21.223.0`, extracted
#   $WORK/node_modules/fit-file-parser     <- `npm pack fit-file-parser@7.2.0`, extracted
#   $WORK/node_modules/{buffer,base64-js,ieee754}  <- fit-file-parser's runtime dependency tree
#   $ESBUILD                               <- standalone esbuild binary (e.g. the @esbuild/<platform> package)
#
# Steps:
#   1. python genfit.py $WORK/web/data          # synthetic .fit files
#   2. copy your own sample .fit to $WORK/web/data/rockbros.fit (test.html expects that name)
#   3. cp lib-ffp.js lib-sdk.js worker-ffp.js $WORK ; bash build.sh   # bundles them into $WORK/web
#   4. cp test.html test2.html $WORK/web ; python serve.py $WORK/web
#   5. open http://127.0.0.1:8765/test.html in any Chromium; results are POSTed to $WORK/web/result.json
#
# The Garmin SDK is exercised for correctness only (its licence, clause 2f, forbids benchmarking it).
set -euo pipefail
WORK="${WORK:?set WORK to the directory holding node_modules and web/}"
ESBUILD="${ESBUILD:?set ESBUILD to the esbuild binary}"
cd "$WORK"
for e in lib-ffp lib-sdk worker-ffp; do
  "$ESBUILD" "$e.js" --bundle --minify --format=iife --platform=browser --outfile="web/$e.out.js" --log-level=warning
done
