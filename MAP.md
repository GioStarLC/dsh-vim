# MAP - src/client

由 `npm run map` 生成，不要手改。找一个功能的入口：先在这里按名字查到文件与行号，再读那一段。

源码：`src/client/`，40 个文件，868 个顶层函数。

| 文件 | 行 | 函数 | 上方注释 |
|---|---:|---|---|
| src/client/activation.js | 38 | makeApi | import { BOARD_CARRY_DROP_DAYS } from './constants.js' |
| src/client/activation.js | 405 | apply | } |
| src/client/app-actions.js | 30 | sidebarRowForKey | Bring the sidebar row of one conversation into view. |
| src/client/app-actions.js | 41 | clickSidebarRow | } |
| src/client/app-actions.js | 54 | sidebarPath | One path segment-normalized form for comparing workspace folders. |
| src/client/app-actions.js | 64 | sidebarWorkspaceChain | The sidebar workspace rows to open, outermost first, for one conversation. |
| src/client/app-actions.js | 105 | expandSidebarWorkspace | Expand the first folded workspace in the conversation's sidebar chain. |
| src/client/app-actions.js | 120 | expandSidebarOverflow | Reveal one more batch of a workspace's overflowed sessions, when the |
| src/client/app-actions.js | 128 | deferSidebarReveal | } |
| src/client/app-actions.js | 136 | revealSidebarRow | } |
| src/client/app-actions.js | 141 | step | var attempts = 60 |
| src/client/app-actions.js | 168 | activateSession | Switch the main view to one conversation. |
| src/client/app-actions.js | 200 | toggleBoard | The board the plugin opens when a page is not available. |
| src/client/app-actions.js | 213 | showBoard | } |
| src/client/app-actions.js | 237 | showOverview | Open the overview page: the board's own button, and the sidebar's row. |
| src/client/board-canvas.js | 31 | workspaceForGoal | The workspace a new conversation started from one goal would join. |
| src/client/board-canvas.js | 60 | boardBlockByKey | One goal of the last paint, by the key a card is filed under. |
| src/client/board-canvas.js | 92 | goalByKey | The canvas as it is drawn: one block per workspace in play, the |
| src/client/board-canvas.js | 118 | nextGoalName | The name a goal cut from a card starts with: the one it came from, plus |
| src/client/board-canvas.js | 141 | goalOfRow | Which goal one conversation is drawn in. |
| src/client/board-canvas.js | 152 | boardBlocks | } |
| src/client/board-canvas.js | 364 | boardPlaces | The places the blocks will be drawn at. |
| src/client/board-canvas.js | 394 | firstFreeSlot | The first place on the paper no block already stands on. |
| src/client/board-canvas.js | 426 | slotTaken | Whether a block already stands on a place. |
| src/client/board-canvas.js | 452 | boardPanelHeights | How tall each painted panel stands, keyed by the block it is. |
| src/client/board-canvas.js | 475 | boardPanelWidths | How wide each painted panel stands, keyed by the block it is. |
| src/client/board-canvas.js | 503 | boardExtent | How big the stage has to be to hold everything on it. |
| src/client/board-canvas.js | 533 | applyBoardZoom | Put the canvas's magnification on the paper. |
| src/client/board-canvas.js | 556 | setBoardZoom | Zoom the canvas, keeping one point of it where it is on screen. |
| src/client/board-canvas.js | 588 | fitBoardToWindow | Scale the canvas so the whole of it stands inside the window. |
| src/client/board-canvas.js | 618 | onBoardResize | A window that changed size re-fits a canvas that was fitted to it. |
| src/client/board-canvas.js | 628 | onBoardWheel | Ctrl/Cmd + wheel zooms the canvas, the way every canvas does. |
| src/client/board-canvas.js | 648 | nextCardPlace | Where a new loose card goes when the reader did not point at a place. |
| src/client/board-canvas.js | 679 | boardFreePlace | A place on the paper for a goal that was just asked for, near the eye. |
| src/client/board-canvas.js | 721 | tidyPanels | The panels as a tidy sees them: a rectangle of paper, the conversations |
| src/client/board-canvas.js | 796 | tidyHomeOf | Which panel a card belongs beside, if any. |
| src/client/board-canvas.js | 821 | tidyColumnX | The first x at or right of `x` that no panel already stands in. |
| src/client/board-canvas.js | 839 | tidyBySession | The order cards stand in beside their panel: the panel's own order. |
| src/client/board-canvas.js | 845 | tidyByTray | The order the inbox tray keeps: what is finished sinks to the bottom. |
| src/client/board-canvas.js | 865 | tidyGroup | Lay one group of cards out as a column beside its panel. |
| src/client/board-canvas.js | 926 | tidyPlan | Where the thoughts still on the paper stand, as a list of places. |
| src/client/board-canvas.js | 969 | tidyPanelOrder | The order a tidy packs panels in: the tray first, then left to right, |
| src/client/board-canvas.js | 991 | tidyRowWidth | How wide one row of a tidy may be, in unzoomed pixels. |
| src/client/board-canvas.js | 1016 | tidyPlaces | Where every panel stands after a tidy. |
| src/client/board-canvas.js | 1055 | settleBoardOverlap | Pack the panels the moment the board opens onto a canvas that went stale. |
| src/client/board-canvas.js | 1084 | boardPanelsOverlap | Whether two panels on this canvas stand on each other. |
| src/client/board-canvas.js | 1118 | tidyBoard | Tidy the canvas: lay the panels out as an even grid that fits the window. |
| src/client/board-canvas.js | 1184 | tidyLooseCards | Put the thoughts that are still on the paper clear of the panels. |
| src/client/board-canvas.js | 1239 | glideTidyPanels | Slide one tidy's panels to their new places, then put the cards around |
| src/client/board-canvas.js | 1242 | settle | var started = 0 |
| src/client/board-canvas.js | 1257 | step | } |
| src/client/board-canvas.js | 1293 | glideTidyBatch | Fly one tidy's cards to their places, a beat apart. |
| src/client/board-canvas.js | 1308 | settle | } |
| src/client/board-canvas.js | 1315 | step | } |
| src/client/board-canvas.js | 1354 | slotHue | One workspace on the canvas: a heading that can be dragged, and the |
| src/client/board-canvas.js | 1367 | slotSeed | Which seat a block starts on: its own id, never its name. |
| src/client/board-canvas.js | 1384 | boardSlots | Give every panel on this paint its own slice of the wheel. |
| src/client/board-canvas.js | 1419 | blockSeat | The seat one block wears: the one written down, else the one this paint gave it. |
| src/client/board-canvas.js | 1439 | goalHue | The hue one place is washed with, or null for the tray. |
| src/client/board-canvas.js | 1445 | blockInk | The colour one panel's own mark wears. |
| src/client/board-canvas.js | 1462 | noteHue | The paper one note is written on. |
| src/client/board-canvas.js | 1466 | notePaper | } |
| src/client/board-canvas.js | 1493 | noteInkOf | The ink one note is drawn in. |
| src/client/board-canvas.js | 1529 | boardNoteCols | How many rows an idea card's field needs for what it holds. |
| src/client/board-canvas.js | 1535 | boardTextRows | } |
| src/client/board-canvas.js | 1560 | boardEditorRows | The lines a card's field opens on. |
| src/client/board-canvas.js | 1588 | boardNoteMetrics | How much paper one idea card takes. |
| src/client/board-canvas.js | 1622 | noteParts | How much paper one idea card takes: its heading, and the lines it holds. |
| src/client/board-canvas.js | 1642 | boardCardBox | How much paper one idea card takes at rest. |
| src/client/board-canvas.js | 1668 | boardCardOpenBox | The paper a note takes while its field is up: all of its body, up to the cap. |
| src/client/board-canvas.js | 1690 | canvasPointOf | Where a point on the screen falls on the paper. |
| src/client/board-canvas.js | 1706 | boardHomeOf | The goal one conversation is drawn in on this paint, or null. |
| src/client/board-canvas.js | 1721 | boardRowOf | One conversation of this paint, by id. |
| src/client/board-canvas.js | 1740 | goalNodeAt | The goal panel under a native drag, asked in the order a browser answers. |
| src/client/board-canvas.js | 1752 | nearestGoal | The goal panel an element stands in, or null when it stands in none. |
| src/client/board-canvas.js | 1768 | goalUnder | The goal the pointer is standing in, as the id a card is filed under. |
| src/client/board-canvas.js | 1786 | doneBarUnder | The finished strip under the hand, or null. |
| src/client/board-canvas.js | 1815 | goalHeadKeyUnder | The goal whose heading an element stands in, as the key a card starts a |
| src/client/board-canvas.js | 1835 | boardBlockColumns | How many columns a panel reads across. |
| src/client/board-canvas.js | 1851 | boardCardStacked | Whether one card is drawn inside a conversation's column. |
| src/client/board-canvas.js | 1874 | boardBlockWidth | How wide a panel stands. |
| src/client/board-canvas.js | 1892 | boardJoinText | Join a card's two parts back into the one string the store keeps. |
| src/client/board-canvas.js | 1911 | parkCardOutside | Give a card lifted out of a column a place on the paper. |
| src/client/board-css.js | 116 | solidPaper | The canvas's own chrome. |
| src/client/board-css.js | 2669 | applyBoardPageInk | Paint the page with the host's theme. |
| src/client/board-css.js | 2807 | boardIcon | One of those glyphs, at a size, as an element. |
| src/client/board-css.js | 2856 | installBoardCSS | Put the board's hover and motion rules on the page, once. |
| src/client/board-gestures.js | 32 | beginNoteLift | Lift one put-away note out of the tray, under the hand. |
| src/client/board-gestures.js | 82 | markDropGoal | Say which goal would take the card if the hand let go of it here. |
| src/client/board-gestures.js | 101 | markDoneDrop | Light the finished strip a carried conversation would land in. |
| src/client/board-gestures.js | 121 | markNoDrop | Say, under the hand, that the paper will not take this card. |
| src/client/board-gestures.js | 147 | dropNoDropTip | Take the "the paper will not take it" line off the page. |
| src/client/board-gestures.js | 164 | boardDragHasText | Whether a native drag carries words, the one thing the shell's rows set. |
| src/client/board-gestures.js | 202 | sessionInPayload | The words a native drag is carrying, read where the browser allows it. |
| src/client/board-gestures.js | 229 | boardDragText | } |
| src/client/board-gestures.js | 247 | clearBoardDragGoal | Take the goal highlight a native drag drew off the paper. |
| src/client/board-gestures.js | 264 | onNativeDragEnd | A native drag is over, however it ended. |
| src/client/board-gestures.js | 278 | onBoardDragOver | Say, while a native drag is over the canvas, which goal would take it. |
| src/client/board-gestures.js | 294 | onBoardDragLeave | The native drag left the canvas: take the goal highlight with it. |
| src/client/board-gestures.js | 314 | onBoardDrop | A conversation let go on the canvas, carried in from the host's sidebar. |
| src/client/board-gestures.js | 341 | dropSessionOntoBoard | Take one conversation the reader dragged in, and keep it. |
| src/client/board-gestures.js | 377 | handleOf | A press on a block's heading: the handle the panel is dragged by. |
| src/client/board-gestures.js | 406 | beginStackedCarrier | Lift one card out of a conversation's column, where the hand is. |
| src/client/board-gestures.js | 445 | stackCardBefore | The card a drop should sit above, from where the pointer let go. |
| src/client/board-gestures.js | 459 | paintStackDrop | } |
| src/client/board-gestures.js | 477 | paintHeadDrop | Light the heading of the goal a carried card would start a conversation in. |
| src/client/board-gestures.js | 498 | boardPointerDown | The one press handler on the canvas. |
| src/client/board-gestures.js | 640 | showDropZones | } |
| src/client/board-gestures.js | 655 | boardListen | Start listening for the rest of a gesture, once it has been armed. |
| src/client/board-gestures.js | 672 | beginSessionGrab | Start a session drag: a sort inside its own panel, a carry outside it. |
| src/client/board-gestures.js | 690 | panelHolds | Whether a hand is still close enough to its panel to be sorting inside it. |
| src/client/board-gestures.js | 708 | beginSessionReorder | Sort one conversation among its neighbours, where the hand is. |
| src/client/board-gestures.js | 767 | paintSessionReorder | Follow the hand, and let the other columns make room as it passes them. |
| src/client/board-gestures.js | 805 | sessionSlotAt | The place the hand is asking for, read off the grid. |
| src/client/board-gestures.js | 851 | leaveSessionReorder | Hand the drag back to the carrier, because the pointer left the panel. |
| src/client/board-gestures.js | 864 | resetSessionReorder | Put every column back where the paint left it. |
| src/client/board-gestures.js | 890 | commitSessionReorder | Write the order the hand chose, once, and draw it. |
| src/client/board-gestures.js | 928 | beginSessionCarrier | Give a carried card its body, where the hand is. |
| src/client/board-gestures.js | 968 | onBoardMove | Follow the pointer: pan the paper, or carry what the hand picked up. |
| src/client/board-gestures.js | 1089 | onBoardUp | Let go: write down what the gesture decided, unless it never moved. |
| src/client/board-gestures.js | 1382 | drawCardLinks | Draw the elbow from every branch back to the conversation it was cut from. |
| src/client/board-gestures.js | 1438 | cancelBoardDrag | Drop the gesture and put back what it was carrying. |
| src/client/board-gestures.js | 1448 | endBoardDrag | Take the gesture's furniture off the page and forget it. |
| src/client/board-gestures.js | 1494 | onBoardBlurDrag | The window losing focus mid-gesture: the pointer left with it. |
| src/client/board-gestures.js | 1509 | onBoardDoubleClick | A double click on the paper: write a card right there. |
| src/client/board-history.js | 42 | readMoment | The page the board last drew, as it was left, or null. |
| src/client/board-history.js | 56 | forgetMoment | Forget the page that was left, once it has been filed. |
| src/client/board-history.js | 80 | noteMoment | Remember the page this repaint draws. |
| src/client/board-history.js | 104 | momentHeld | Whether the store still holds exactly the bytes this page last wrote. |
| src/client/board-history.js | 123 | pageDoc | The arrangement a day's page keeps. |
| src/client/board-history.js | 149 | pageView | The page as it reads, frozen. |
| src/client/board-history.js | 209 | settleDay | File the page that was left, and start today. |
| src/client/board-history.js | 244 | filePage | Write one page, and keep the history's size honest. |
| src/client/board-history.js | 277 | settleCarry | Carry the members of the page just filed into today. |
| src/client/board-history.js | 294 | pruneHistory | Keep the newest `snapshotKeepDays` pages, and no more. |
| src/client/board-history.js | 312 | dropCarried | Let go of the conversations carried longest with no movement. |
| src/client/board-history.js | 340 | maybeShowSeal | Show the day that just ended, once, the first time the board is up after it. |
| src/client/board-history.js | 362 | sealCounts | The counts one day's summary reads off. |
| src/client/board-history.js | 383 | sealLeft | What the desk still owes the reader, as of this press. |
| src/client/board-history.js | 412 | paintSeal | Draw one day's summary. |
| src/client/board-history.js | 431 | counted | One counted line, and the words under it when it has any. |
| src/client/board-history.js | 488 | closeSeal | Take the day's summary down. |
| src/client/board-history.js | 499 | historySearchRow | The one-line search above the days. |
| src/client/board-history.js | 532 | searchHistory | Find a sentence across the pages, newest first. |
| src/client/board-history.js | 574 | historyMatches | The lines of one page that carry the needle: its cards, its notes, its names. |
| src/client/board-history.js | 602 | historyHitRow | One page a search found, with the lines it was found by. |
| src/client/board-history.js | 640 | openBoardHistory | Open the history: a calendar of the pages the board has been. |
| src/client/board-history.js | 665 | tool | One word in the tools row. |
| src/client/board-history.js | 720 | closeBoardHistory | Take the calendar down. |
| src/client/board-history.js | 740 | renderHistory | Draw the calendar. |
| src/client/board-history.js | 764 | historyNote | One quiet sentence where a page would be. |
| src/client/board-history.js | 772 | historyMeta | How a page reads at a glance: what it was made of. |
| src/client/board-history.js | 783 | monthOf | The month a `YYYY-MM-DD` day belongs to, or '' when it is not a day. |
| src/client/board-history.js | 788 | addMonths | One month, stepped by whole months, as `YYYY-MM`. |
| src/client/board-history.js | 800 | historyMonthLabel | How a month reads: the reader's own words, not a timestamp. |
| src/client/board-history.js | 817 | historyCalendar | The month grid: every day the board has a page for, one cell each. |
| src/client/board-history.js | 864 | historyCalendarHead | The month between the two steps, which are only presses when they lead somewhere. |
| src/client/board-history.js | 869 | step | One step, live only when there is a month on that side of this one. |
| src/client/board-history.js | 911 | historyCalendarCell | One day in the calendar. |
| src/client/board-history.js | 957 | viewDay | Stand the canvas on one past day. |
| src/client/board-history.js | 980 | backToToday | Put the canvas back on today. |
| src/client/board-history.js | 1002 | paintBoardActions | Show the heading's working chips, or put them away. |
| src/client/board-history.js | 1021 | paintHistoryPage | Draw one past day on the canvas. |
| src/client/board-history.js | 1102 | historyBlocks | A page's goals, with their conversations put back under them. |
| src/client/board-history.js | 1133 | historyPlaces | Where each of a page's panels stood, keyed by block. |
| src/client/board-history.js | 1152 | historyCardPlaces | Where each of a page's thoughts stood, or where an older page's thoughts |
| src/client/board-history.js | 1185 | buildHistoryBlock | One panel of a page: the same box as today's, with nothing in it that can |
| src/client/board-history.js | 1250 | buildHistoryRow | One conversation of a page: the name and the word it wore. |
| src/client/board-history.js | 1289 | historyChipStyle | The chip a status word wore: the same three colours the live canvas uses. |
| src/client/board-history.js | 1304 | buildHistoryCard | One thought of a page: the words, on the paper they were written on. |
| src/client/board-history.js | 1332 | paintHistoryBanner | The bar a page wears: the day, what it is, and the presses that belong to it. |
| src/client/board-history.js | 1418 | removeHistoryBanner | Take a page's bar down. |
| src/client/board-history.js | 1434 | restoreDay | Copy one page into today. |
| src/client/board-history.js | 1459 | applyPageOrder | Put the page's own arrangement back onto the panels. |
| src/client/board-history.js | 1477 | settleRestoredCarry | Seat a restored page's members as today's carried set. |
| src/client/board-history.js | 1491 | keepBackup | Keep what a restore or an import is about to replace. |
| src/client/board-history.js | 1504 | takeBeforeBackup | Take back what the last restore or import replaced. |
| src/client/board-history.js | 1522 | downloadJson | Hand a file to the browser. |
| src/client/board-history.js | 1556 | exportHistory | Write the board, its notes and every page into one file. |
| src/client/board-history.js | 1587 | pickHistoryFile | Ask for one file, and take it in when it arrives. |
| src/client/board-history.js | 1622 | importHistory | Take in one exported file. |
| src/client/board-mount.js | 39 | openBoard | Mount the board. |
| src/client/board-mount.js | 88 | mountBoardInto | Build the board's parts into a root element, whichever mount owns it. |
| src/client/board-mount.js | 460 | boardSettingsRow | One switch in the heading's settings sheet. |
| src/client/board-mount.js | 476 | paint | words.appendChild(hint) |
| src/client/board-mount.js | 507 | openBoardSettings | Open the heading's settings sheet under the chip that asked for it. |
| src/client/board-mount.js | 549 | closeBoardSettings | Put the heading's settings sheet away, without a repaint. |
| src/client/board-mount.js | 568 | unmountBoard | Unmount the board, whichever mount holds it. |
| src/client/board-mount.js | 693 | closeBoard | Take the floating board down, element and all. |
| src/client/board-notes.js | 23 | beginBoardNote | Start typing the line on one card. |
| src/client/board-notes.js | 36 | commitBoardNote | Keep what the open field says, and close it. |
| src/client/board-notes.js | 51 | cancelBoardNote | Throw the open field away, leaving the card as it was. |
| src/client/board-notes.js | 67 | openNote | The note key: open the board on the conversation on screen, with its |
| src/client/board-notes.js | 104 | pinToBoard | Put one conversation on the board by hand. |
| src/client/board-notes.js | 134 | cardVerdictOf | What the reader has said about a conversation, if it still applies. |
| src/client/board-notes.js | 152 | noteCardFinished | Write down that a turn ended, before the shell forgets it did. |
| src/client/board-notes.js | 168 | rememberFork | Record a fork this plugin watched, and repaint a board that is up. |
| src/client/board-notes.js | 192 | inheritForkHome | File a branch in the goal its parent is in. |
| src/client/board-notes.js | 215 | revealBoardCard | Bring one card into view, without moving the paper any further than it |
| src/client/board-notes.js | 238 | watchForks | Watch the sessions service for forks, so a branch made anywhere in the |
| src/client/board-notes.js | 277 | addBoardGoal | Stand a new goal on the canvas, ready to be given a purpose. |
| src/client/board-pages.js | 32 | BoardPage | The board as the main panel's page. |
| src/client/board-pages.js | 66 | BoardPanelIcon | The sidebar entry's glyph: three columns, which is what the board is. |
| src/client/board-pages.js | 111 | installBoardPage | Contribute the board as a sidebar entry and a main panel. |
| src/client/board-pages.js | 175 | overviewToday | What today did, as the overview reads it. |
| src/client/board-pages.js | 268 | overviewFigure | One figure: the number, and what it counts, read as one block. |
| src/client/board-pages.js | 286 | overviewNumber | One number in the table: how it reads depends on what it counts. |
| src/client/board-pages.js | 295 | overviewHeading | One heading of the table, in the same columns as its rows. |
| src/client/board-pages.js | 313 | mountOverviewInto | Build the overview into an element the host owns. |
| src/client/board-pages.js | 445 | OverviewPage | The overview as the main panel's page. |
| src/client/board-pages.js | 481 | OverviewPanelIcon | The sidebar entry's glyph: three bars of a day, rising to the right. |
| src/client/board-pages.js | 527 | installOverviewPage | Contribute the overview as a page of its own, beside the board. |
| src/client/board-pages.js | 584 | installWindowCSS | The rules every window this plugin mounts shares, once. |
| src/client/board-sheet.js | 27 | closeNewSessionSheet | Take the new-conversation sheet down, and forget what it was writing. |
| src/client/board-sheet.js | 52 | paintNewSessionBusy | Put the sheet's confirm button in step with the one host round trip. |
| src/client/board-sheet.js | 68 | paintNewSessionModel | Say which model the sheet would start the conversation on. |
| src/client/board-sheet.js | 92 | paintNewSessionField | Paint one of the sheet's fields as focused or not. |
| src/client/board-sheet.js | 103 | watchNewSessionField | Let a field say where the caret is, for as long as it lives. |
| src/client/board-sheet.js | 118 | openNewSessionSheet | Show the sheet that asks for a conversation's name and the words it opens with. |
| src/client/board-sheet.js | 327 | commitNewSessionSheet | Read the sheet and start the conversation it describes. |
| src/client/board-sheet.js | 361 | applyNewSessionModel | Put the model the sheet was set to onto the conversation just made. |
| src/client/board-sheet.js | 409 | startNewSessionForGoal | Start one conversation under one goal, with the reader's words. |
| src/client/board-sheet.js | 438 | fail | var sessionId = '' |
| src/client/board-state.js | 317 | boardTitleOf | The name one card wears: the reader's word while the shell catches up, |
| src/client/board-state.js | 340 | boardFieldOpen | Repaint the whole canvas from the feeds. |
| src/client/board-state.js | 377 | raiseBoardCard | Bring one card to the front of the paper. |
| src/client/board-stores.js | 50 | reportStoreFull | Say that the board could not be written, once. |
| src/client/board-stores.js | 57 | makeBoardStore | } |
| src/client/board-stores.js | 78 | seed | A board with nothing on it: no places, no cards, no marks. |
| src/client/board-stores.js | 126 | finite | A finite number, or null when the stored value is not one. |
| src/client/board-stores.js | 132 | positiveStamp | A positive epoch stamp, or 0 when the stored value is not one. |
| src/client/board-stores.js | 138 | firstLine | The first line of what a card says, as the journal remembers it. |
| src/client/board-stores.js | 154 | madeGoal | Whether one block id is a goal this board made itself. |
| src/client/board-stores.js | 159 | cleanMarks | The two marks and the fork lines, shared by both document versions. |
| src/client/board-stores.js | 190 | clean | Whatever was stored, reduced to a document this build can draw. |
| src/client/board-stores.js | 395 | read | The document: what is stored, else an empty canvas. |
| src/client/board-stores.js | 404 | stored | What is written under the board's key, or null when nothing readable is. |
| src/client/board-stores.js | 432 | edit | A private copy of the document, for one change to be made in. |
| src/client/board-stores.js | 448 | save | Write a document down, unless it is what was written last time. |
| src/client/board-stores.js | 473 | update | Read, let `mutate` change the document, and store it when it says so. |
| src/client/board-stores.js | 491 | seatInFamily | Seat one card at the end of the run its conversation owns. |
| src/client/board-stores.js | 1776 | makeHistory | The board's history: what was done, and how to put it back. |
| src/client/board-stores.js | 1782 | announce | Tell whoever is drawing the buttons that the stacks moved. |
| src/client/board-stores.js | 1800 | record | Register one step that has already been taken. |
| src/client/board-stores.js | 1810 | undo | Step back one command, and hold it ready to be stepped forward again. |
| src/client/board-stores.js | 1824 | redo | Step forward again, onto a command that was stepped back. |
| src/client/board-stores.js | 1900 | makeNoteStore | The lines pinned to conversations, and the only thing that touches them. |
| src/client/board-stores.js | 1905 | readAll | Whatever was stored, reduced to `id -> line` for the notes still set. |
| src/client/board-stores.js | 1925 | save | Write the map back unless it is what was written last time. |
| src/client/board-stores.js | 2013 | makeHandoffStore | The words handed to a conversation the board was not standing in. |
| src/client/board-stores.js | 2021 | readAll | Whatever was stored, reduced to session id -> words for live queues. |
| src/client/board-stores.js | 2047 | save | Write the queues back unless they are what was written last time. |
| src/client/board-stores.js | 2147 | makeHistoryStore | The history's own store: one record per local day, in IndexedDB. |
| src/client/board-stores.js | 2156 | open | Open the database once, and answer with null when there is none to open. |
| src/client/board-stores.js | 2216 | ask | Run one request and answer with its result, or null. |
| src/client/board-stores.js | 2328 | makeJournal | The sessions a day inherited, kept where a repaint can reach them. |
| src/client/board-stores.js | 2339 | open | Open the database once, and answer with null when there is none. |
| src/client/board-stores.js | 2392 | ask | Run one request and answer with its result, or null. |
| src/client/board-stores.js | 2424 | keyFor | A key that sorts by the moment it was written, and never collides. |
| src/client/board-stores.js | 2503 | makeCarryStore | } |
| src/client/board-stores.js | 2508 | read | What is stored, reduced to `id -> {from, title, goal}`. |
| src/client/board-view.js | 29 | renderBoard | import { SAID, drainSaid, peekSaid, promptOf, wantSaidFor } from './turns.js' |
| src/client/board-view.js | 273 | boardStatusFingerprint | The board's reading of every card's status, as one string. |
| src/client/board-view.js | 294 | renderBoardOnStatus | Repaint the board for a status tick, but only if something on screen |
| src/client/board-view.js | 312 | tickBoardClocks | Move the running cards' minute hands, in place. |
| src/client/board-view.js | 335 | startDayTimer | Arm the one timer that watches for midnight. |
| src/client/board-view.js | 350 | stopDayTimer | Stop the midnight timer: the board closed, or the page went away. |
| src/client/board-view.js | 357 | startBoardClock | Start the tick that keeps the board's clocks honest. |
| src/client/board-view.js | 368 | stopBoardClock | Stop the tick: the board closed, or nothing on it is running. |
| src/client/board-view.js | 390 | paintHistory | Paint the "only what is marked" toggle to match the state it stands for. |
| src/client/board-view.js | 405 | paintBoardStarFilter | } |
| src/client/board-view.js | 419 | sendToDone | Put one conversation in the finished strip, word and all. |
| src/client/board-view.js | 436 | bringBackFromDone | Take one conversation back out of the finished strip, word and all. |
| src/client/board-view.js | 452 | buildSeatMenu | The twelve colours a goal can wear. |
| src/client/board-view.js | 485 | pickSeat | One colour, as a press. |
| src/client/board-view.js | 510 | buildGoalMenu | The verbs on a goal that are not worth a seat of their own. |
| src/client/board-view.js | 533 | goalMenuItem | One line of that menu. |
| src/client/board-view.js | 564 | placeGoalMenu | Stand a goal's menu under its ⋯, inside the panel's right edge. |
| src/client/board-view.js | 569 | buildBoardBlock | } |
| src/client/board-view.js | 986 | trayCaption | The conversations of one block, cut into threads. |
| src/client/board-view.js | 1001 | trayQuiet | A quiet line where a section has nothing in it yet. |
| src/client/board-view.js | 1019 | buildTrayNote | One note, as a line of the tray. |
| src/client/board-view.js | 1167 | trayInk | Ink every conversation inside one node with the tray's paper. |
| src/client/board-view.js | 1179 | doneBinCards | Every note put away in the finished-cards bin, newest first. |
| src/client/board-view.js | 1184 | doneBinCardsOf | The put-away notes one conversation was handed, newest first. |
| src/client/board-view.js | 1203 | openDoneBinFor | Open the bin on one conversation's own put-aways. |
| src/client/board-view.js | 1218 | paintDoneBin | Say how many cards the bin holds, and what it is doing. |
| src/client/board-view.js | 1233 | toggleDoneBin | Open or close the finished-cards list. |
| src/client/board-view.js | 1251 | buildDoneRow | One finished note, as a line of the card's list. |
| src/client/board-view.js | 1338 | mountDoneBin | Put the finished-cards list on the board, or take it away. |
| src/client/board-view.js | 1426 | ejectFromDoneBin | Put one card back on the paper, out of the finished-cards bin. |
| src/client/board-view.js | 1445 | buildInboxBody | The tray's body: the conversations nothing accounts for, and the notes put away here. |
| src/client/board-view.js | 1508 | buildGoalLane | The lane at the foot of one goal: what the reader did about it themselves. |
| src/client/board-view.js | 1546 | buildBoardColumns | A goal's conversations, laid out across the panel. |
| src/client/board-view.js | 1588 | buildBoardColumn | One conversation of a panel, as the column it stands in. |
| src/client/board-view.js | 1616 | buildDoneBar | The long strip at the foot of a goal: what the reader finished today. |
| src/client/board-view.js | 1695 | buildQuietStrip | The conversations a panel carried in and nobody has touched, one line each. |
| src/client/board-view.js | 1751 | buildQuietRow | One quiet conversation, as the line it is drawn as. |
| src/client/board-view.js | 1823 | buildQuietStack | The thoughts under one quiet conversation, once its count was pressed. |
| src/client/board-view.js | 1842 | buildBoardStack | The thoughts filed under one conversation. |
| src/client/board-view.js | 1908 | markCardFresh | Wear the one beat a completion is worth - once. |
| src/client/board-view.js | 1946 | verdictText | The word one conversation wears, in the reader's language. |
| src/client/board-view.js | 1963 | buildVerdictChip | What the reader said about a card, as the chip that says it. |
| src/client/board-view.js | 1991 | buildStateAdd | The empty seat, for a card the shell has nothing to say about. |
| src/client/board-view.js | 2011 | stateToggle | Open or close one card's state menu. |
| src/client/board-view.js | 2032 | buildVerdictMenu | The two words, and the way back to having said nothing. |
| src/client/board-view.js | 2052 | verdictItem | One word in that menu. |
| src/client/board-view.js | 2085 | clearVerdictItem | The row that takes the word back. |
| src/client/board-view.js | 2105 | buildBoardCard | } |
| src/client/board-view.js | 2172 | railSeat | Put one mark in the next seat, or leave the seat empty. |
| src/client/board-view.js | 2599 | beginBlockRename | Start typing a goal's name into its heading. |
| src/client/board-view.js | 2605 | commitBlockRename | Keep the name the heading says, and close the field. |
| src/client/board-view.js | 2617 | cancelBlockRename | Throw the typed name away, leaving the goal as it was called. |
| src/client/board-view.js | 2634 | goalBaseName | The last piece of a workspace path: what the workspace is called. |
| src/client/board-view.js | 2647 | beginGoalIntent | Start writing what a goal is for. |
| src/client/board-view.js | 2662 | commitGoalIntent | Keep what the open line says, and close it. |
| src/client/board-view.js | 2674 | cancelGoalIntent | Throw the typed line away, leaving the goal as it was. |
| src/client/board-view.js | 2693 | removeBoardGoal | Take one goal off the canvas, with a few seconds to bring it back. |
| src/client/board-view.js | 2740 | boardNameCollisions | Which drawn cards share a name, and where each one stands in its group. |
| src/client/board-view.js | 2770 | noteCardTitle | Put the reader's word on a card before the shell has answered. |
| src/client/board-view.js | 2785 | settleTitles | Let go of the stand-in names the feed has caught up with, or outlived. |
| src/client/board-view.js | 2804 | beginBoardRename | Start renaming one conversation from its card. |
| src/client/board-view.js | 2822 | commitBoardRename | Keep what the open name field says, and rename the conversation. |
| src/client/board-view.js | 2861 | cancelBoardRename | Throw the open name field away, leaving the conversation as it was. |
| src/client/board-view.js | 2880 | forkBoardCard | Start a branch from one conversation, and draw the line when it lands. |
| src/client/board-view.js | 2926 | returnForkMark | Let a conversation's branch mark answer again, and say so on the card. |
| src/client/board-view.js | 2942 | waitForBranchRow | The catalogue row for one conversation, asked for until it arrives. |
| src/client/board-view.js | 2974 | settleBranchName | Give a fresh branch a name nobody else is using, and answer with it. |
| src/client/board-view.js | 3022 | pasteIntoComposer | Put words in the message box of the conversation on screen. |
| src/client/board-view.js | 3027 | putInBox | putInBox() |
| src/client/board-view.js | 3066 | composerOwns | Whether the message box on screen belongs to the intended conversation. |
| src/client/board-view.js | 3089 | composerHasText | Whether the message box already holds something. |
| src/client/board-view.js | 3097 | boxLength | How much text a box holds, by whichever reading it answers. |
| src/client/board-view.js | 3123 | writeIntoBox | Put words in a box, breaks and all. |
| src/client/board-view.js | 3168 | boxTakesBreak | Whether a hand-over has to start a block of its own. |
| src/client/board-view.js | 3189 | noteBoxWritten | Note that this plugin has just put words in a conversation's box. |
| src/client/board-view.js | 3211 | boxHasText | Whether one box already holds words. |
| src/client/board-view.js | 3226 | seatCaretAtEnd | Put the caret at the end of the box's content. |
| src/client/board-view.js | 3266 | flushHandoff | Put a conversation's waiting hand-over into its message box. |
| src/client/board-view.js | 3284 | settle | Every ending goes through here: the words landed, or they are still |
| src/client/board-view.js | 3334 | pasteIntoBoxNow | Put words in the box that is on screen right now, if it is the right one. |
| src/client/board-view.js | 3367 | boxShape | TEMPORARY: one box, read small enough to keep a few of. |
| src/client/board-view.js | 3386 | editablesNow | TEMPORARY: every editable the page offers, read short. |
| src/client/board-view.js | 3413 | describeEl | TEMPORARY: what one element is, and whether it is the focused one. |
| src/client/board-view.js | 3430 | caretsNow | TEMPORARY: where the caret is, and whether that is inside the box. |
| src/client/board-view.js | 3450 | noteHandoffDiag | TEMPORARY: keep the last few hand-overs' facts. |
| src/client/board-view.js | 3479 | putThroughEditor | Put text into the editor the way typing would. |
| src/client/board-view.js | 3484 | typeLine | Type one line, and say whether the editor took it. |
| src/client/board-view.js | 3552 | pasteThroughEvent | Put text into the editor as a real paste event. |
| src/client/board-view.js | 3586 | ideaFocusCard | One card from the board's own document, by id. |
| src/client/board-view.js | 3606 | ideaFocusOrigin | Where a press happened, as a point the sheet can grow out of. |
| src/client/board-view.js | 3631 | animateIdeaFocusIn | Let the sheet grow out of the place the reader pointed at. |
| src/client/board-view.js | 3646 | step | var started = 0 |
| src/client/board-view.js | 3674 | ideaFocusSessionTitle | The name of the conversation a thought is tied to, for the sheet's foot. |
| src/client/board-view.js | 3695 | paintIdeaFocusDone | Keep the sheet's done box in step with the card it belongs to. |
| src/client/board-view.js | 3716 | cleanIdeaTitle | Keep the title on one line while letting it wrap on the paper. |
| src/client/board-view.js | 3724 | growIdeaTitle | Let the title field take as many lines as the words it is showing. |
| src/client/board-view.js | 3743 | writeIdeaFocus | Write what the sheet says into the card it belongs to. |
| src/client/board-view.js | 3767 | openIdeaFocus | Open one idea card, or a blank new one, in the centre of the board. |
| src/client/board-view.js | 4011 | closeIdeaFocus | Close the sheet, keeping what it says. |
| src/client/board-view.js | 4062 | deliverIdeaFocus | Hand the sheet's thought to the conversation it is tied to. |
| src/client/board-view.js | 4086 | buildIdeaMenu | The menu behind a thought card's ⋯. |
| src/client/board-view.js | 4129 | ideaMenuItem | One line of that menu. |
| src/client/board-view.js | 4158 | buildSessionMenu | The verbs on a conversation card that are not worth a seat of their own. |
| src/client/board-view.js | 4206 | placeCardMenu | One line of that menu. |
| src/client/board-view.js | 4223 | cardMenuItem | } |
| src/client/board-view.js | 4262 | buildBoardLooseCard | One loose card: a thought the reader put on the canvas rather than in a |
| src/client/board-view.js | 4644 | beginBoardCard | Start typing into one loose card - at its title, or at its body. |
| src/client/board-view.js | 4684 | boardTakeCardText | Keep what the open field says, and close it. |
| src/client/board-view.js | 4701 | commitBoardCard | } |
| src/client/board-view.js | 4714 | cancelBoardCard | Throw the open field away, leaving the card as it was last written. |
| src/client/board-view.js | 4735 | settleBoardCardForPress | Settle the open card field for a press, without the paint a settle |
| src/client/board-view.js | 4758 | addBoardCardAt | Open a new thought at a place, and let the sheet write it. |
| src/client/board-view.js | 4775 | addBoardCard | Open a new thought where the reader is looking, or below everything when |
| src/client/board-view.js | 4792 | removeLooseCard | Take one loose card off the canvas. |
| src/client/board-view.js | 4837 | removeBoardCard | Take one conversation off the board. |
| src/client/board-view.js | 4871 | closeIdeaMenu | Mark the column the hand is over, or clear every mark. |
| src/client/board-view.js | 4888 | closeSeatMenu | Put the colour wheel away, without a repaint. |
| src/client/board-view.js | 4908 | closeGoalMenu | Put a goal's ⋯ menu away, without a repaint. |
| src/client/board-view.js | 4928 | closeVerdictMenu | Put a card's state menu away, without a repaint. |
| src/client/board-view.js | 4947 | closeSessionMenu | Put a conversation card's menu away, without a repaint. |
| src/client/board-view.js | 4973 | boardNoteDone | Put the drop bands on screen, or take them away. |
| src/client/board-view.js | 4994 | handCardToSession | Hand one loose card's words to a conversation, and leave a trace behind. |
| src/client/board-view.js | 5028 | nameSessionForCard | Let the conversation a card was handed to wear the card's own name. |
| src/client/board-view.js | 5054 | boardSettleEdits | Commit whatever is being typed on the canvas before a day page is shown. |
| src/client/board-view.js | 5061 | boardCloseMenus | Put away every open card, seat, goal, verdict and idea menu. |
| src/client/context-bar.js | 108 | pressureTokensOf | The token count the bar reads from a pressure projection, preferring the |
| src/client/context-bar.js | 117 | contextWindowOf | The route capacity recorded beside the pressure, or 0 when unknown. |
| src/client/context-bar.js | 124 | formatTokens | A short reading for the bar: 118k, 1.2M, or the plain number below 1k. |
| src/client/context-bar.js | 133 | contextUsageText | The sentence the bar carries, with the threshold's own percentage when |
| src/client/context-bar.js | 146 | contextThreshold | The current threshold, falling back to the shipped one. |
| src/client/context-bar.js | 153 | makeContextButton | One button inside the bar. It never takes focus when clicked, so the |
| src/client/context-bar.js | 172 | ensureContextBar | Build the reusable bar once, and attach its buttons to the three verbs. |
| src/client/context-bar.js | 201 | paintContextButtons | Paint the button labels and disabled state for the current busy verb. |
| src/client/context-bar.js | 219 | placeContextBar | Float the bar just above the message box, or at the bottom edge when the |
| src/client/context-bar.js | 234 | showContextBar | Show or update the bar for one reading. |
| src/client/context-bar.js | 245 | hideContextBar | Take the bar off the page without throwing the nodes away. |
| src/client/context-bar.js | 251 | disposeContextBar | Drop the bar's DOM for good when the page is torn down. |
| src/client/context-bar.js | 262 | commandsService | The workspace command runner, when the host offers one. |
| src/client/context-bar.js | 272 | lastTurnWithWords | The last turn that still carries words, newest first. |
| src/client/context-bar.js | 286 | buildHandoffDraft | Assemble the handoff draft on this side: no model call, fixed sections, |
| src/client/context-bar.js | 307 | evaluateContext | Decide whether one fresh reading deserves the bar. |
| src/client/context-bar.js | 337 | checkContext | Read the conversation on screen and update the bar. |
| src/client/context-bar.js | 398 | abortContextRead | Cancel the one projection read still in flight. |
| src/client/context-bar.js | 409 | requestContextCheck | Ask for a reading a beat later, coalescing bursts of feed changes. |
| src/client/context-bar.js | 419 | scheduleContextTick | Keep reading while the page lives; the loop stops with the plugin. |
| src/client/context-bar.js | 430 | watchContextBar | Start following the conversation on screen. |
| src/client/context-bar.js | 454 | stopContextBar | Stop following, drop the bar, and clear every timer and read. |
| src/client/context-bar.js | 502 | compactCurrent | Compact the conversation on screen through the host's own `/compact`. |
| src/client/context-bar.js | 541 | compactOutcome | Read the host's command result into one success line or one reason. |
| src/client/context-bar.js | 559 | handoffCurrent | Put the current conversation's handoff draft into a fresh conversation in |
| src/client/context-bar.js | 618 | ignoreCurrent | Silence the bar until the conversation grows by another step or switches. |
| src/client/context-bar.js | 626 | contextBarState | The bar's public state, for the debug surface and the behaviour suite. |
| src/client/dom.js | 14 | isEditable | True when the element consumes printable characters itself. |
| src/client/dom.js | 28 | isScrollable | True when the element is a non-editable box that overflows vertically and |
| src/client/dom.js | 41 | parentOf | Parent element, crossing shadow boundaries through the host node. |
| src/client/dom.js | 52 | scrollerFrom | Nearest scrollable ancestor, inclusive. |
| src/client/dom.js | 62 | largestScroller | Largest visible scroll container; the last-resort target. |
| src/client/dom.js | 85 | elementAt | The topmost element at a point, when the document can be asked. A host |
| src/client/entry.js | 93 | watchEntries | Follow the conversation on screen for the life of the page, so an |
| src/client/entry.js | 120 | noteEntry | Start the arrival of one conversation, unless this one already had its |
| src/client/entry.js | 143 | cancelEntry | Drop the pending placement without touching what was already decided. |
| src/client/entry.js | 153 | stopEntries | Stop following arrivals; the next page arms its own watch. |
| src/client/entry.js | 178 | settleEntry | One frame of an arrival: wait until the page shows this conversation at |
| src/client/entry.js | 257 | lastInputRow | The last message a person wrote in the transcript, if one is on screen. |
| src/client/entry.js | 278 | entryScroller | The box a transcript row scrolls in: the nearest ancestor that declares |
| src/client/entry.js | 299 | anchorEntry | Put one transcript row at the top of its scrollport, within the box's |
| src/client/entry.js | 326 | settleEntryScroll | Let the shell treat the placement as a finished reading move. |
| src/client/errors.js | 18 | archiveFailureText | A reason from whatever the host rejected an archive with. |
| src/client/errors.js | 36 | failureText | A short reason from whatever the host rejected with: a remote failure |
| src/client/errors.js | 49 | refusal | A refusal this plugin can explain on its own, so the notice carries |
| src/client/focus.js | 62 | composerRoot | The message box: the rich-text editor root the shell puts the caret into. |
| src/client/focus.js | 79 | rememberComposer | Remember the element a focus landed on. It is the fallback for a host |
| src/client/focus.js | 96 | isComposerEditor | True when an element is a rich-text editor, i.e. the message box — and |
| src/client/focus.js | 112 | noteFocusRequest | Mark that the user just asked for the keyboard themselves, so the focus |
| src/client/focus.js | 131 | clearFocusRequest | Drop a request the user has just superseded by doing something else. |
| src/client/focus.js | 146 | isActivating | True for a control a bare Space activates by itself. Such a control keeps |
| src/client/focus.js | 159 | focusComposer | Put the keyboard in the message box: what the focus key is for. |
| src/client/focus.js | 184 | composerIsEmpty | True when the message box holds nothing the user put there. |
| src/client/focus.js | 207 | leaveEmptyComposer | The focus key pressed again, inside the box it put the caret in: hand the |
| src/client/focus.js | 235 | inComposer | True when a keystroke was aimed at the message box. |
| src/client/focus.js | 258 | menuOpen | True while a suggestion menu is waiting to be confirmed. |
| src/client/focus.js | 283 | doubleEnterSends | True when this Enter is the second half of a double-Enter send. |
| src/client/focus.js | 313 | sendFromComposer | Send the draft by handing the host the key it already sends with. |
| src/client/focus.js | 364 | handBackAfterSend | Give the keyboard back to the page after a send, without waiting for a |
| src/client/focus.js | 395 | breakLine | Turn a bare Enter into the host's own line break. |
| src/client/focus.js | 449 | onFocusIn | Keep the message box from taking the keyboard on its own. |
| src/client/focus.js | 475 | noteFocusReturn | Widen the licence to a focus arriving right after the window got the |
| src/client/focus.js | 487 | justReturned | Whether a focus arriving now is the tail of the window coming back. |
| src/client/keyboard.js | 48 | onSendKey | True when this keystroke is a send, and the keyboard should not stay in |
| src/client/keyboard.js | 68 | sendsMessage | True when this keystroke leaves the message box as a send, whether this |
| src/client/keyboard.js | 85 | onKeyDown | Capture-phase key handler. Runs before the app's own handlers so the |
| src/client/keyboard.js | 554 | onKeyUp | Any keyup ends the hold, so a dropped keyup cannot leave the view scrolling. |
| src/client/keyboard.js | 580 | onEscapeBlur | Escape leaves a focused composer, so the scroll keys come back. |
| src/client/keyboard.js | 605 | onPointerMove | Remember where the pointer is. |
| src/client/keyboard.js | 626 | forgetPointer | Forget the remembered pointer, so the focus and centre rules decide again. |
| src/client/keyboard.js | 631 | onUserScroll | The user took over with the wheel or a touch: abandon our animation. |
| src/client/keyboard.js | 650 | onFocusLoss | Losing the window or the tab must not leave a hold or a stale pointer |
| src/client/keyboard.js | 668 | onPointerDown | A press says where the keyboard should be: inside a text field it asks |
| src/client/keyboard.js | 693 | dismissOutsidePress | Put an open window away when the press landed beside it. |
| src/client/keyboard.js | 731 | pressMissesWindow | Whether a press landed outside an open window's card. |
| src/client/keyboard.js | 748 | pointInSelection | Whether one right press landed inside the words the reader selected. |
| src/client/keyboard.js | 783 | leaveBoardPage | Leave the board's page for the conversation it was opened from. |
| src/client/keyboard.js | 814 | onContextMenu | A right press on the conversation opens the task window, the same one `f` |
| src/client/model-picker.js | 119 | openNewSessionModelPick | Open the model window for the sheet's model row. |
| src/client/model-picker.js | 159 | openModelPick | One press of the model key: open the picker on the list of models the |
| src/client/model-picker.js | 338 | modelPickHint | The line under the picker: what it is showing, and what the keys do. |
| src/client/model-picker.js | 367 | renderModelPick | Repaint the picker's rows and footer from `MODELPICK.entries`. |
| src/client/model-picker.js | 390 | markedLevel | The level one row is currently marked with. |
| src/client/model-picker.js | 405 | confirmLevel | The level one confirm would submit. |
| src/client/model-picker.js | 428 | buildModelRow | One row of the picker: the model's name with the `current` tag in front of |
| src/client/model-picker.js | 483 | buildLevelCell | The levels of one model. |
| src/client/model-picker.js | 536 | levelClickHandler | The press handler for one level chip. |
| src/client/model-picker.js | 550 | keepModelPickVisible | Keep the selected row in sight when the list is longer than the card. |
| src/client/model-picker.js | 572 | openModelWindow | Mount the picker, with the selection already on the model in effect. |
| src/client/model-picker.js | 638 | closeModelPick | Unmount the picker and forget everything it was showing. |
| src/client/model-picker.js | 674 | moveModelPick | Move the picker's selection, wrapping at both ends. |
| src/client/model-picker.js | 702 | moveModelPickEntry | Put the selected model somewhere else in the list, and remember it there. |
| src/client/model-picker.js | 742 | reorderFavorites | Put an ordered list of pairs back into the configured one, in the new |
| src/client/model-picker.js | 770 | stepModelPickLevel | Step the level of the selected row, wrapping at both ends. |
| src/client/model-picker.js | 799 | confirmModelPick | Confirm the selected row: submit its model at its marked level, then take |
| src/client/model-picker.js | 870 | modelToast | The one-line notice after a switch, naming the level when the row has one. |
| src/client/model-picker.js | 892 | modelPickKeyDown | Route one keystroke to the open picker. |
| src/client/models.js | 7 | isCurrentEntry | Whether one catalog row is the model currently in effect. |
| src/client/models.js | 17 | sameModelSelection | Whether two selections name the same model at the same level. |
| src/client/models.js | 32 | rememberModelSelection | Remember one w-key choice as the default a new conversation starts on. |
| src/client/models.js | 48 | applyNewSessionDefault | Put one just-created conversation on the remembered default selection. |
| src/client/models.js | 80 | settleNewSessionDefault | Submit the remembered selection onto a conversation whose own selection |
| src/client/models.js | 110 | modelDirectories | The host's session model-selection service, when it publishes one. |
| src/client/models.js | 126 | effortLevels | The reasoning levels one model offers, in the order the composer's own |
| src/client/models.js | 150 | levelIndex | Where one level sits in the list. An explicit selection wins; without one |
| src/client/models.js | 171 | currentLevelId | The level in effect for one selection, read the way the composer's own |
| src/client/models.js | 195 | rowMarkedLevel | The level one picker row shows as marked, which is the level it would end |
| src/client/models.js | 215 | rowSubmitLevel | The level one picker row would submit if it were confirmed without the |
| src/client/models.js | 238 | cycleEffort | One press of the reasoning key: step the visible conversation's level one |
| src/client/models.js | 296 | queueEffort | Answer one press at once, and write the level it moved to once the presses |
| src/client/models.js | 357 | commitEffort | Write the level one conversation's burst ended on. |
| src/client/models.js | 389 | flushEffort | Write a level this key has already shown, now, because the message it was |
| src/client/models.js | 406 | offeredModels | The catalog as a lookup, one entry per `provider/model`. |
| src/client/models.js | 444 | modelEntries | The configured models the directory currently offers, in the order the |
| src/client/models.js | 456 | modelIndex | Where one model sits in the list; -1 when it is not one of them. |
| src/client/models.js | 473 | modelDirectoryOfCurrent | Resolve the model directory behind the conversation on screen. |
| src/client/models.js | 504 | readModelList | Read the list off one session directory. |
| src/client/models.js | 548 | readNewSessionModelList | The list the sheet's model row offers. |
| src/client/models.js | 573 | catalogNewSessionList | The sheet's rows read off the catalog alone, starting on the remembered |
| src/client/models.js | 608 | levelName | The readable name of one level of one model, or null when there is none. |
| src/client/models.js | 628 | switchModel | Read the catalog off one session directory and submit the model and level |
| src/client/models.js | 657 | catalogGroups | Whether one entry is the model the conversation is already on. |
| src/client/models.js | 695 | groupsOf | The provider groups out of one loaded catalog or directory snapshot. Both |
| src/client/preferences.js | 23 | defaults | Shipped defaults as a fresh object, derived from DEFAULTS so a new |
| src/client/preferences.js | 33 | copy | Current preferences as a fresh object. |
| src/client/preferences.js | 57 | isBindableKey | A single printable character, or one of `NAMED_KEYS`, is the only thing |
| src/client/preferences.js | 73 | normalizeKey | Normalise a bound key to its stored form: lower case for characters, |
| src/client/preferences.js | 89 | keyLabel | How a bound key reads in the settings box. A space is invisible in a box |
| src/client/preferences.js | 96 | clampNumber | Clamp a numeric preference to its accepted range. |
| src/client/preferences.js | 112 | sanitizeFavorites | The switchable models as a fresh list of `{provider, model}` pairs. |
| src/client/preferences.js | 136 | sanitizeNewSessionModel | The model selection a new conversation starts on, or null when none has |
| src/client/preferences.js | 149 | persist | Persist the current preferences; storage failures are not fatal. |
| src/client/preferences.js | 175 | announce | Notify the settings page that preferences changed. |
| src/client/preferences.js | 190 | applyPatch | Validate and apply one patch. Rejected patches leave preferences intact. |
| src/client/preferences.js | 271 | firstFree | The preferred key when it is free, else the first free letter. |
| src/client/preferences.js | 291 | repairKeys | Force each key group to be conflict-free. Groups are repaired back to |
| src/client/preferences.js | 370 | migrateArchiveSeat | Move the archive seat into place for a store written before it existed. |
| src/client/preferences.js | 398 | migrateImplementSeat | Move the pin seat aside for a store written before the implement window. |
| src/client/preferences.js | 412 | load | Read stored preferences over the defaults. |
| src/client/preferences.js | 464 | subscribe | Subscribe to preference changes. |
| src/client/recent-docs.js | 51 | parseDocAddress | The session and path a file address names, or null for anything this |
| src/client/recent-docs.js | 75 | splitDocPath | Split a document path into the name the row leads with and the directory |
| src/client/recent-docs.js | 88 | readRecentDocs | The stored documents, newest first. Malformed entries and duplicates are |
| src/client/recent-docs.js | 126 | writeRecentDocs | Persist the list; a full store keeps the in-memory window working. |
| src/client/recent-docs.js | 140 | bumpRecentDoc | Put one document at the top of the list. |
| src/client/recent-docs.js | 167 | trackRecentTabs | Fold one open-tab snapshot into the recent list. A tab that was not in the |
| src/client/recent-docs.js | 203 | mountedSessionId | The conversation currently on screen, as the sidebar service knows it. |
| src/client/recent-docs.js | 221 | followOpenTabs | Adopt one sidebar service's tab inventory and follow every later snapshot. |
| src/client/recent-docs.js | 224 | feed | if (!tabs) return null |
| src/client/recent-docs.js | 246 | watchRecentDocs | Start watching the host's open right-sidebar tabs. |
| src/client/recent-docs.js | 292 | stopRecentDocs | Stop watching and forget what the last snapshot held. |
| src/client/recent-docs.js | 316 | sidebarService | The right-sidebar face, or null when this host does not publish one. |
| src/client/recent-docs.js | 328 | filterRecentDocs | Filter the stored documents by a free-text query. Every whitespace-separated |
| src/client/recent-docs.js | 347 | recentWhen | A coarse relative time for a document row. |
| src/client/recent-docs.js | 358 | recentHint | The footer line: a notice when there is one, else the live key hints. |
| src/client/recent-docs.js | 367 | paintRecentFooter | Paint the footer in place. |
| src/client/recent-docs.js | 372 | buildFileIcon | A small drawn document glyph. |
| src/client/recent-docs.js | 409 | buildRecentRow | One document row. |
| src/client/recent-docs.js | 490 | renderRecent | Repaint the list, header count and footer from the query and store. |
| src/client/recent-docs.js | 543 | moveRecent | Move the selection, wrapping at both ends. |
| src/client/recent-docs.js | 555 | focusRecentSearch | Put the caret in the search field. |
| src/client/recent-docs.js | 562 | openSelectedRecent | Open the selected document in the host's right sidebar. |
| src/client/recent-docs.js | 588 | openRecentDocs | Open the recent-documents window over the page. |
| src/client/recent-docs.js | 722 | closeRecentDocs | Unmount the window and drop its state. |
| src/client/recent-docs.js | 748 | recentKeyDown | Route one keystroke to the open recent-documents window. |
| src/client/recent-docs.js | 781 | recentSnapshot | What the window shows, for the debug API and the behaviour suite. |
| src/client/requirements.js | 17 | nextId | A stable identity for one new point. |
| src/client/requirements.js | 27 | readStored | Read the stored points, keeping only what this build understands: a |
| src/client/requirements.js | 43 | sanitize | Filter one parsed store to the accepted points. |
| src/client/requirements.js | 79 | writeStored | Write the whole store back, dropping empty workspaces. |
| src/client/requirements.js | 97 | requirementsOf | One workspace's points, oldest first. |
| src/client/requirements.js | 118 | requirementCount | How many points one workspace keeps. |
| src/client/requirements.js | 128 | addRequirement | Record one point under a workspace. |
| src/client/requirements.js | 149 | updateRequirement | Rewrite one point in place, keeping its order and identity. |
| src/client/requirements.js | 185 | completeRequirements | Keep the picked points in the list and tie them to the conversation they |
| src/client/requirements.js | 212 | removeRequirements | Drop several points from one workspace. |
| src/client/requirements.js | 236 | removeRequirement | Drop one point from one workspace. |
| src/client/requirements.js | 248 | moveRequirement | Move one point from one workspace to another, keeping its order at the end |
| src/client/requirements.js | 290 | restoreRequirement | Put a removed point back where it stood, for one-step undo. |
| src/client/requirements.js | 322 | reopenRequirement | Take a finished point back to open, so it can be picked again. |
| src/client/runs.js | 41 | makeRunLedger | The ledger behind `RUNS`, and the only thing that touches it. |
| src/client/runs.js | 54 | persist | Write the ledger back, so the next page can pick it up where this one left it. |
| src/client/runs.js | 240 | noteDeliveries | Note the turn ends: a conversation this page watched run, no longer running. |
| src/client/runs.js | 266 | syncRuns | } |
| src/client/runs.js | 283 | watchRuns | Follow the status source for the life of the page, so a turn is stamped |
| src/client/runs.js | 306 | loadRunStamps | Read the stamps the previous page left behind, dropping the ones that are |
| src/client/runs.js | 314 | forgetRuns | Stop watching, and forget every stamp the watch had taken. |
| src/client/runs.js | 323 | runSince | The moment the turn in flight in one conversation was seen to start. |
| src/client/runs.js | 339 | elapsedText | How long a turn has been in flight, at minute resolution. |
| src/client/runs.js | 372 | attentionOf | Which attention block a conversation belongs to, or null for the plain |
| src/client/scroll.js | 42 | pickScroller | Choose the container to scroll. Deterministic order: whatever sits under |
| src/client/scroll.js | 66 | canMove | Whether the container still has room in the requested direction. |
| src/client/scroll.js | 78 | resolveTarget | Walk from the picked container up to the first one that can move. This is |
| src/client/scroll.js | 88 | reducedMotion | Honour the OS "reduce motion" preference. |
| src/client/scroll.js | 98 | suppressSmooth | Pin `scroll-behavior: auto` for the animated element. Without this, a |
| src/client/scroll.js | 107 | stopAnim | Stop the animation loop and restore anything it changed. |
| src/client/scroll.js | 124 | frame | One animation frame: ease `current` toward `target`, frame-rate |
| src/client/scroll.js | 150 | push | Queue a scroll step. Resolves (or reuses) the container, extends the |
| src/client/scroll.js | 177 | stopHold | Cancel the held-key auto-repeat. |
| src/client/scroll.js | 189 | tickHold | Auto-repeat tick: one more step, then schedule the next sooner. |
| src/client/scroll.js | 210 | startHold | Start a hold: one immediate step, then our own accelerating repeat. The |
| src/client/scroll.js | 227 | directionOf | Which direction a pressed key drives, if any. |
| src/client/session-actions.js | 21 | renameSession | Rename one conversation, the way the shell's own sidebar does it: retain |
| src/client/session-actions.js | 29 | finish | var settled = false |
| src/client/session-actions.js | 71 | archiveSession | Archive the selected conversation, through the host's own action. |
| src/client/session-actions.js | 79 | finish | var settled = false |
| src/client/session-actions.js | 111 | setSessionPinned | Pin or unpin one conversation through the host's workspace action. |
| src/client/session-actions.js | 120 | finish | var settled = false |
| src/client/session-actions.js | 150 | moveWorkspace | Move one workspace in the host's own workspace order. |
| src/client/session-actions.js | 158 | finish | var settled = false |
| src/client/sessions.js | 33 | serviceOf | One host service, however this context publishes it. These are read with |
| src/client/sessions.js | 56 | readSessionProjections | Ask the host to read one conversation's current projections without |
| src/client/sessions.js | 87 | taskServices | The session feed, the workspace registry, and the workspace navigator. |
| src/client/sessions.js | 117 | statusFor | The shell's unified status entry for one conversation, if it publishes one. |
| src/client/sessions.js | 137 | currentSession | The conversation on screen, as the shell's own shortcuts see it: the one |
| src/client/sessions.js | 168 | currentSessionRunning | True when the conversation on screen has a turn in flight. |
| src/client/sessions.js | 191 | entryRunning | Whether the conversation still has a turn in flight, or null while the |
| src/client/sessions.js | 212 | statusOf | What one conversation is doing right now, as a short label. |
| src/client/sessions.js | 256 | statusIsLive | True for the statuses that mean a turn is in flight: one that is running, |
| src/client/sessions.js | 286 | conversationPool | Every conversation worth offering, newest first. |
| src/client/sessions.js | 345 | sortByRecency | Sort rows by recency, newest first, with the id as a deterministic |
| src/client/sessions.js | 364 | hereIndex | Where the conversation on screen sits in a list, or 0 when it is not |
| src/client/sessions.js | 385 | folderIndex | Which folder each conversation lives in, as `{ label, path }` keyed by |
| src/client/sessions.js | 422 | folderById | One workspace, by the id the board files its goals under. |
| src/client/sessions.js | 449 | folderLabel | What a folder reads as on a row: the Workspace's own title, else the last |
| src/client/sessions.js | 463 | workspaceSnapshot | The host's workspace snapshot, or null when it is unavailable. |
| src/client/sessions.js | 477 | pinnedSessionIds | The conversations the host has pinned, in the host's own order. |
| src/client/sessions.js | 496 | orderLedger | Bumped whenever the ledger is written, so derived orders know when to rebuild. |
| src/client/sessions.js | 529 | persistOrderLedger | Write the order ledger back; a storage failure is not fatal. |
| src/client/sessions.js | 553 | fixedOrder | Put a workspace's current members into its fixed order. |
| src/client/sessions.js | 579 | orderWorkspaceRows | Order one workspace's rows: pinned conversations first in the host's pin |
| src/client/sessions.js | 616 | workspaceGroups | Group the pool by workspace in the host's workspace order, each workspace |
| src/client/settings-page.js | 45 | SendHintLine | The line that names the send key, contributed to the shell's own dock row |
| src/client/settings-page.js | 77 | sendKeyLabel | The modifier this machine's send accelerator lives on, named the way the |
| src/client/settings-page.js | 170 | makeTranslator | Translate through the locale seat when it is wired, else through the |
| src/client/settings-page.js | 186 | KeyRow | One rebindable key: focus the box, press the key you want. |
| src/client/settings-page.js | 226 | SliderRow | One numeric preference. |
| src/client/settings-page.js | 256 | ChoiceRow | A short set of mutually exclusive options, as a row of toggles. Used for |
| src/client/settings-page.js | 302 | ModelListGroup | The switchable models as one settings group: what is chosen, in the order |
| src/client/settings-page.js | 309 | reload | Read the catalog again: it is refilled as adapters and credentials change. |
| src/client/settings-page.js | 339 | reorder | Put one pair at a place in the list, or take it out of it. |
| src/client/settings-page.js | 347 | toggle | Append one pair, or drop whichever entry carries that key. |
| src/client/settings-page.js | 360 | action | One small square button: move an entry, or take it out. |
| src/client/settings-page.js | 495 | VimSection | The whole Settings → Vim scrolling page. |
| src/client/settings-page.js | 511 | set | Apply a patch and surface a rejection in the page. |
| src/client/settings-page.js | 517 | keyRow | One rebindable-key row, bound to its seat. |
| src/client/settings-page.js | 532 | sliderRow | One numeric row, bound to its seat. |
| src/client/settings-page.js | 557 | boolRow | One on/off row, bound to its seat. |
| src/client/settings-page.js | 583 | choiceRow | One row of mutually exclusive options, bound to its seat. Same shape as |
| src/client/settings-page.js | 750 | installSettings | Contribute the settings page and its vocabulary. Both contributions are |
| src/client/strings.js | 1120 | localeIsZh | Best-effort locale guess, used for the nav label and fallback strings. |
| src/client/strings.js | 1129 | paletteText | Built-in string for the task window; it is plugin chrome, not shell copy. |
| src/client/tags.js | 17 | nextTagId | A stable identity for one new tag. |
| src/client/tags.js | 23 | colorOr | A valid colour in the palette shape, else the fallback. |
| src/client/tags.js | 28 | defaultTags | The vocabulary a fresh store starts with. |
| src/client/tags.js | 41 | readStored | Read the stored vocabulary and assignments, keeping only what this build |
| src/client/tags.js | 58 | sanitizeAssignments | Keep only tag ids the vocabulary knows, dropping empty assignments. |
| src/client/tags.js | 80 | sanitize | Filter one parsed store to the accepted shape. |
| src/client/tags.js | 111 | writeStored | Write the whole store back, dropping empty assignment entries. |
| src/client/tags.js | 122 | keepAssigned | Drop empty entries from one assignment map. |
| src/client/tags.js | 133 | copyTag | A copy of one stored tag. |
| src/client/tags.js | 141 | tagsOf | The tag vocabulary, in its own order. |
| src/client/tags.js | 155 | createTag | Record one new tag. |
| src/client/tags.js | 182 | updateTag | Rewrite one tag's name and colour in place, keeping its identity and every |
| src/client/tags.js | 210 | removeTag | Drop one tag from the vocabulary and from every conversation and workspace. |
| src/client/tags.js | 245 | sessionTagIds | The tag ids one conversation carries, in tag vocabulary order. |
| src/client/tags.js | 263 | sessionTags | The tags one conversation carries. |
| src/client/tags.js | 281 | toggleSessionTag | Put one tag on a conversation, or take it off. |
| src/client/tags.js | 315 | setSessionTags | Replace one conversation's tags with a given set. |
| src/client/tags.js | 340 | workspaceTagIds | The tag ids one workspace carries, in tag vocabulary order. |
| src/client/tags.js | 358 | workspaceTags | The tags one workspace carries. |
| src/client/tags.js | 376 | toggleWorkspaceTag | Put one tag on a workspace, or take it off. |
| src/client/tags.js | 408 | allTagAssignments | Every conversation's tag assignments, for the debug surface. |
| src/client/task-window.js | 99 | requestTurns | Queue a turn count for every drawn row that does not have one yet. The |
| src/client/task-window.js | 109 | turnCountLanded | A count landed: the rows are stale, and the next queued slot may open. |
| src/client/task-window.js | 124 | scheduleTurnDrain | Open the next slot of turn-count peeks a beat later. |
| src/client/task-window.js | 144 | paintLandedTurns | Paint the turn counts that just landed, without rebuilding the list. |
| src/client/task-window.js | 164 | cancelPeeks | Drop every queued and in-flight turn read. |
| src/client/task-window.js | 1299 | sizePanel | Fit the panel to the configured size. |
| src/client/task-window.js | 1312 | placementMargin | How far the panel is held off the edge it is parked against. |
| src/client/task-window.js | 1324 | placePanel | Park the panel according to the configured position. The one place that |
| src/client/task-window.js | 1353 | tickClocks | Repaint the live chips, in place. |
| src/client/task-window.js | 1382 | clockDelay | Milliseconds until the next whole minute of the oldest clock given. |
| src/client/task-window.js | 1393 | startClock | Start the tick that keeps the clocks on screen honest. |
| src/client/task-window.js | 1404 | stopClock | Stop the tick: the window closed, or nothing on screen is running. |
| src/client/task-window.js | 1442 | donePulseAmount | How far into the beat `progress` (0..1) is, as a 0..1 swell. |
| src/client/task-window.js | 1456 | paintDonePulse | Paint the beat on every "just finished" chip on screen. |
| src/client/task-window.js | 1472 | tickDonePulse | One frame of the beat; schedules the next, or puts the chips back. |
| src/client/task-window.js | 1496 | startDonePulse | Start the beat, unless there is nothing to point at or the OS asked for |
| src/client/task-window.js | 1504 | stopDonePulse | Cancel the beat and put every chip it touched back. |
| src/client/task-window.js | 1519 | relativeTime | Coarse "how long ago" for a row. Deliberately four buckets, so a list |
| src/client/task-window.js | 1530 | paletteHint | Footer hint, rebuilt from the live bindings and the current depth. |
| src/client/task-window.js | 1605 | paletteHeadline | The one line above the list: what is on the reader's plate right now. |
| src/client/task-window.js | 1632 | firstOwedIndex | Where the selection opens: the first thing waiting on the reader, else |
| src/client/task-window.js | 1678 | paletteBlocks | Split the pool into the attention blocks and the browsing blocks. |
| src/client/task-window.js | 1755 | waitedSince | How long a conversation has been waiting on the reader, as a stamp. |
| src/client/task-window.js | 1774 | revealMore | Reveal one more batch of older conversations. |
| src/client/task-window.js | 1803 | workspaceVisibleRows | The rows one workspace shows: today's shown conversations plus the one on |
| src/client/task-window.js | 1821 | idSet | Build an id lookup set. |
| src/client/task-window.js | 1837 | rowInView | Whether one conversation belongs in the current view: restore shows the |
| src/client/task-window.js | 1849 | workspaceAttentionInfo | What a workspace heading says about the work inside it: waiting first, |
| src/client/task-window.js | 1868 | workspaceGroupOfRow | The movable workspace group a conversation belongs to, or null. |
| src/client/task-window.js | 1880 | readHiddenWorkspaces | Read the persisted workspace visibility filter. |
| src/client/task-window.js | 1912 | persistHiddenWorkspaces | Persist the workspace visibility filter. |
| src/client/task-window.js | 1921 | workspaceHidden | Whether one workspace group is hidden by the reader's filter. |
| src/client/task-window.js | 1949 | hiddenWorkspaceSnapshot | The snapshot a workspace hide remembers: every session it holds now, mapped |
| src/client/task-window.js | 1961 | hereIdNow | The id of the conversation currently on screen, or ''. |
| src/client/task-window.js | 1974 | rowSearchable | Whether search can reach one conversation: hidden rows and older history |
| src/client/task-window.js | 1987 | rowVisibleLegacy | Whether one row enters the recency fallback's pool: hidden rows leave, and |
| src/client/task-window.js | 1994 | hideSessionRow | Hide one conversation from the list until it has new content. |
| src/client/task-window.js | 2004 | touchSessionActivity | Record local activity on one conversation so it counts as today's content. |
| src/client/task-window.js | 2016 | refreshVisibilityPools | Rebuild the pool, the search pool and the workspace groups from the feed |
| src/client/task-window.js | 2047 | paletteQuery | The lower-cased search needle, or '' when the search box is empty. |
| src/client/task-window.js | 2052 | titleMatches | Whether a conversation's title matches the search needle. |
| src/client/task-window.js | 2057 | focusPaletteSearch | Move the caret into the search box. |
| src/client/task-window.js | 2064 | clearPaletteQuery | Clear the search text and restore the full list. |
| src/client/task-window.js | 2075 | refreshViewHoldingSelection | Rebuild the rows after a view-only change (search or filter), keeping the |
| src/client/task-window.js | 2095 | toggleWorkspaceFilter | Toggle one workspace between shown and hidden, and re-filter. |
| src/client/task-window.js | 2106 | configurableWorkspaces | The workspaces the configuration window lists, in their host order. |
| src/client/task-window.js | 2117 | configQuery | The lower-cased configuration search needle, or '' when empty. |
| src/client/task-window.js | 2122 | configMatchedWorkspaces | The configuration rows matching the current search, in host order. |
| src/client/task-window.js | 2137 | setConfigVisibility | Check or uncheck every workspace row the configuration window currently |
| src/client/task-window.js | 2160 | buildConfigMove | One bordered square button of the configuration window. |
| src/client/task-window.js | 2181 | renderConfig | Redraw the configuration window's workspace list. |
| src/client/task-window.js | 2243 | setConfigStatus | Put a transient sentence in the configuration window's status line. |
| src/client/task-window.js | 2248 | clearConfigDropMark | Clear the insertion marker drawn while a configuration row is dragged. |
| src/client/task-window.js | 2258 | markConfigDrop | Mark one configuration row as the place the dragged row will land. |
| src/client/task-window.js | 2281 | wireConfigDrag | Wire pointer drag reordering onto one configuration row. |
| src/client/task-window.js | 2333 | dropConfigWorkspace | Move a workspace to the position a drop picked, using one host call. |
| src/client/task-window.js | 2350 | openPaletteConfig | Open the separate configuration window over the task window. |
| src/client/task-window.js | 2505 | closePaletteConfig | Close the configuration window, leaving the task window open. |
| src/client/task-window.js | 2514 | closedRequirements | The needs popup's closed shape. |
| src/client/task-window.js | 2538 | requirementEditorRows | How many lines a needs field needs for what it holds. |
| src/client/task-window.js | 2558 | requirementEditorMeasured | Measure what a needs field's contents actually need vertically, or 0 when |
| src/client/task-window.js | 2578 | fitRequirementEditor | Size one needs field to its contents vertically, keeping its width. |
| src/client/task-window.js | 2596 | buildRequirementsPane | Build the needs pane of the implement window: the add field, the list and |
| src/client/task-window.js | 2719 | groupRequirements | Split the stored points into the two groups the popup shows: open points |
| src/client/task-window.js | 2730 | pendingRequirementCount | How many open points one workspace still has. |
| src/client/task-window.js | 2735 | renderRequirements | Paint the needs list, footer notice and start button from state. |
| src/client/task-window.js | 2840 | shortRequirementText | Trim a point's words to a short one-line form for the footer. |
| src/client/task-window.js | 2850 | buildRequirementSection | One group heading in the needs list. |
| src/client/task-window.js | 2866 | buildRequirementRow | One point's row in the needs popup. |
| src/client/task-window.js | 2997 | wireRequirementDrag | Wire the drag that carries one open point onto a workspace row in the rail. |
| src/client/task-window.js | 3018 | clearImplementDropMark | Clear the highlight drawn on the workspace row a drag hovers over. |
| src/client/task-window.js | 3028 | markImplementDrop | Highlight one workspace row as the place the dragged point will land. |
| src/client/task-window.js | 3045 | dropRequirementOnWorkspace | Move a dragged point into the workspace row it was dropped on. |
| src/client/task-window.js | 3067 | deleteRequirementRow | Drop one point and keep what it takes to put it back. |
| src/client/task-window.js | 3087 | undoRequirementRemoval | Put the last removed point back where it stood. |
| src/client/task-window.js | 3105 | moveRequirementActive | Move the popup's keyboard cursor through the displayed list. |
| src/client/task-window.js | 3121 | activeRequirement | The point the popup's keyboard cursor stands on, if any. |
| src/client/task-window.js | 3133 | requirementsKeyDown | Answer the popup's own navigation keys. |
| src/client/task-window.js | 3194 | buildRequirementEditorRow | One point's row while it is being edited: the growing field and the two |
| src/client/task-window.js | 3285 | beginRequirementEdit | Open the inline editor for one point. |
| src/client/task-window.js | 3302 | cancelRequirementEdit | Leave the inline editor without touching the stored point. |
| src/client/task-window.js | 3318 | commitRequirementEdit | Write the inline editor's words back to the stored point. |
| src/client/task-window.js | 3364 | toggleRequirementSelection | Tick or untick one point for the next new conversation. |
| src/client/task-window.js | 3379 | toggleRequirementSelectAll | Tick every open point of the current workspace, or clear them all when |
| src/client/task-window.js | 3402 | submitRequirementInput | Take the input's text as one new point. |
| src/client/task-window.js | 3427 | pickedRequirementItems | The open points ticked in the needs popup, in list order. |
| src/client/task-window.js | 3442 | startRequirementsSession | Open a new conversation in the workspace with the ticked points as its |
| src/client/task-window.js | 3519 | beginContinueRequirements | Ask where the ticked points should continue: a real workspace's existing |
| src/client/task-window.js | 3551 | requirementWorkspaces | The workspaces a need can be filed under: the inbox first, then workspaces in sidebar order. |
| src/client/task-window.js | 3566 | closedImplementPick | The implement window's closed shape. |
| src/client/task-window.js | 3574 | implementTargetWorkspaces | Real workspaces a conversation can be started in, in sidebar order. |
| src/client/task-window.js | 3585 | implementIsOpen | Whether the implement window is up. |
| src/client/task-window.js | 3595 | openImplementWindow | Open the implement window: the workspace rail on the left (the inbox |
| src/client/task-window.js | 3710 | closeImplementWindow | Close the implement window and its needs pane. |
| src/client/task-window.js | 3728 | buildImplementWorkspaceRow | One workspace row of the implement window's rail. |
| src/client/task-window.js | 3784 | renderImplementWindow | Paint the whole implement window: the rail and, beside it, the needs. |
| src/client/task-window.js | 3798 | implementTargetSessions | One workspace's conversations that a need can continue in, in the sidebar's |
| src/client/task-window.js | 3845 | buildImplementSessionRow | One conversation row of the rail while choosing where needs continue. |
| src/client/task-window.js | 3870 | renderImplementRail | Paint the rail: workspaces, or conversations while choosing a target. |
| src/client/task-window.js | 3900 | selectImplementWorkspace | Show one workspace's needs in the right pane, without leaving the window. |
| src/client/task-window.js | 3922 | moveImplementRail | Step the rail's highlight through the workspaces, stopping at both ends. |
| src/client/task-window.js | 3942 | enterImplementPick | Move the focus into the needs list of the workspace the rail points at. |
| src/client/task-window.js | 3954 | leaveImplementPick | Move the focus back to the workspace rail (left). |
| src/client/task-window.js | 3972 | focusImplementInput | Focus the add field, so typing writes into it. |
| src/client/task-window.js | 3983 | leaveImplementInput | Leave the add field for the workspace rail (Space on an empty field). |
| src/client/task-window.js | 3999 | chooseImplementWorkspace | Act on a workspace row: switch the needs pane to it, or (choosing a target |
| src/client/task-window.js | 4016 | enterImplementSessionTarget | Turn the rail into one workspace's conversations so the reader can pick |
| src/client/task-window.js | 4047 | chooseImplementSession | Continue the pending needs in one existing conversation: the ticked points |
| src/client/task-window.js | 4073 | moveImplementTarget | Step the target highlight through the real workspaces, stopping at both ends. |
| src/client/task-window.js | 4087 | handleImplementTargetKey | Answer keys while the window waits for the inbox needs' target workspace. |
| src/client/task-window.js | 4111 | cancelImplementTarget | Leave the target choice, back on the inbox needs as they were. |
| src/client/task-window.js | 4147 | startImplementFromInbox | Start a conversation for inbox needs in the workspace the reader picked. |
| src/client/task-window.js | 4212 | implementKeyDown | Answer the implement window's keys: the target choice's while it waits for |
| src/client/task-window.js | 4250 | closedTags | The tags popup's closed shape. |
| src/client/task-window.js | 4255 | nextTagColor | A colour not worn by any current tag, else the next one in the palette. |
| src/client/task-window.js | 4272 | openTagsWindow | Open the tags popup for one conversation or workspace, over the task window. |
| src/client/task-window.js | 4365 | closeTagsWindow | Close the tags popup, leaving the task window open. |
| src/client/task-window.js | 4374 | renderTags | Paint the tags popup from state. |
| src/client/task-window.js | 4397 | paintTagOption | Paint one picker chip to match whether its tag sits on the conversation. |
| src/client/task-window.js | 4408 | renderTagPicker | The picker: every tag as a chip that toggles on the conversation. |
| src/client/task-window.js | 4459 | buildColorSwatches | A row of colour dots; the picked one wears a light ring. |
| src/client/task-window.js | 4484 | buildTagCreate | The new-tag form: a name field, Add, and the colour picker. |
| src/client/task-window.js | 4539 | submitTagDraft | Take the new-tag form's name and colour as one new tag. |
| src/client/task-window.js | 4560 | renderTagManage | The manage view: rename, recolour or delete every tag. |
| src/client/task-window.js | 4580 | buildTagManageRow | One tag's row in the manage view. |
| src/client/task-window.js | 4606 | commit | var settled = false |
| src/client/task-window.js | 4683 | createSessionInPalette | Start a new conversation in the selected row's workspace (or the first |
| src/client/task-window.js | 4743 | forkSessionRow | Fork one conversation through the host, and leave the branch in the list. |
| src/client/task-window.js | 4799 | moveWorkspaceByKey | Move one workspace one place up or down through the host's own order. |
| src/client/task-window.js | 4828 | requestWorkspaceMove | Ask the host to place one workspace before another, keeping the window and |
| src/client/task-window.js | 4846 | workspaceErrorReason | A short reason from whatever the host rejected a workspace change with. |
| src/client/task-window.js | 4857 | requestWorkspaceAdd | Ask the host's directory picker for a folder and add it as a workspace. |
| src/client/task-window.js | 4894 | requestWorkspaceDelete | Delete one workspace through the host, once the reader confirmed it. |
| src/client/task-window.js | 4929 | paletteSections | The blocks to draw, in order, each with its header. |
| src/client/task-window.js | 4960 | keep | if (needle) { |
| src/client/task-window.js | 5031 | rebuildRows | Rebuild `rows` and `sections` from the two blocks. |
| src/client/task-window.js | 5061 | rowColumns | The row grid: the state chip, the name, and the metadata — tag, stage, |
| src/client/task-window.js | 5071 | nameColumnMax | The widest the conversation title track may grow before it ellipsises, |
| src/client/task-window.js | 5081 | columnOf | The grid column one cell belongs to, on this repaint. |
| src/client/task-window.js | 5091 | widestCell | The widest content width among one column's cells. |
| src/client/task-window.js | 5117 | fitColumns | Give every row the same tracks, sized to what is actually on screen. |
| src/client/task-window.js | 5145 | turnsColumnFloor | The narrowest the turn-count column may be. |
| src/client/task-window.js | 5166 | scheduleFit | Measure the columns again, on the next frame. |
| src/client/task-window.js | 5180 | cancelScheduledFit | Drop a column re-fit that was waiting for the next frame. |
| src/client/task-window.js | 5196 | buildRow | One list row. Clicking it switches, so the window is not keyboard-only. |
| src/client/task-window.js | 5401 | paintRowSelection | Put one row into the selected or resting look. |
| src/client/task-window.js | 5444 | buildRowAction | One small icon button in the row's action cell. The press is stopped so it |
| src/client/task-window.js | 5487 | buildRenameInput | The name box that replaces a row's title while it is being renamed. |
| src/client/task-window.js | 5523 | focusRename | Put the caret in the name box, with the whole name selected the first time |
| src/client/task-window.js | 5547 | beginRename | Start renaming the selected conversation. |
| src/client/task-window.js | 5556 | cancelRename | Drop the edit and repaint the row as it was. |
| src/client/task-window.js | 5570 | commitRename | Hand the typed name to the host. |
| src/client/task-window.js | 5606 | archiveSelected | Archive the selected row, with the footer saying what happened. |
| src/client/task-window.js | 5617 | archiveRow | Archive one conversation through the host, by id. |
| src/client/task-window.js | 5639 | togglePinSelected | Toggle the host pin on the selected row. |
| src/client/task-window.js | 5659 | setPaletteNotice | Say something in the footer. The next repaint restores the hint, so a |
| src/client/task-window.js | 5674 | resetPaintScratch | Put this repaint's measurements away, ready for the next one. |
| src/client/task-window.js | 5706 | rowTagSignature | One row's tags, flattened for the paint signature. |
| src/client/task-window.js | 5713 | paletteSignature | } |
| src/client/task-window.js | 5750 | paintRestoreButton | Paint the header's restore / back-to-today toggle from the visibility store. |
| src/client/task-window.js | 5768 | renderPalette | Repaint the list from `PALETTE.sections`; cheap enough at this size. |
| src/client/task-window.js | 5839 | moreReachable | Whether the "More" seat has anything left to give. |
| src/client/task-window.js | 5857 | buildSectionHeader | One block heading. It is not selectable and not a row: it names the block |
| src/client/task-window.js | 5992 | buildFolderIcon | The host sidebar's own closed-folder icon: the same 16px artwork, 1px |
| src/client/task-window.js | 6030 | buildWorkspaceTagButton | The workspace heading's tag control: the workspace's chips when it has |
| src/client/task-window.js | 6080 | scrollSelectionIntoView | Keep the cursor visible when the list is longer than the panel. |
| src/client/task-window.js | 6094 | moreHeadingNode | The "More" heading element currently on screen, or null. |
| src/client/task-window.js | 6120 | refreshPalette | Re-read both feeds, holding the selection on the same conversation and |
| src/client/task-window.js | 6180 | selectedRow | The conversation under the cursor, or null when the cursor is standing on |
| src/client/task-window.js | 6196 | moreSeatAt | Where the "More" seat stands in the row order, as a row index. |
| src/client/task-window.js | 6220 | moveSelection | Move the selection, wrapping at both ends. |
| src/client/task-window.js | 6263 | paintSelection | Move the highlight to wherever the cursor now stands, in place. |
| src/client/task-window.js | 6308 | activateSelection | Act on whatever the selection is standing on. |
| src/client/task-window.js | 6320 | openPalette | Mount the window and read the feed. Rolling state is torn down first: |
| src/client/task-window.js | 6561 | closePalette | Unmount the window and drop every feed subscription. |
| src/client/task-window.js | 6635 | paletteKeyDown | Route one keystroke to the open window. |
| src/client/time.js | 9 | dayOf | The local day a moment belongs to, as `YYYY-MM-DD`. |
| src/client/time.js | 18 | daysBetween | How many local days lie between two `YYYY-MM-DD` days. |
| src/client/time.js | 35 | startOfToday | Midnight today, in the reader's own zone. |
| src/client/toast.js | 39 | makeNotice | The transient line the plugin speaks in. |
| src/client/toast.js | 47 | hideNow | Take the notice off the page and drop the pending timer. |
| src/client/toast.js | 222 | showToast | Say one thing for a moment. A second press replaces the line and restarts |
| src/client/toast.js | 227 | hideToast | Take the notice down and drop the pending timer. |
| src/client/turns.js | 63 | makeTurnPeek | The ledger behind `TURNS`, and the only thing that touches it. |
| src/client/turns.js | 152 | makeSaidPeek | The ledger behind `SAID`, and the only thing that touches it. |
| src/client/turns.js | 230 | turnsOf | The turn count already peeked for a conversation, or null. |
| src/client/turns.js | 247 | watchProjection | Read one projection value for a conversation without opening a session. |
| src/client/turns.js | 252 | finish | var timer = null |
| src/client/turns.js | 298 | requestTurns | Queue a turn count for every loaded row that does not have one yet. |
| src/client/turns.js | 309 | drainPeeks | Start as many queued peeks as the concurrency budget allows. |
| src/client/turns.js | 326 | wantSaidFor | Ask what each conversation was last given, before its card is built. |
| src/client/turns.js | 344 | drainSaid | Start the asks the budget allows, and paint what lands. |
| src/client/turns.js | 365 | promptOf | The last words a conversation was given, out of its turn outline. |
| src/client/turns.js | 388 | peekSaid | Read one conversation's last prompt, and let go of it again. |
| src/client/turns.js | 408 | peekTurns | Read one session's `sessionStats.turns`, without opening the session. |
| src/client/turns.js | 422 | cancelPeeks | Drop every queued and in-flight peek; the window closed or unloaded. |
| src/client/visibility.js | 21 | dayKey | Local calendar day of a timestamp, as `YYYY-MM-DD`. |
| src/client/visibility.js | 29 | emptyVisibility | The empty store shape. |
| src/client/visibility.js | 37 | readVisibility | Read the persisted store; an unreadable store reads as empty. |
| src/client/visibility.js | 55 | writeVisibility | Persist the store; a storage failure is not fatal. |
| src/client/visibility.js | 69 | contentAtOf | The time a conversation last had content: host activity or a local touch. |
| src/client/visibility.js | 81 | visibilityHidden | Whether the reader hid this conversation and it has not moved since. |
| src/client/visibility.js | 92 | visibilityShown | Whether the conversation is in today's shown list. |
| src/client/visibility.js | 102 | prevIds | The ids the last day with content showed. |
| src/client/visibility.js | 112 | visibilityView | The list the window last showed: `today`, or the last content day |
| src/client/visibility.js | 122 | setVisibilityView | Remember which list the window shows, so reopening it lands there. |
| src/client/visibility.js | 140 | syncVisibility | Bring the store in step with the current day and feed. |
| src/client/visibility.js | 197 | hideInVisibility | Hide one conversation from today's list and from the restore snapshot. |
| src/client/visibility.js | 218 | touchVisibilityActivity | Record a local action on one conversation, so it counts as active today |
