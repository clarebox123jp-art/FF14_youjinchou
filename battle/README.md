# 幻想副本挑戰／戰鬥系統

由「小英雄大對抗」幻境迷宮的戰鬥系統改寫，給公會網站各種活動遊戲共用。

| 檔案 | 用途 |
|---|---|
| `config.js` | 所有公式和倍率。調平衡只改這裡 |
| `stats.js` | `derive(六維)`：換成攻擊、暴擊、命中、迴避、減傷、詠唱、移動、攻速、冷卻 |
| `engine.js` | 戰鬥引擎，不碰畫面。`createBattle({ map, party, foeLv, on })`，之後 `start(waves)`、每格 `step(dt)` |
| `air.js`、`airdraw.js` | 浮空：飛行、二段跳、升空的敵人、吹上天、彈簧、無重力；時間暫停的畫面 |
| `read.js` | 把會員寫的技能文字讀成動作（`readArt`），再寫回白話（`describe`） |
| `party.js` | 把職業、自創技能、六維組成上場單位（`build`） |
| `data/arts.js` | 102 位小英雄的招式（由原始碼取出） |
| `data/foes.js` | 敵人、練習關、地圖 |
| `data/jobs.js` | FF14 職業對應的攻擊方式、屬性 |
| `data/classes.js` | 51 個職業（不分稀有度）：分組、類型標籤、FF14 職業的預設對應、會員的指定預設職業（ASSIGN） |
| `data/sr.js` | 其中 13 位的招式（原本寫死在小英雄程式裡，手動改寫） |
| `class.js`、`class.css`、`classes.webp` | 轉職：讀寫大家選的職業、選單視窗、小圖。會員圖鑑可直接 import |
| `data/men.js` | 會員小人 |
| `play.js` | 操作、對戰迴圈、血條、技能按鈕、統計面板、看招式特效：幻想副本挑戰和練功場共用，**改戰鬥操作或畫面只改這裡，兩邊一起變** |
| `mouse.js` | 滑鼠左鍵攻擊、右鍵防禦，幻想副本挑戰和練功場共用 |
| `sig.js`、`data/sig.js`、`sigdraw.js` | 每個職業的專屬玩法和小藥童的草藥：規則、說明文字、畫面。數值在 `config.js` 的 `sig`、`herb`。`engine.js` 在各個時機呼叫 `sig.…`，職業代號是單位的 `u.sig`（上場資料的 `cls`）。守衛的長槍：普通攻擊擊退小型怪，距離是 `sig.spear`、多刺的距離是 `sig.spearReach` |
| `meter.js`、`meter.css` | 右上角的統計面板：傷害、治療、承傷、控場。數字來自 `engine.js` 記在每位會員身上的 `u.log` |
| `load.js`、`load.css` | 進關前的下載畫面（照小英雄幻境迷宮）：`await loadGame({ title, code, wait, stage })`，用法寫在檔頭 |
| `pack-list.js`、`pack-worker.js` | 下載畫面的檔案清單，和把下載好的檔案拿來用的背景程式。**改了 `fx/`、`snd/`、`foe/`、`map/` 的檔案就要重跑 `python3 battle/tools/pack.py battle`**，不然會員會看到舊的 |
| `arms.js`、`data/hands.js` | 小人手上的武器，跟著職業換。51 種武器的形狀、每個動作的角度在 `arms.js`；`hands.js` 是每一格左右手的位置（程式產生）。小人圖 768×576（每格 192，遊戲大小的兩倍），拿武器的攻擊圖是 `men/<代號>_w_<招式>.webp`。武器一律右手，盾、書左手；面向左是整張鏡像 |
| `view.js`、`sound.js`、`app.js` | 畫面、聲音、操作 |
| `cutin.js`、`data/eyes.js` | 極限爆發的左上角眼部特寫；`eyes.js` 是每張代表照片的眼睛位置，網站加新照片時補一行（`tools/eyegrid.py` 印出量尺圖） |
| `flora.js`、`data/flora.js`、`grass.js` | 地圖草木：隨風搖、走過撥開、站在樹石後面時半透明蓋住；`map/fl_*.webp` 和位置表由 `tools/flora.py` 從地圖切出來，換地圖後要重跑（多邊形寫在裡面），再跑 `tools/pack.py`。`grass.js` 是小英雄迷宮的草葉互動原檔 |
| `chant.js`、`fx/runes.webp` | 詠唱特效和蓄力圈（由小英雄的詠唱系統改寫）；讀條在腳底下（`bar`），唱滿才消失 |
| `skills.webp` | 51 個職業和 13 位浮空英雄的技能圖示（1152×1536，一列 12 格），一職一組三格（主動一、主動二、極限爆發），順序照 `data/classes.js`。原圖來自小英雄迷宮；被動在迷宮沒有圖，畫面用 ✨ |
| `fxplay.js`、`data/fx.js` | 每一招專屬特效的播放和對照表（301 招技能、174 招極限爆發） |
| `fsfx.js` | 全螢幕爆發的繪製器和配方，取自小英雄 |
| `fx/`、`snd/x/` | 特效圖（4 格一列的連續圖）和音效，用到才下載 |
| `data/sounds.js` | 每個職業普通攻擊的出手聲和打中聲 |
| `growth.js` | 接成長系統的等級和六維 |

- 練功場：`dojo.html`、`dojo.js`、`dojo.css`，由會員圖鑑個人頁的木樁人（`../members-dojo.js`）用視窗打開，網址帶 `?m=會員ID`。木樁種類、失血速度、位置在 `data/foes.js` 的 `post_…` 和 `POSTS`，圖在 `dojo/`（左格完好、右格壞掉），修復秒數是 `config.js` 的 `mend`，規則在 `engine.js` 的 `addPost`。
- 加敵人：圖放 `foe/<代號>.webp`（512×512，4×4 格，像素風：每格實際畫 64×64 再放大兩倍，腳底在第 123 列），在 `data/foes.js` 加一筆。
- 加會員：小人圖放 `men/`，在 `data/men.js` 加一行；作法和工具在專案檔 `site/pixel-q/`（`act.py`、`hands.py`、`compose.py`），手的位置和拿武器的攻擊圖一起產生。
- 加職業：`arms.js` 的 `ARMS` 加一筆武器。
- `fx_elements.js`、`lxsfx2.js` 直接取自小英雄，沒有修改。
- 蓄力：按住攻擊 `heavyShow` 秒後停在舉武器、拉弓的姿勢（`arms.js` 的 `windup`），移動速度乘 `heavyMove`（減半），隊友也一樣。
- 重擊：近戰掃開自己周圍一圈並擊退（`heavyArea`、`heavyPush`；大塊頭只退四成，頭目不退），遠程和魔法直線貫穿路徑上的敵人（`heavyReach`）。
- 重擊、完整詠唱：倍率和秒數在 `config.js`（`heavy…`、`chant…`）。詠唱基礎 2、4、6 秒（會長訂的），智力和加速合計最多縮短到 `chantLeast`（一半）。操作的一方每格給 `b.input.atk`（有沒有按住攻擊）和 `b.input.hold`（按住的技能欄位，沒有就 `null`）；`b.press.active1()` 等照舊。招式的 `chant` 是 1～3 級，0 不能詠唱。事件多了 `charged`、`heavy`、`chantDone`、`castEnd`。
- 手感（取自小英雄迷宮，數值都在 `config.js`）：完美防禦反擊（`counterMul`）、完美閃避（`dodgeTime`）、屬性相剋（`beats`、`elUp`、`elDown`，只算會員打敵人）、耐力（`sta…`，只有自己操作的人會扣）。慢動作由畫面決定：每格把時間乘上 `view.pace(dt)`。事件多了 `counter`、`dodge`、`tired`，`hit` 多了 `adv`（1 剋、-1 被剋）。
- 動作音效照小英雄迷宮（`sound.js` 的 `FILES`、`VOL`、`CUE`、`SKILL`）：跳、走路、舉盾、擋下、完美防禦、翻滾、完美閃避、重擊、蓄滿、詠唱、爆發、受傷、爆擊、打倒、復活、BOSS 登場和大招、按鈕。幻想副本挑戰和練功場共用。
- 龍王的龍息只放一聲自己屬性的聲音（`dragondraw.js` 的 `BREATH`），落地的拳擊聲不放。很長的檔案要淡出，不然會蓋住後面的招式：吼叫 1.9 秒（`sound.js` 的 `CUT`）、招牌技的地震 1.6 秒。檢查用 `tools/dksnd.cjs`。
- 音樂：小怪戰 `mz_b1`～`mz_b5` 輪流、BOSS `mz_boss`／`mz_boss2`、血剩 35% `mz_rage`、勝敗 `mz_win`／`mz_lose`，曲目對照在 `app.js` 的 `TUNES`、`BOSS`。
- 組隊難度：`config.js` 的 `team`。兩人以上才生效：敵人 HP 和攻擊隨人數增加、菁英（`foes.js` 關卡代號後面的 `*`）、`smash` 重擊點名、`raid` 全隊衝擊、坦克減傷和代擋、治療提早補血。調完用 `tools/party.mjs 關卡 場數 等級` 看各種隊伍的勝率；目標是純輸出三人約四到八成、有坦有補接近全勝，一個人的數字不能變。
- 治療、護盾、強化、救人的特效一律放在真正受益的人身上：`engine.js` 用 `buff`、`aid` 事件說這招幫到誰，`view.js` 的 `helped` 收集起來，`fxplay.js` 照名單放（`a1`、`s` 不再固定放在施放者身上）；只有整個畫面的爆發，每個受益者另外補一個通用的。
- 技能冷卻是圓餅遮罩加秒數（`play.js` 的 `pie`、battle.css 的 `.cd`）；極限爆發的能量照舊由下往上。
- 全體招式的特效：原作把四個複製畫在同一張圖，這裡用 `tools/split.py` 拆成單一個（`fx/<名稱>_1`，中間的主圖是 `_c`），`fxplay.js` 的 `onEach` 對每個目標各放一個，目標移動時跟著走。加新的全體招式圖要先拆開再放。
- 最低等級是 LV.5（`config.js` 的 `MIN_LV`、`BASE`）；敵人的 HP、攻擊、減傷、迴避公式從 LV.5 起算，LV.5 還沒配點也打得過。

## 浮空、技能效果照迷宮（使用者 2026-12-27）
- 全部職業的範圍、射程、持續時間照小英雄幻境迷宮的原設定，不簡化；官網之後改過的（陰陽師、小藥童、凡人、偵探、詠唱秒數、龍王強度）以官網為準。座標和迷宮是 1:1。
- 秒數：招式的 1 回合是 10 秒、控場 1.5 秒、無敵 3 秒（`round`、`control`、`inv`）。敵人放的狀態、元素反應、BOSS 中的控場用本站原本的秒數（`old`、engine.js 的 `secsOld`），龍王的強弱才不會變。會員自己寫的技能照寫的秒數，沒寫就用原本的。
- 範圍寫在招式的 `rad`（範圍圈，畫多大就打多大）、`rng`（射程）、`me`（以自己為中心）。沒寫的由 `data/classes.js` 的 `area()` 補迷宮的共通值；照迷宮改寫的招式在同檔的 `FIX`。
- `air.js` 規則、`airdraw.js` 畫面、數值 `config.js` 的 `air`：敵人升空（會飛的小怪、鹿角菁英、九尾貓）、空中落雷、累積 10 下擊落；會員飛行、二段跳、俯衝斬、天狗風、機關彈簧、重力反轉、無重力漂浮。近戰會員打不到天上的敵人，近戰敵人也打不到在飛的會員。怪物不畫拍動的翅膀（迷宮已經拿掉）。
- 浮空招式：`data/classes.js` 的 `FLYERS`，13 位會飛、二段跳、放彈簧的英雄。只能一格一格套用，不能轉職；裝了他們的被動才會飛。加人時 `skills.webp` 也要照順序加三格，並改 `class.js` 的 `skillIcon`。
- 時間暫停：`engine.js` 的 `halt`。`b.time` 不走，只有施放的人和他的飛行物會動；BOSS 被打掉 15% HP 就掙脫。電腦隊友改用原本的範圍暈眩（招式的 `solo`、`cdSolo`）。
- 動作清單新增：`O` 耐力、`I` 最大 HP 的幾成、`J` 時間暫停、`L` 舉起來丟、`F` 無重力；對象 `pick` 是自己或滑鼠指的隊友。
- 測試 `sky.mjs`（專案檔 `site/battle/tools/`）。

## 召喚獸
- 種類、大小、顏色在 data/pets.js，圖在 pet/（4×4，每格 96，從小英雄迷宮 muzha-test/img/summons 搬來，用到才下載），規則 pets.js，畫面 petdraw.js。
- 本體跟在召喚者旁邊，效果由 engine.js 計算並給全隊：朱雀受傷補血、青龍普攻追加、四聖降臨的玄武減傷和白虎加攻。身上有效果的隊友旁邊會繞著小式神。
- 招式要叫出召喚獸：ops 的 P（定時攻擊）加 pet: "代號"，或加一個 ["V", "代號", { sec: 秒數 }]。會員自己寫的技能有「召喚」就自動挑一隻（petOf）。
- 陰陽師（使用者 2026-12-27）：朱雀、青龍冷卻 15 秒（30 秒 × cdMul）、在場 15 秒，各算各的可以輪流；四聖在場也是 15 秒；登場傷害 25%、四聖 15%×4、青龍追加 5%、普攻 ×0.3（config.js 的 basic）。目標是每秒傷害約為純輸出職業平均的一半：role.mjs 量到 19.7，純輸出 18 職業平均 38.0；補血不動。招式的 cd 欄可以直接指定冷卻秒數，不寫就是 c × 3.5，兩者都再乘 cdMul。

- 神偷的被動「順手」（使用者 2026-12-27）：普攻 25% 機率奪取敵人一個有利狀態，時間從頭算，身上只留一個偷來的，再偷到就換掉舊的（換掉時還原自己原本放的）。菁英的狂暴（發作後）、迅捷、再生、護盾也能偷，算 2 回合，每隻一次；分裂和龍王的結界不能偷。規則在 engine.js 的 `loot`，測試 tools/loot.mjs。BOSS（含龍王、BOSS 木樁）沒有有利狀態時，改偷 10% 攻擊力 20 秒（config.js 的 loot）：BOSS 傷害 -10%、自己攻擊 +10%，不疊加。一般小怪身上沒有東西可偷。
- 神偷的「盜取」偷打中的敵人 1 個，「俠盜飛梭」偷全畫面敵人各 1 個。偷來的合計最多 3 個（config.js 的 loot.max），其中被動偷的只留 1 個，超過就丟最舊的；同一種只算一個。

## 節奏
- 極限爆發的能量（滿 10 是 100%）：造成傷害、受到傷害各 +0.5%，各自每秒最多一次；每秒自動回 1%（config.js 的 energyHit、energyHurt、energyGap、energySec）。完美防禦、打倒敵人和招式給的能量照舊。龍王的能量另外算（dragon.energy）。
- 所有技能（職業的、自己寫的）的基礎冷卻 ×0.5（config.js 的 cdMul），速度屬性再往下減；專屬玩法和龍王的冷卻不變。
- 會員每 5 秒自動恢復最大 HP 的 5%、最大 MP 的 10%（config.js 的 regen），怪物和龍王沒有。
- 跳起來也能普攻，重擊要站在地上。
- 一般跳躍的高度是原本的一半（`config.js` 的 `jumpLow`），太空人維持原高度；停在空中的時間、閃避判定（`hopZ`）、飛行、二段跳、彈簧的高度都不變。

## 八隻龍王
- 照小英雄迷宮的 muzha-test/dragon8.js 改寫。資料 data/dragons.js、規則 dragon.js、畫面 dragondraw.js 和 dragonfx.js、數值 config.js 的 dragon。
- 圖和音樂在 dk8/，選了那一隻才下載，不列入 pack-list.js。圖由 tools/dragonpx.py 縮成像素風。
- 每隻九種共同招式加一個招牌技；七個部位各有耐久，破壞後封住對應的招式並讓牠倒地；血剩 75% 叫手下，能量滿或血剩一半放招牌技。
- 走路列由 tools/dragonwalk.py 重做（原圖只抬同一隻腳）：左右腳交替，第 0、3 格落地；重跑 dragonpx.py 之後一定要再跑一次。落腳的聲音是 sound.js 的 giantStep（即時合成），由 dragondraw.js 的 steps 觸發。
- 關卡代號就是 dk_<龍>，關卡、地圖由 data/foes.js 自動加入。
- 強度測試：RAW=1 node tools/party.mjs dk_fire 3 5（沒點數的 LV.5）。一個人挑戰時 HP 八成、攻擊七成二。

### 玩家操作龍王（1 對 4）
- `createBattle({ role: "dragon", party: 四個人 })`：b.me 是龍王，party 全由電腦操作。`dragon.js` 的 `press`（按鍵出招）、`drive`（移動）、`aimAt`（滑鼠瞄準）和電腦龍王共用同一套招式。
- 每個單位各自決定誰操作：`u.ai` 是電腦；人操作的看 `u.input`（沒有就看 `b.input`），按鍵用 `b.act(u, 按鍵)`。連線對戰也用這個。
- 按鍵和說明在 `data/dragons.js` 的 `DRAGON_KEYS`、`SIG_HOW`，數值在 `config.js` 的 `dragon.play`。倒下的人不會自己站起來，要靠隊友急救或復活招式，超過 `late` 秒後雙方傷害慢慢提高。
- 教學面板 `lesson.js`（小天使、任務清單）龍王練習和技能教學共用；按鍵的叫法一律從 `keyname.js` 拿。
- 練習關是 `dragonlesson.js`（`b.drill`：still 對手不動、不會倒下、冷卻變短）。
- 勝率模擬 `RAW=1 node tools/vs.mjs 場數 等級`，整套流程測試 `tools/dragonplay.cjs dk_fire`。

### 連線對戰（online.js、sync.js、dmath.js）
- 上場上限 8 位勇者＋2 隻龍王（使用者 2026-12-27），另外最多 10 位觀戰候補。座位 d、e 是龍王，s0～s7 是勇者；d、s0～s3 一定上場（沒人坐就是電腦），其他五個空著就不上場，房主可以加電腦。
- 候補：沒坐下的人照 players/<uid>/q 排隊（0 是只觀戰）。上場的人退出時由房主這台派第一位接手：等人時改座位（refill），對戰中在格子裡寫「座位@uid」（compose → handOver），接手的人操作原本那個角色。按退出馬上換人，斷線等 20 秒（AWAY）。房主按「離開這一場」會把房主交給還在場上的人。
- 兩隻龍王的強弱：每隻照「勇者數 ÷ 龍王數」調 HP 和攻擊力，超過 4 人時多的每位算 `dragon.play.crowd` 人份。勝率模擬是專案檔 site/battle/tools/vs2.mjs（場數 勇者數 龍數）。
- 開戰前的準備確認（使用者 2026-12-27）：左邊透明背景的視窗，全員確認後關掉，畫面中間大數字倒數 5 秒，結束才能動作。規則在 `ready.js`，畫面在 `readybox.js`，單人副本、當龍王、連線都有；龍王練習、技能教學、練功場沒有。
  - 電腦操作的自動算已確認，觀戰候補不用確認。單人沒有時限。
  - 連線時「確認」是格子裡的一個按鍵（`sync.js` 的 `ready`），每台收到同一格才算，不用改資料庫規則。不會卡住：最多等 30 秒（`WAIT`）就自動倒數；斷線的人改由電腦操作，不用等；確認前換人接手，接手的人要重新確認。
  - 測試程式用 `?test` 會跳過單人的準備確認，要測它用 `?test=ready`；連線一律要按。測試：tools/ready1.cjs（單人）、rules/readynet.cjs（模擬器上四台）。
- 登記、連線沿用 `../draw/net.js`（`openNet("battle")`）和 `../calendar/member.js`；資料在即時資料庫的 battle/…，結構寫在 online.js 檔頭。網址加 `?demo` 是試玩版，開兩個分頁可以對玩。
- 做法是「大家算同一場」：只傳按鍵，不傳位置和血量。房主每 0.05 秒把所有人的按鍵包成一格寫進資料庫，每台電腦照同一個亂數種子和同樣的格子自己算。
- 因此 engine.js、air.js、sig.js、pets.js、dragon.js 裡**不能用 Math.random、內建 Math 的三角函數和次方**（各瀏覽器小數不同），亂數要用 createBattle 傳進來的 rng，數學用 dmath.js（已用 `DMath as Math` 引入）；也不能讀畫面、時間或「誰是自己」（b.me）來決定結果。改完跑 `node tools/sync.mjs`，要 0 場不一致。
- 重新整理或中途進來：從第一格快轉重算。房主離線 4 秒後由最早進來的人接手包格子。各台每隔一段時間比對一次戰況，不一樣就自動重算。
- 房間裡的「邀請朋友」是 online.js 的 inviteText()，貼到 Discord 用；連結的預覽卡是 index.html 的 og 標籤和 preview.jpg。
- 離線、按「離開這一場」的人由電腦代打，回來後接回。
- 資料庫規則由專案檔 site/battle/rules/gen.mjs 產生（含你畫我猜的部分，要一起發布）。測試在同資料夾：battle.test.mjs（規則）、net.cjs（模擬器上三台對戰）、net8.cjs（六台：兩隻龍王、候補接手、房主退出、斷線）；tools/online.cjs 是試玩版流程。

## 新版特效（fx20.js、fx20/）
- fx20/ 是小英雄迷宮 fx1220_*.js、fx1223_herofx.js、el9.js 的原樣複製（只拿掉 area.js 預先下載三張圖那一行），用 `<script>` 先載入，index.html 和 dojo.html 都要有。
- fx20.js 換算座標（迷宮尺寸是這裡兩倍）並決定何時畫：預警、浮字、打擊、範圍、狀態、九尾貓和巨木靈招式（view.js 的 bossFx）、開場白（data/lines.js）。跑不到 30 格時會自動降畫質。
- 爆發一次一個：config.js 的 burstHold、burstGap；engine.js 的 b.burstT、b.line（排隊的人）。玩家排隊優先，BOSS 等英雄放完。測試 tools/burst.mjs。
- BOSS 大招特寫在 cutin.js 的 cutBoss，FACE 是臉在動作表上的位置。

## 聊天與自動發話（talk.js）
- 打字聊天、會員自動發話、電腦隊友說話。台詞和情境清單在 data/talk.js，加新會員時要補一行（含 half、nomp、ctrl）；用法和連線介面（send、hear、mine）寫在 talk.js 檔頭。
- 台詞只取自網站公開的介紹、對白、喜好和職能。自動發話是綠色泡泡加「自動」標籤，玩家打的字是白色泡泡，兩者不能混在一起。
- 會員自己改的對白：視窗和讀寫都在 `lines.js`（樣式 lines.css），從會員頁的編輯視窗和這裡的角色卡打開。存 Firestore `memberTalk/<完整 ID>`，修改紀錄 `memberTalkLog`。改過的情境只說會員寫的，其他用預設。app.js 的 `ready()` 每次開打前重讀。
- 特別搭檔：data/talk.js 的 DUOS，兩人同場時互相喊話（一人說、另一人接）；其中一格被會員自己改過，那個情境就只說會員寫的。
- 加新情境要改三個地方：data/talk.js 的 ROLE.any、lines.js 的 SCENES、資料庫規則 memberTalk 的清單。
- 連線時 T.mine 要改成「自己，房主再加電腦補位的人」，不能替真人說話。

## 技能教學（練功場、幻想副本挑戰）
- `skilllesson.js`。開始前先列出玩家現在裝的四招，可以先換，確認後才開始。做法照小英雄幻境迷宮的「試玩訓練」，但步驟是照四招的動作清單（ops）產生，不是一個職業一份。
- 招式的種類和「什麼時候用」在 TYPES；51 個職業的專屬玩法在 SIGS。加職業時要在 SIGS 補一筆，沒補只會顯示說明。
- 教學中：HP 不會歸零、MP 和耐力自動補、冷卻最多 1.5 秒、敵人不會倒。需要受傷或倒下的隊友時會自動準備。
- 測試：專案檔 `site/battle/tools/teach.cjs`（機器人把每個職業走一遍，第二個參數是混搭幾格）、`teachpage.cjs`（版面）。

## 滑鼠瞄準
- `play.js` 的 `aiming` 把滑鼠指的位置放進 `input.aim`（`free: true`）；指到敵人或隊友的身體就換成他的位置。`engine.js` 的 `pointer`、`aim`、`run` 的 `at`、`P` 照這個位置算方向和範圍中心，特效用同一個點（`view.js` 的 `near`）。
- 只有用滑鼠時才這樣。按 J、U、I、O、T，用滑鼠按畫面上的按鈕、手機、手把，都維持自動瞄準或鎖定。電腦隊友不受影響。
- 連線時按住的招式代號加 4 代表用滑鼠瞄準（`sync.js`）。測試 `tools/mouse.mjs`。
- 小人大小是 `config.js` 的 `manSize`，射程和判定不跟著變。練功場的草木也由 `flora.js` 畫，重做：`python3 flora.py dojo`。
- 耐力條最大值是 `staMax`：耐力 5 是 100，每多 1 點加 `staVit`。恢復速度 `staGain` 跟著最大值一起變快，所以補滿的時間都一樣（約 8 秒）；速度屬性會再加快。

## 職能分數（使用者 2026-12-27）
- 「根據玩家的四個技能類型，系統給一個職能分數和圖式。大致分為 治療、坦克、輸出、輔助，最多可同時兩種並列。」
- `role.js`：`rolesOf(arts)` 照四招的 ops 算分，`roleTags(roles, 1)` 畫圖示（1 是小型）。`class.js` 的 `roleOf(名字, intro)` 直接用會員目前的四招。加新的 op 或被動時，`act()`、`gift()`、`good()` 也要補一行，沒補就不計分。
- 網站訂的：第二名有第一名的六成、而且至少 25 分才並列。只看招式，不看六維和等級；控場算輔助。不影響戰鬥，也不影響選單的職業篩選（那是 `data/classes.js` 的標籤）。

## 戰場光球（使用者 2026-12-27）
- 規則 `drops.js`，畫面 `dropdraw.js`，數值 `config.js` 的 `drop`。每 30 秒 HP、MP、耐力各一顆，隨機可站位置，落地後 10 秒消失，一顆只有最近的一個人吃到；倒下、被抓、在空中的人吃不到。
- 會員恢復 25% HP、50% MP、50% 耐力；龍王是減傷 25%（`dr`）10 秒、所有招式剩餘冷卻減半、移動和攻擊速度 +50%（`haste`）10 秒。龍王放招牌技會清掉狀態，但光球給的留著；神偷偷得走。
- 網站訂的：計時只在有真的敵人時跑（波次之間、木樁、教學、龍王練習、時間暫停都不跑）；一般怪物和其他 BOSS 不吃。電腦隊友 HP 低於 70%、MP 低於 50% 才去，讓最缺的人先吃，不碰耐力光球；電腦龍王空檔時會去搶附近的。
- 亂數用引擎的 `rng`，連線時每台一樣。測試 `tools/drops.mjs`。

## 急救倒下的隊友
- 規則在 `engine.js` 的 `rescue`、`rescueTick`，數值在 `config.js` 的 `rescue`：倒下的人旁邊 `r` 內按急救，站著不動 `t` 秒救起來，剩 `hp`，虛弱 `weak` 秒（傷害、治療、速度少 `cut`，受到的傷害多 `cut`）。移動、出手、被打到、被控制都會中斷。一隊一次只能救一個。用招式復活沒有虛弱。
- 倒下的人不會自己站起來。電腦隊友在附近沒有敵人時會去救（`safe`）。當龍王和連線對戰的勇者方也一樣。
- 操作：鍵盤 F、手機按鈕、手把預設 Xbox 的 B（PS 的 ○）。按鍵名 `rescue` 在 `sync.js` 的 `KEYS` 最後面，不要改順序。
- 八隻龍王的強度在 `config.js` 的 `dragon`（`soloHp`、`soloAtk`、`teamHp`、`teamAtk`），當龍王和連線對戰用 `dragon.play`，兩邊分開調。

## 搖桿（遊戲手把）
- `pad.js` 讀手把、組合鍵、自訂按鍵；`padmenu.js` 用手把操作選單和按鈕上的提示；`padset.js` 設定視窗。做法照小英雄幻境迷宮的 GPD。預設按鍵在 `pad.js` 的 ACTS（勇者、龍王各一組）。
- 新增動作：ACTS 加一筆、`keyname.js` 的 NAMES 加叫法、`play.js` 的 down／up 接得到就行。
- 鎖定對象（T、右類比）在 `play.js`，用對象的位置當 `input.aim` 傳給引擎，連線時才會每台一樣；引擎的 `locked` 找那個位置上的敵人。
- 沒有推到底 1 秒不會跑，畫面上的觸控搖桿也一樣（迷宮的規則）。
- 測試：`tools/pad.cjs ps|sw|xb`、`paddojo.cjs`（模擬手把）。

## 後來加的 13 位職業（2026-12-27）
- 使用者 2026-12-27：「官網職業移除稀有度設定」。不要出現 SR、SSR 等字樣或分類，數值也不依稀有度區分。
- 大刀勇士、海盜船長、操偶師、神槍手、炸彈客、飛鏢客、巫女、發明家、死靈法師、風術士、魔術師、駭客、小丑。名單、分組在 `data/classes.js` 的 `LIST` 最後四組，招式在 `data/arts.js`；巫女、飛鏢客在 `data/sr.js`。
- 專屬玩法的規則在 `sig2.js`（由 `sig.js` 轉呼叫），畫面在 `sig2draw.js`，數值在 `config.js` 的 `sig2`。數值、範圍照小英雄幻境迷宮（1 格＝42）。
- 和迷宮不同的：海盜船長「打倒小怪拿 2 枚幻境幣」改成 1 格能量（官網沒有幻境幣）；「遠程攻擊」只算射出來的東西和會魔法的小怪，龍王的近身招、龍息、大招不算；隨機強化的護盾照治療威力換算。
- 新的招式動作：`A` 隨機強化、`X` 星鏢（throw、sky、laser）；新的天賦：`boon` 祝禱、`darts` 七星鏢匣。從別的職業套用飛鏢招式的人沒有鏢匣，不看星鏢數量。
- 加職業要一起補的：`LIST`、`TAGS`、`classes.webp`、`skills.webp`（插在浮空英雄前面）、`class.js` 的列數和網址後面的版本號、`class.css` 的圖高、`data/sig.js`、`skilllesson.js` 的 SIGS、`arms.js` 的 ARMS、`data/sounds.js`。

## 有關聯的招式（2026-12-27）
- 使用者：「檢查是否有關係綁定的技能，如果有就要綁在一起設置」。清單和規則在 `data/bonds.js`，畫面在 `class.js`：套用其中一招就整組套用，換掉其中一招就整組換掉，標上「🔗 一組」。
- 四組：陰陽師（替身、朱雀、青龍）、飛鏢客（四招）、煉丹小藥童（藥童巧手、神農百寶囊）、魔劍姬（神魔滅殺、魔皇鬥氣）。
- 以前只套用一半的會員不改他的資料，在「目前的四招」顯示缺哪一招和「補齊整組」。專屬玩法要靠某一招的職業（武鬥家、刺客、暗法師、祭司等），換掉那一招會提醒。
- 新增職業或改招式後要重新檢查，並跑專案檔 `site/battle/tools/bonds.mjs`。

## 暫不開放的招式（2026-12-27）
- 使用者要求：不屬於 51 個職業的招式（`FLYERS` 13 位）先隱藏。只從選單、篩選和操作說明拿掉，資料、規則和圖示都留著；開關是 `class.js` 的 `AIR_OPEN`。
