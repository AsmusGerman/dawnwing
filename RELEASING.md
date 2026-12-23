# Releasing

There are two packages: `dawnwing`, and `create-dawnwing` in `create/`, which is what `npm create dawnwing`
runs. They always have the same version, because a new project gets the library of that version.

## Every release

1. In a pull request, change `version` in `package.json` and `create/package.json`, and add the changes to `CHANGELOG.md`.
2. Merge it, then tag that commit with the same version:

   ```bash
   git switch main && git pull
   git tag v0.1.0-alpha.2
   git push origin v0.1.0-alpha.2
   ```

The workflow `release.yml` tests everything again and publishes. A version with a dash, such as
`0.1.0-alpha.2`, is published as `alpha`; one without is `latest`.

A published version cannot be changed. If something is wrong, publish the next one.

## The first release

npm only lets a workflow publish a package that already exists, so the first version of both is
published by hand. You need an npm account with two-factor authentication.

1. Make the repository public. npm can then show from which commit a version was built.
2. Publish from an up-to-date `main`:

   ```bash
   bun install
   npm login
   npm publish --tag alpha
   (cd create && npm publish --tag alpha)
   ```

   This builds each package and tries it in an empty project first. The order matters: a new project
   needs the library to be there.
3. On npmjs.com, open the settings of each package and add a **trusted publisher**: GitHub Actions,
   user `AsmusGerman`, repository `dawnwing`, workflow `release.yml`. Do this shortly before the
   second release: npm removes the setting if nothing is published with it within two days.
4. In the same settings, disallow tokens. From then on, only the workflow can publish.

## The site

Every release also puts the site on GitHub Pages, so it always shows the published version. To do it by hand,
start the workflow **Site** in the Actions tab. It needs one setting, once: **Settings → Pages → Source →
GitHub Actions**.
