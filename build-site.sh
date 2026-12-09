#!/usr/bin/env bash
#
# build-site.sh: makes the folder that goes online. GitHub runs it after every push to main
# (see .github/workflows/publish.yml). You never have to run it yourself, but you can, to test.
#
# What is in this repository: the folder site/, written by "naturebase harvest publish". Nothing
# in site/ is ever edited by hand. This script only arranges those files for the web.
#
# The problem: browsers keep copies of files for a while. The page is several files that belong
# together (the page, its scripts, its look, the saved answers), so after an update a visitor
# could get some old files and some new ones.
#
# The fix, the same as on opensourceoutside.org: every version gets its own folder, named after
# its commit:
#
#   _site/index.html              the page, pointing at the newest version's folder
#   _site/v/3589036abc/           that version's scripts, look, map libraries and answers
#   _site/tiles/                  the map tiles of every version that is still online
#   _site/downloads/              the newest downloads
#   _site/basemaps/               the newest street map descriptions
#
# A new version has new addresses, so the browser has no old copies of them. The last few
# versions stay online: a browser can hold an older index.html for some minutes, and the folder
# that page points at must still exist.
#
# Which files belong to the page is naturebase's business, not this script's: a new version of
# naturebase may add a file (0.14.0 added charts.js, and its page also needs themes.css,
# basemap.js and basemaps/). So a version folder gets everything in site/ except the large
# parts (tiles, downloads), and every style and script the page names is pointed at it. Nothing
# here has to change when naturebase adds a file.
#
# The map tiles are large, so they are not copied once per version. A tile file is named after
# its content (naturebase does that), so a dataset that did not change has the same file in
# every version, and it is stored here once.
#
# It uses committed files only. Changes you haven't committed are not in the result.

set -euo pipefail          # stop at the first error, so a broken site never goes online
cd "$(dirname "$0")"

KEEP=3                     # how many versions stay online; each holds its own answers (tables
                           # included since naturebase 0.14.0, tens of MB), so keep this small
LARGEST=950                # megabytes; GitHub Pages allows 1000
OUT=_site
# The parts of site/ that are not copied into each version: stored once, beside the versions.
# index.html is not copied either: it is written below, pointing at the newest version.
SHARED="tiles downloads index.html"

rm -rf "$OUT"
mkdir -p "$OUT/v" "$OUT/tiles" "$OUT/downloads"

for commit in $(git log --first-parent -n "$KEEP" --format=%H); do
  folder="$OUT/v/${commit:0:10}"
  # Everything this commit has directly in site/, except the shared parts.
  page=()
  while read -r name; do
    case " $SHARED " in *" $name "*) continue ;; esac
    page+=("site/$name")
  done < <(git ls-tree --name-only "$commit" site/ | sed 's|^site/||')
  # A commit without a published site (an older one, perhaps) is left out.
  [ "${#page[@]}" -gt 0 ] || continue
  git archive "$commit" "${page[@]}" > "$OUT/version.tar"
  mkdir "$OUT/unpacked"
  tar -xf "$OUT/version.tar" -C "$OUT/unpacked"
  mv "$OUT/unpacked/site" "$folder"
  rmdir "$OUT/unpacked"
  # The tile files this version uses, unless an earlier turn of this loop already put them there.
  git ls-tree -r --name-only "$commit" site/tiles | while read -r tile; do
    name=$(basename "$tile")
    test -f "$OUT/tiles/$name" || git show "$commit:$tile" > "$OUT/tiles/$name"
  done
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

# The street map descriptions: the page's script asks for them beside the page itself
# (basemaps/...), not in the version folder. There may be none.
if [ -d "$OUT/v/$newest/basemaps" ]; then
  cp -r "$OUT/v/$newest/basemaps" "$OUT/basemaps"
fi

# The page itself: every style and script it names by a plain file path (vendor/maplibre-gl.css,
# themes.css, viewer.js, ...) is pointed at the newest folder; the answers too; and the version
# is written in it. Addresses that start with http, //, / or data: are left alone.
git show HEAD:site/index.html | sed -E \
  -e "s#(href|src)=\"([A-Za-z0-9_][A-Za-z0-9_./-]*\.(css|js))\"#\1=\"v/$newest/\2\"#g" \
  -e "s#name=\"naturebase-answers\" content=\"answers/\"#name=\"naturebase-answers\" content=\"v/$newest/answers/\"#" \
  -e "s#name=\"site-version\" content=\"local\"#name=\"site-version\" content=\"$newest\"#" \
  > "$OUT/index.html"

# Did it work? Every style and script must now be in the version folder, and must exist there.
# If naturebase changes how its page names them, stop here.
left=$(grep -oE '(href|src)="[A-Za-z0-9_][A-Za-z0-9_./-]*\.(css|js)"' "$OUT/index.html" | grep -v "=\"v/$newest/" || true)
[ -z "$left" ] || { echo "index.html: not pointed at the version folder: $left" >&2; exit 1; }
for file in $(grep -oE "(href|src)=\"v/$newest/[^\"]+\"" "$OUT/index.html" | sed -E "s#^(href|src)=\"##; s#\"\$##"); do
  test -f "$OUT/$file" || { echo "index.html names $file, but that file is not in site/." >&2; exit 1; }
done
for wanted in "content=\"v/$newest/answers/\"" "name=\"site-version\" content=\"$newest\""; do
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
