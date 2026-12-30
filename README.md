# Starlit

A small installable to-do app for daily and weekly tasks, with a streak for each task, a night sky that gains stars and moons as things get done, and a history by week or month.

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

GitHub Pages picks it up in a minute or two. People see "A new version is ready" the next time they open the app online. Their to-dos are kept.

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

- Don't change the site's address (GitHub username, repository name or custom domain) once someone is using it. Changing the domain makes their to-dos appear lost, and any address change can break the installed app. If you must, have them save a backup first.
- Don't change the shape of the saved data without converting old data in `load()`. A copy that `readBackup()` rejects is set aside and the app starts empty.
- New files must be added to the list at the top of `sw.js`, or they won't work offline.
