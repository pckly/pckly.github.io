# PCKLY live website

A static page with Match Finder, Live, Standings and Teams. It reads `data/live.json` every 15 seconds.
PcklyTour writes that file to GitHub every 30 seconds while the desk has internet, and GitHub Pages serves it.

## One-time setup

1. On GitHub, create a **public** repository, for example `pckly-live`.
2. Upload `index.html`, `site.css` and `site.js` from this folder to the repository's main branch.
3. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
   The site appears at `https://<owner>.github.io/<repository>/` after a minute or two.
4. Create a token at **GitHub → Settings → Developer settings → Fine-grained tokens**:
   - Repository access: only this repository.
   - Permissions: **Contents: Read and write**. Nothing else.
   - Set an expiry after the tournament.
5. In PcklyTour, open **Settings → Live website**, choose the tournament, enter the owner and repository,
   paste the token, press **Save token**, then turn on **Publish live**. **Publish now** sends straight away.

## Good to know

- Only the desk Mac or iPad needs internet. Umpire phones keep sending scores over the local Wi-Fi.
  A Mac can stay on a venue router for the umpires and use an iPhone over USB for internet.
- Each upload is a commit, and GitHub Pages takes about a minute to show it.
- Without internet, scores keep saving in PcklyTour and the site catches up when the connection is back.
- Player names are public on the site. Let players know.
- The token is kept in the Keychain. Remove it in Settings, or delete it on GitHub, after the event.
Live at https://pckly.github.io/
