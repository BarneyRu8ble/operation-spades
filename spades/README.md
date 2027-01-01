# Operation Spades

Online four-player spades with 12 lobbies named after military units.

## Play with friends
Everyone opens the same address, picks the same lobby and takes a seat. Any seats left can be filled with computer players. Anyone who has the address can sit down, so share it only with people you want at the table.

### From anywhere (free web address, about 10 minutes to set up once)
1. Make a free account at https://github.com, choose **New repository**, name it `operation-spades` and create it.
2. Press **uploading an existing file**, drag in everything inside this folder (not the folder itself), then press **Commit changes**.
3. Make a free account at https://render.com by signing in with GitHub.
4. Choose **New > Blueprint**, pick `operation-spades` and confirm.
5. After a few minutes Render shows an address ending in `.onrender.com`. Send it to your friends.

A free Render site sleeps after 15 minutes with nobody on it, and the first visit after that takes about a minute. Ranks, units and friends come back because each browser keeps a sealed copy and hands it back; a unit's roster fills in again as its members return. A game in progress does not survive a restart. Keep `SAVE_KEY` (in Render's Environment page) unchanged, or the copies stop opening.

### Same Wi-Fi (no accounts)
1. Install Node.js from https://nodejs.org.
2. Double-click **Start Game Windows.bat** or **Start Game Mac.command**. If Windows asks about the firewall, allow access. If a Mac blocks the file, allow it under System Settings > Privacy & Security.
3. The window shows the address your friends type in. Leave it open while you play.

Text chat works here, but voice chat needs the web address above (or this computer itself). Stats, units and friends are saved in this folder.

### Other hosts
Any host that runs a Node.js web service works. Start command: `npm start`; it reads the `PORT` setting. Run exactly one copy, because games are held in memory, and use HTTPS. No packages are needed.

## Playing
Pick an avatar and a call sign, then take a seat. On a phone, tap a card once to raise it and again to play it.

## Looking around

Move the mouse and your head follows, no clicking needed; resting it on your cards faces the table again. On a touch screen, swipe the room. The arrow keys work too. The padlock, in the small button bar in the top corner of the table, holds your eyes on the table instead; each player sets it for themselves and the game remembers it. In online games the other players' avatars turn their heads to match where each person is looking. Computer players look around on their own.

## Ranks

Players hold a US Army rank, from Private to General, shown before their call sign and on unit rosters. Points: 2.5 per hand, 25 per win, 5 per nil made (totals round down). The ladder and point levels are `RANKS` in `server.js`. It runs straight from enlisted into officer ranks, which the real Army does not.

## Table chat
Chat shows on the game screen. New messages appear along the top of the table and fade after ten seconds; press Chat (or Enter) to read back and type, and Esc to close.

## How the players move
The others at the table breathe, shift their weight, sort their cards, blink and look about. Their eyes turn first and the head follows, with the shoulders coming a little way round, and they keep their heads level as they lean. To lay a card they lean in, bend the arm at the shoulder and elbow, and draw their other hand and the fan in out of the way (public/idle.js and public/world.js).

Your own cards are a fan held in both hands alike, turning about a point midway between your thumbs. Your hands wear your avatar's skin and uniform: thumbs across the front, first fingers behind, the rest curled in a loose fist, a nail on every fingertip, your cuffs at your wrists and your sleeves running off the bottom of the view. The last card goes to your right hand (public/holding.js). The table view is never taller than your window, and the page scrolls to it when the cards are dealt.

The jacks, queens, kings and aces are a military set, one portrait to a card, with a branch to each suit: spades Army, hearts Marines, diamonds Air Force and clubs Navy. Jacks are enlisted troops with a guidon (chevrons under the corner), queens field officers with a laurel (oak leaf), kings generals and an admiral with a sabre (star). Each ace is one of the branch's legends in front of a great suit mark: a Special Forces soldier, a drill instructor, a fighter pilot and a Navy chief. The art is drawn in public/art.js and uses no service's official emblem.

## Briefing rooms
Each lobby has its own room and table, themed on the unit it is named after: wall material, floor, felt, banner and motto, a window, things on the wall and things on the table (public/rooms.js). The look of a lobby is one line in the list at the top of that file. The side walls, furniture and floor kit are set per lobby in LAYOUTS and KIT in the same file: each room has lamp light, shade in the corners and under furniture, a door and a window looking outside, posts and rafters. Scenes, maps and signs are original art painted in the browser. What you see through the doors and windows is rendered in the browser too (public/scenery.js): a sky with lit clouds, ground with height, sunlight and shadow, haze with distance, water that mirrors what is over it, and leaves, brick, stone and roofs with their own texture. Each unit has its own place, from Currahee behind the Toccoa fields to icebergs under the northern lights. The views are still pictures; nothing moves in them. Each table has a moulded wooden rail in eight mitred boards with brass and light stringing and an inlaid suit on each, a panelled skirt, a turned pedestal and woven felt; WOODS in the same file picks walnut, mahogany, cherry, oak, pine, teak, koa or ebony for each lobby. The four chairs at the table are armchairs with turned legs, brass fittings, a buttoned seat and back in the unit's colour and a brass plate on top, made of the same timber as that room's table.

## Sound
Cards, bids, tricks, your turn, broken spades and the end of each hand all have sounds, heard from the side of the table they happen on. Their volume is in Settings. They play quieter while your microphone is open. The sounds are generated in the browser (public/sound.js), so there are no audio files.

## Settings
The **Settings** button on the menu, the gear in the table's button bar, or Esc at the table opens them. The game carries on while the menu is open.

- **Sound:** mute everything, master volume, sound effects, music, and voice chat volume (online version).
- **Camera:** look sensitivity, invert up and down, lock view on the table.
- **Graphics:** quality (High, Medium, Low), players moving in their seats, screen shake on slams, full screen where the browser allows it.
- **Gameplay:** confirm before playing a card, show new chat messages.

Choices are remembered in the browser. The music is one quiet track written for the game and played live (public/music.js); it starts at 0%, so it is silent until turned up.

## Voice chat

Players at the same table press **Join voice chat**. They can mute their own mic or any other player.

- Browsers only allow the microphone on **HTTPS** pages (or `localhost`), so host it with HTTPS.
- Audio goes straight between players' browsers and is not recorded or sent through the server. This means players in voice can see each other's IP addresses.
- Some mobile and corporate networks block direct connections. For those players, add a TURN relay: set `ICE_SERVERS` to a JSON list such as `[{"urls":"turn:host:3478","username":"u","credential":"p"}]`.
- The solo page has no voice chat.

## Player stats

**My stats** shows games, wins, losses, streaks, bids, nils and tricks. Each browser gets a random player ID, so there are no accounts, and stats do not follow you to another device. They are saved in `stats.json`. On a host that erases files, set `SAVE_KEY` so each browser keeps a sealed copy (`render.yaml` does).

## Units
Anyone can create a unit (a 2 to 4 character tag and a name) or join an existing one. There are no unit passwords.
Finished games count as a win or loss for the units on each side, including games against computer players.
Each player is in at most one unit, and it is remembered between visits by the same random player ID as stats. Every unit shows a roster of its members' call signs. Clearing browser data leaves the old name on the roster.
Units and rosters are saved in `clans.json`. On a host that erases files, members bring their unit back with them (see `SAVE_KEY` above).

## Friends
Each browser gets an 8-character friend code, shown on the **Friends** tab. Send a request by typing someone's code there, or press the people button at the table to add someone you are sitting with. A friendship needs both players to agree.

- Only friends see whether you are online and which room you are in. **Join as partner** takes the seat across from them when it is free.
- Declining a request or removing a friend is silent, and that player cannot ask you again. You can still add them back.
- The list belongs to the browser, like stats, and is saved in `friends.json`.
- Friends need the online game. The solo page has computer players only.

## House rules
- First team to 500 wins; a team at -200 loses.
- Nil is worth 100 points. There is no blind nil.
- Each bag is 1 point; every 10 bags costs 100.
- Spades cannot be led until broken, unless you hold only spades.
- The computer takes the turn of a player disconnected for 45 seconds.

## Before opening it to the public
There are no accounts, veteran verification, or chat moderation. Anyone with the link can sit down.

## Change the lobbies
Edit the `LOBBIES` list near the top of `server.js`.

## Emblems
The table emblems are original designs themed on each unit, not official insignia.
Official insignia are often trademarked or restricted. If you have permission to use
them, see `public/insignia/README.txt`.

## Laying cards down

Cards are placed, flicked or slammed (`public/lay.js`). A slam is saved for the ace of spades, trumping in with a spade, or winning a trick with an ace as the last to play. A flick is a throwaway or a low card that loses. It is skipped when the device asks for reduced motion.
