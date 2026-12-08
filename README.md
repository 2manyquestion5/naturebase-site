# naturebase, online

This repository is the website at [naturebase.opensourceoutside.org](https://naturebase.opensourceoutside.org):
the naturebase data viewer with the public datasets of one collection.

## What is in here

| File or folder | What it is |
| --- | --- |
| `site/` | The website, written by naturebase. Never edited by hand. |
| `build-site.sh` | Arranges `site/` for the web: one folder per version, so browsers never mix old and new files. |
| `.github/workflows/publish.yml` | Runs `build-site.sh` after every push and puts the result online. |
| `CNAME` | A note of the website's address. The address itself is set on GitHub: Settings, Pages, Custom domain. |

## Where the website comes from

The screens and the data are made by the naturebase app, on the computer that holds the collection:

```
naturebase harvest publish ../naturebase-site/site
```

That command writes the viewer's own files and every public dataset into `site/`. Only datasets and
columns listed in the collection's `publish.toml` are written, and only when the dataset is marked
public in its catalogue. To change what is online, change that list and publish again. To change how
the page looks, change the viewer in the app and publish again.

## Putting a new version online

In this folder, after publishing:

```
git add -A
```

```
git commit -m "Publish"
```

```
git push
```

A few minutes later the website shows the new version. A page that is still open gets an
"Update available" button.

## The data

Each dataset's card on the website names its source and licence. The map libraries in
`site/vendor/` come with their own licences, in the same folder.
