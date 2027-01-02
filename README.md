# Little Queens

A cute, ad-free chess app for young beginners. Learn how each piece moves, solve easy puzzles, and play friendly games.

The ready-to-serve site is the files in this repository. GitHub Pages can host it with no build step.

## Play

Open the site, then choose:

- **Learn** — short lessons for the pawn, rook, bishop, knight, queen, king, check, and checkmate. Move the piece onto the stars.
- **Puzzles** — take a free piece, get out of check, or checkmate in one. Any move that meets the goal is accepted.
- **1v1 vs Beginner** — a full game from the starting position against Pip, a friendly beginner. The game continues until checkmate or a draw. An unfinished game can be resumed.
- **Play** — also includes clever and brave computer levels, plus two-player pass-and-play on one device.
- **Quests and badges** — kid-friendly goals with visible progress, and a badge collection that shows how to earn each badge.
- **World Flags** — quizzes, memory match, and trivia for flags of 195 countries, with Easy, Medium, Hard, and Queen levels, an optional answer timer, and a collection of flags learned.
- **Coach Mode and Strategy** — during games against the computer, the queen gives one short tip, opening stars, piece values, and a review of key moments. Strategy lessons practice protecting pieces, free pieces, forks, pins, skewers, and checkmate patterns. Coach Mode can be turned off.

Tap a piece to see its legal moves. **Hint** and **Undo** are on every board. Sound effects and background music can be turned on or off separately. Stars, quests, badges, and flag progress are saved only on the device.

## Put the site on GitHub Pages

These steps are for the repository owner. You do not need to install anything.

1. Open [https://github.com/johnvictoriano-lgtm/little-queens](https://github.com/johnvictoriano-lgtm/little-queens).
2. Click **Settings**.
3. In the left sidebar, click **Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Set **Branch** to **main** and the folder to **/ (root)**.
6. Click **Save**.
7. Wait a minute, then open [https://johnvictoriano-lgtm.github.io/little-queens/](https://johnvictoriano-lgtm.github.io/little-queens/).

The app uses relative links, so it works under that `/little-queens/` path. After the first visit, it can be installed and used offline.

If the Pages settings still show an old branch after a merge, keep **main** and **/(root)**.

## Check the chess rules

On a computer with Node.js:

```bash
npm test
```

The tests cover legal moves, castling, en passant, promotion, checkmate, and every puzzle solution.

To try the site locally:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Privacy

Little Queens has no ads, no accounts, no analytics, and no tracking. It does not collect personal data. Progress is stored only in the browser on that device.

## Licenses

- App code, chess rules engine, lessons, puzzles, piece drawings, and icons: original work for this project.
- Queen mascot illustrations, including cheering, thinking, and encouraging poses: supplied for this app, then background-removed, cropped, and compressed for local use.
- **Fredoka** font: SIL Open Font License 1.1. See `assets/fonts/OFL-Fredoka.txt`.
- **Nunito** font: SIL Open Font License 1.1. See `assets/fonts/OFL-Nunito.txt`.
- Flag images: [flag-icons](https://github.com/lipis/flag-icons) by Panayiotis Lipiridis, MIT License. See `assets/licenses/flag-icons-MIT.txt`. The set used here is the 193 United Nations member countries plus the Holy See and Palestine.
- Sound effects and background music: original tones made with the Web Audio API in this app. Menu music and game music are different loops.

No third-party chess library is used. All art, fonts, flags, and code are bundled in this repository. The app does not load files from a CDN.
