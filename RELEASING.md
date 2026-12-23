# Releasing

## Every release

1. In a pull request, change `version` in `package.json` and add the changes to `CHANGELOG.md`.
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

npm only lets a workflow publish a package that already exists, so the first version is published
by hand. You need an npm account with two-factor authentication.

1. Rename the repository to `dawnwing`. npm compares its address with the one in `package.json`.
2. Publish from an up-to-date `main`:

   ```bash
   bun install
   npm login
   npm publish --tag alpha
   ```

   This builds the package and tries it in an empty project first.
3. On npmjs.com, open the settings of the package and add a **trusted publisher**: GitHub Actions,
   user `AsmusGerman`, repository `dawnwing`, workflow `release.yml`. Do this shortly before the
   second release: npm removes the setting if nothing is published with it within two days.
4. In the same settings, disallow tokens. From then on, only the workflow can publish.

While the repository is private, npm cannot show where a version was built. That starts by itself
once it is public.
