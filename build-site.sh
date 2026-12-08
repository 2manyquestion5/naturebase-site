#!/usr/bin/env bash
#
# build-site.sh: makes the folder that goes online. GitHub runs it after every push to main
# (see .github/workflows/publish.yml). You never have to run it yourself, but you can, to test.
#
# What is in this repository: the folder site/, written by "naturebase harvest publish". Nothing
# in site/ is ever edited by hand. This script only arranges those files for the web.
#
# The problem: browsers keep copies of files for a while. The page is several files that belong
# together (the page, its script, its look, the saved answers), so after an update a visitor
# could get some old files and some new ones.
#
# The fix, the same as on opensourceoutside.org: every version gets its own folder, named after
# its commit:
#
#   _site/index.html              the page, pointing at the newest version's folder
#   _site/v/3589036abc/           that version's script, look, map libraries and answers
#   _site/tiles/                  the map tiles of every version that is still online
#   _site/downloads/              the newest downloads
#
# A new version has new addresses, so the browser has no old copies of them. The last few
# versions stay online: a browser can hold an older index.html for some minutes, and the folder
# that page points at must still exist.
#
# The map tiles are large, so they are not copied once per version. A tile file is named after
# its content (naturebase does that), so a dataset that did not change has the same file in
# every version, and it is stored here once.
#
# It uses committed files only. Changes you haven't committed are not in the result.

set -euo pipefail          # stop at the first error, so a broken site never goes online
cd "$(dirname "$0")"

KEEP=10                    # how many versions stay online
LARGEST=950                # megabytes; GitHub Pages allows 1000
OUT=_site
# What each version gets a copy of. Small files only.
PAGE=(site/viewer.css site/viewer.js site/update.js site/vendor site/answers)

rm -rf "$OUT"
mkdir -p "$OUT/v" "$OUT/tiles" "$OUT/downloads"

for commit in $(git log --first-parent -n "$KEEP" --format=%H); do
  folder="$OUT/v/${commit:0:10}"
  # An older commit may not have all these files. Such a version is left out.
  if git archive "$commit" "${PAGE[@]}" > "$OUT/version.tar" 2>/dev/null; then
    mkdir "$OUT/unpacked"
    tar -xf "$OUT/version.tar" -C "$OUT/unpacked"
    mv "$OUT/unpacked/site" "$folder"
    rmdir "$OUT/unpacked"
    # The tile files this version uses, unless an earlier turn of this loop already put them there.
    git ls-tree -r --name-only "$commit" site/tiles | while read -r tile; do
      name=$(basename "$tile")
      test -f "$OUT/tiles/$name" || git show "$commit:$tile" > "$OUT/tiles/$name"
    done
  fi
done
rm -f "$OUT/version.tar"

newest=$(git rev-parse HEAD)
newest=${newest:0:10}
test -f "$OUT/v/$newest/viewer.js" || { echo "The newest version is missing files. Was site/ committed?" >&2; exit 1; }

# The downloads of the newest version. There may be none.
if git archive HEAD site/downloads > "$OUT/downloads.tar" 2>/dev/null; then
  tar -xf "$OUT/downloads.tar" -C "$OUT" --strip-components=1
fi
rm -f "$OUT/downloads.tar"

# The page itself: point its files at the newest folder, and write the version in it.
git show HEAD:site/index.html | sed \
  -e "s|href=\"vendor/maplibre-gl.css\"|href=\"v/$newest/vendor/maplibre-gl.css\"|" \
  -e "s|href=\"viewer.css\"|href=\"v/$newest/viewer.css\"|" \
  -e "s|src=\"vendor/maplibre-gl.js\"|src=\"v/$newest/vendor/maplibre-gl.js\"|" \
  -e "s|src=\"vendor/pmtiles.js\"|src=\"v/$newest/vendor/pmtiles.js\"|" \
  -e "s|src=\"viewer.js\"|src=\"v/$newest/viewer.js\"|" \
  -e "s|src=\"update.js\"|src=\"v/$newest/update.js\"|" \
  -e "s|name=\"naturebase-answers\" content=\"answers/\"|name=\"naturebase-answers\" content=\"v/$newest/answers/\"|" \
  -e "s|name=\"site-version\" content=\"local\"|name=\"site-version\" content=\"$newest\"|" \
  > "$OUT/index.html"

# Did every replacement happen? If naturebase changes those lines of its page, stop here.
for wanted in "v/$newest/vendor/maplibre-gl.css" "v/$newest/viewer.css" "v/$newest/vendor/maplibre-gl.js" \
              "v/$newest/vendor/pmtiles.js" "v/$newest/viewer.js" "v/$newest/update.js" \
              "content=\"v/$newest/answers/\"" "name=\"site-version\" content=\"$newest\""; do
  grep -qF "$wanted" "$OUT/index.html" || { echo "index.html: could not set $wanted" >&2; exit 1; }
done
grep -qF 'name="naturebase-source" content="files"' "$OUT/index.html" \
  || { echo "site/index.html was not written by \"naturebase harvest publish\"." >&2; exit 1; }

git show HEAD:CNAME > "$OUT/CNAME"

size=$(du -sm "$OUT" | cut -f1)
if [ "$size" -gt "$LARGEST" ]; then
  echo "The site is $size MB. GitHub Pages allows 1000 MB. Publish fewer datasets, or lower KEEP." >&2
  exit 1
fi
echo "Built version $newest: $(ls "$OUT/v" | wc -l) versions online, $(ls "$OUT/tiles" | wc -l) tile files, $size MB."
