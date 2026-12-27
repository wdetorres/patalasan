# patalasan

A trivia night app for a group of friends who take turns hosting. The host writes the questions and runs the game. Teammates share a live whiteboard, even when they use different phones.

## Play online

Choose **Host a game** or enter the six-digit room code. Send players the invite link, including anyone joining from another country. For a one-off, host controls are tied to the browser that created the room. Keep that browser’s site data and the next host link safe.

The Vercel deployment uses a Node function and a private Vercel Blob store. Connect a private store to the project so Vercel provides `BLOB_READ_WRITE_TOKEN`. Keep the framework set to Other and use the included `vercel.json`. Production and previews use separate storage prefixes. Only trusted project members should have access to the storage credential.

Room changes use conditional writes and retry on conflicts. Open screens stream updates from the server. Each active room also checks for updates from other instances, so teammates can see a short delay. The last answer the server saves before **Boards up** counts. Keep an eye on storage operations on the Hobby plan, especially during long games.

## Friend groups

Choose **My groups** and sign in with Google. Create a group, then use **Invite friends** to share a private membership link. The owner can replace this link. Replacing it retires both short links and older long links. Existing members keep their access. Use the six-digit room code for guests who only need to play.

Tap the member count below the group name to see who joined, who owns the group and which account is yours. The list refreshes when you open it. Joining a game with a room code does not add someone to the group.

New invites use a 22-character code after the #. Link previews show the same patalasan artwork for every group. The public page contains no member names, group pictures or invite codes. To rebuild the artwork with Playwright, run `node design/share-card.cjs`.

The group owner can choose **Edit cover** or tap the avatar to pick a mascot or a photo. Drag to position a photo, adjust the zoom and save. Only the cropped image is uploaded. Group pictures are shared with signed-in members and stay separate from game photos. Choose **Use original cover** or a mascot and save to replace an uploaded picture.

An invite lets a friend enter a nickname and choose **Join as guest**. The guest appears in Members and can return to open games through **My groups** in that browser. Guest access uses a separate HTTP-only cookie that lasts up to 180 days. Clearing cookies or changing browsers loses that access. To keep scores across devices, sign in from the guest group page and choose **Link my account**. Private history, group pictures and hosting require full membership.

Choose **Join game** on the group page to enter with your saved name. Direct room links prefill a signed-in player's name and allow edits. Each member and invited guest has a unique ID. The leaderboard uses the group profile name, and each scorecard shows the nickname used that night. Unlinked room guests and manually added players still share a guest record when they use the same nickname.

A room code lets anyone play without signing in. After a group game, a player can sign in and ask to join from final scores. The owner can approve or decline requests on the group page or under **Members**. Approval adds the member and links the game they just played. Under **Players**, members can claim a past guest result one game at a time. The owner reviews claims and can confirm their own directly.

Signed-in members can host from the group page. The original host can resume an open group game on another device by signing in. Saving the final scores adds the result to **Past games**.

After hosting a one-off, choose **Save to a group** to add just that result. All groups have free access to hosting, history and customization. There is no billing or game limit in the app. The server still counts the first three distinct finished games for each group. Drafts and repeated saves do not count. This counter and the complimentary flag are internal and have no effect on access.

### Configure Google sign-in

1. Create a Web application client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Add each site origin under Authorized JavaScript origins, including the protocol and port where needed. Use `http://localhost:4173` for local development.
2. Set `GOOGLE_CLIENT_ID` on the server and restart or redeploy. The browser uses the Google Identity Services popup. No client secret or redirect endpoint is needed. Leave this unset to run guest games only.
3. Optionally set `COMPLIMENTARY_OWNER_EMAIL` in the production environment before the owner's first sign-in. The first group created by that verified account is complimentary, including when someone else hosts. Joining another person's group does not use this benefit.

The server checks the Google token, intended audience, verified email and a single-use challenge. Account records use a digest of the Google account identifier, a display name and group memberships. Google credentials are never saved. The account session uses an HTTP-only cookie for up to 30 days. Sign out to revoke it. Use HTTPS in production. Keep personal settings out of the repository.

## Run on this computer

Use Node.js 22.13 or newer with the built-in SQLite module. Run `npm ci` first to install the QR encoder and Google sign-in dependencies. Guest games and QR rendering work offline after installation.

```sh
npm start
```

Open [patalasan](http://127.0.0.1:4173/) and choose **Host a game**. Save a question, then invite players. The room can stay open while you write the rest of the game. Returning to the same host URL in the same browser restores the session.

## Play on the same Wi-Fi

Stop the local server first and run the following command on the host computer.

```sh
npm run lan
```

Open the printed Wi-Fi address on the host, phones and TV. Use the same address throughout the game. For example, a host tab opened at 127.0.0.1 generates links that only work on that computer. Keep the server running and the computer awake.

LAN mode listens on all IPv4 interfaces over plain HTTP. Use a trusted private network. For remote players, use the hosted app. Local games stay on the computer and cannot be resumed online.

## Run a night

1. Choose **Host a game**. Name your group and game. The host sits out of the draw.
2. Open **Questions**. Set the round label, prompt, answer and points. Add a photo, choose a background, or enter up to four choices. Save each slide. Use **+** to write the next one.
3. Open **TV view** to show the join QR and live roster until the team draw. Click the host’s room code to show the same QR or copy the link. Scanning opens the join page with the room code filled in. Players can also type the six digits on the home page. Anyone with the code can watch the game. The QR only joins the game. It does not add anyone to a friend group.
4. Each player uses a unique name. To share one device, add the other teammates under **Edit players**. At least one player per team needs a connected device. Use the same names each night for consistent records. The host can release a name with **Reconnect** if someone changes phones.
5. Draw 2 to 4 teams for 2 to 12 players. Bunutan picks the lineup once and plays the same reveal on all screens. Players can change their own avatar, then customize their team by tapping its name. Review the teams, swap players or reopen the lobby before starting.
6. Teammates can both edit the answer and send private suggestions. The last edit received by the server before **Boards up** counts. The timer is a cue. Only the host freezes the boards. **Show boards** reveals the entries. **Reveal answer** lets the host award points. Use the settings icon on the leaderboard for corrections.
7. To break a tie, add a question at the end or run a tiebreaker in the room. Select the winning team in **Final scores** if the leaders still have equal points. **Save to history** closes the game.
8. For a one-off, copy **Next host** to pass the group on privately. Creating a new room consumes that link. The next host gets the group history, previous teams and a blank question list. Starting a new group with the same display name creates a separate history.

**Avoid repeat teammates** splits every pair from the most recent saved game. When the team count is too low, the lobby explains how to change it. **Keep last teams** preserves returning lineups and designs and fills the smallest teams with new players. Lineup records follow the people even if they rename their team. Each win counts once for each teammate. Hosts sit out of player statistics.

## Data

SQLite lives in `data/trivia.sqlite` by default. Set `DATA_DIR` to choose another directory and `PORT` to change the port. Use one server per data directory. Stop the server before copying the data directory for a backup. Keep the database and all private host links out of Git.

A room stores the current game, including photos, answers and suggestions, until the game is saved. Saving keeps rosters, avatars, team designs, results and the host. It clears the question deck, images and board contents from the active game. Abandoned games remain in storage. The hosted app uses unguessable links to serve photos. Keep room codes and photo links within the group. Anyone with a room code can watch or join while registration is open. Browsers store device tokens in local storage. One-off games identify returning friends by nickname. Use this with people you trust.

## Development

```sh
npm test
npm ci
npx playwright install chromium
npm run test:ui
```

The first command checks the rules, role-specific responses, host rotation, SQLite recovery and concurrent hosted updates using a test store. The browser suite uses separate sessions for a host, TV and players and writes screenshots under `test-results/`. Browser tests use an in-memory game server and decode QR screenshots to check the actual join link. Vercel runs `npm run build` to serve the QR encoder from the app’s own domain. The account browser test replaces the Google script and token verification with test doubles exclusively inside that test. Check live sign-in separately on an authorized origin.

The original clickable design studies are in `design/`. The app serves `public/`. DM Sans and Fraunces include their licenses under `public/fonts/`.
