# Starlit

A small installable to-do app for daily and weekly tasks, with a streak for each task, a night sky that gains stars and moons as things get done, and a history by week or month.

Live at https://starlit.astrocmh.workers.dev

There is no server, account or tracking. Each person's to-dos live only in their own browser or installed app.

## Preview on this computer

    python -m http.server 8000

Then open http://localhost:8000. Your browser keeps an offline copy, so after an edit, reload and press Refresh when the app offers the new version.

## See how it looks over time

Add `?dev` to the address, for example http://localhost:8000/?dev. A bar at the top moves the date forward and checks things off for you. Test mode keeps its own pretend to-dos, so it never touches real ones.

## Publish a change

    git add .
    git commit -m "Describe the change"
    git push

Cloudflare is connected to the GitHub repository and publishes each push to `main` in a minute or two. The Cloudflare dashboard (Workers & Pages > starlit) lists every deployment and can roll back to an earlier one. People see "A new version is ready" the next time they open the app online. Their to-dos are kept.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page shell and the add/edit form |
| `styles.css` | Colors and layout (colors are at the top) |
| `app.js` | The screens, saving, backup and restore |
| `logic.js` | Rules for what is due, what is done, and streaks |
| `constellations.js` | Star positions and lines for each constellation |
| `dev.js` | Test mode |
| `sw.js` | Offline copy and updates |
| `manifest.webmanifest`, `icons/` | Name and icon on the home screen |

## Things to be careful with

- Don't change the site's address (the Cloudflare project name, the `astrocmh` account subdomain, or a move to another host) once someone is using it. To-dos belong to the address, so they would appear lost. If you must change it, have them save a backup first and restore it at the new address.
- Don't change the shape of the saved data without converting old data in `load()`. A copy that `readBackup()` rejects is set aside and the app starts empty.
- New files must be added to the list at the top of `sw.js`, or they won't work offline.
