# I18N-R11 / I3b independent back-translation check

Coverage: all 235 requested keys per language (2,115 comparisons); all selected keys and placeholder sets are present. Compared against tmp/i18n/en.json; only findings are printed.
Length flags use the requested thresholds, not observed clipping: placeholders = one digit; Latin = one width unit; full-width CJK = two. Dynamic names need runtime layout QA. Prose descriptions and cause sentences are excluded from length flags.
Grouped rows align entries in order. Length-only back-translations normalize equivalent wording. An unchanged suggested label is retained native wording: check/allow UI space rather than force an unnatural abbreviation. No catalogue edits were made.

## es
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| marble.reveal.allOwned | Todos los skins {rarity} conseguidos | All {rarity} skins obtained | Común/Raro are singular adjectives modifying plural skins. | Colección completa ({rarity}) |
| skill.shield.desc | Rompe el próximo obstáculo que choques · dura {s} s | Breaks the next obstacle you collide [direct object] | Missing preposition makes the collision clause ungrammatical. | Rompe el próximo obstáculo con el que choques · dura {s} s |
| banner.biome.5; banner.new.maze; skill.slowmo.name; skill.mangoRain.name; skill.reject.energy; banner.new.gate | Patio Trasero; Laberintos de setos desbloqueados; Cámara lenta; Lluvia de mangos; Necesitas {cost} de energía; Las puertas se abren y se cierran | Backyard; Hedge mazes unlocked; Slow-mo; Mango Rain; Need {cost} energy; Gates open and close | Length 1.62x, 1.65x, 1.71x, 1.60x, 1.69x, 1.65x (>1.5x). | Patio Trasero; Laberintos de setos desbloqueados; Cámara lenta; Lluvia de mangos; Falta energía: {cost}; Las puertas se abren y se cierran |
| loadout.go; home.exportLog; home.exportDone; banner.checkpoint; results.newBest; pause.quit | ¡Vamos!; Exportar registro; Registro copiado; ¡La próxima partida empieza en N{level}!; ¡Nuevo récord!; Salir de la partida | Let's go!; Export log; Log copied; Next run starts at L{level}!; New best!; Quit run | Length 2.33x, 1.70x, 1.60x, 1.55x, 1.56x, 2.38x (>1.5x). | ¡Ya!; Exportar log; Log copiado; ¡La próxima partida empieza en N{level}!; ¡Récord!; Salir |
| loadout.titleOne; results.nextRunAt; results.d4.newBest; results.skills; characters.buy; marble.push | Elige una habilidad; ¡La próxima partida empieza en N{level}!; ¡NUEVO RÉCORD!; Habilidades; COMPRAR {n}; EMPUJAR | Pick a skill; Next run starts at L{level}!; NEW BEST!; Skills; BUY {n}; PUSH | Length 1.58x, 1.55x, 1.56x, 1.83x, 1.80x, 1.75x (>1.5x). | Elige una habilidad; ¡La próxima partida empieza en N{level}!; ¡RÉCORD!; Habilidades; POR {n}; PULSA |
| marble.odds.title; marble.reveal.nice; bar.challenge.5; bar.challenge.25; bar.incoming.maze; bar.tip.skillNext | Probabilidades; ¡Genial!; ¡Lluvia de rocas!; ¡Caos de mascotas!; Laberinto a la vista; Habilidad nueva en la próxima | Odds; Nice!; Rock rain!; Pet chaos!; Maze incoming; New skill next run | Length 3.50x, 1.60x, 1.70x, 1.80x, 1.54x, 1.61x (>1.5x). | Probabilidades; ¡Bien!; ¡Lluvia de rocas!; ¡Caos de mascotas!; Viene laberinto; Habilidad al volver |
| bar.reject.energy; bar.new.maze; bar.new.shrink | Necesitas {cost} de energía; Laberintos de setos; ¡El tablero se encoge! | Need {cost} energy; Hedge mazes; Board shrinks! | Length 1.69x, 1.73x, 1.57x (>1.5x). | Falta energía: {cost}; Laberintos de setos; ¡Se encoge! |

## pt
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| skill.loadoutTitle | EQUIPAR | EQUIP | Action verb replaces the loadout heading. | HABILIDADES |
| marble.reveal.allOwned | Todas as skins {rarity} coletadas | All {rarity} skins collected | Comum/Rara are singular adjectives modifying plural skins. | Coleção completa ({rarity}) |
| bar.new.ice | O gelo te desliza | The ice slides you | Unnatural transitive use of deslizar. | Você desliza no gelo |
| banner.biome.6; banner.new.maze; skill.slowmo.name; skill.tailSnip.name; skill.reject.energy; loadout.title | Jardim da Tempestade; Labirintos de cerca-viva liberados; Câmera lenta; Corte de cauda; Precisa de {cost} de energia; Escolha 2 habilidades | Storm Garden; Hedge mazes unlocked; Slow-mo; Tail Snip; Need {cost} energy; Pick 2 skills | Length 1.67x, 1.70x, 1.71x, 1.56x, 1.77x, 1.62x (>1.5x). | Jardim da Tempestade; Labirintos de cerca-viva liberados; Câmera lenta; Corte de cauda; Energia: {cost}; Escolha 2 habilidades |
| loadout.go; home.exportLog; home.exportDone; pause.quit; loadout.titleOne; home.loadoutOne | Bora!; Exportar registro; Registro copiado; Sair da partida; Escolha uma habilidade; Escolha 1 habilidade | Let's go!; Export log; Log copied; Quit run; Pick a skill; Pick 1 skill | Length 1.67x, 1.70x, 1.60x, 1.88x, 1.83x, 1.67x (>1.5x). | Já!; Exportar log; Log copiado; Sair; Escolha uma habilidade; Escolha 1 habilidade |
| home.loadoutTwo; results.skills; characters.buy; characters.soon; marble.push; marble.odds.title | Escolha 2 habilidades; Habilidades; COMPRAR {n}; Em breve; EMPURRAR; Chances | Pick 2 skills; Skills; BUY {n}; Soon; PUSH; Odds | Length 1.62x, 1.83x, 1.80x, 2.00x, 2.00x, 1.75x (>1.5x). | Escolha 2 habilidades; Habilidades; POR {n}; Logo; APERTE; Chances |
| bar.challenge.5; bar.challenge.25; bar.reject.energy; bar.new.maze | Chuva de pedras!; Caos de bichinhos!; Precisa de {cost} de energia; Labirintos de cerca-viva | Rock rain!; Pet chaos!; Need {cost} energy; Hedge mazes | Length 1.60x, 1.80x, 1.77x, 2.18x (>1.5x). | Chuva de pedras!; Caos de bichinhos!; Energia: {cost}; Labirintos de cerca-viva |

## fr
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| skill.tailSnip.name | Coup de queue | Tail strike | A tail swipe/strike, not cutting the tail. | Coupe-queue |
| marble.reveal.allOwned | Tous les skins {rarity} collectés | All {rarity} skins collected | Commun/Rare are singular adjectives modifying plural skins. | Collection complète ({rarity}) |
| settings.haptics.sub | Vibre quand tu manges ou tu fonces dans un mur | Vibrates when you eat or crash into a wall | Narrows all crashes to walls. | Vibre quand tu manges ou heurtes un obstacle |
| bar.tip.skillNext | Nouvelle compétence bientôt | New skill soon | Loses the specific next-run timing. | Compétence à la prochaine partie |
| results.carryLabel; results.carryValue | Énergie sauvée; Énergie sauvée : {n} | Rescued energy; rescued energy: {n} | Sauvée suggests rescued; this is energy stored for another run. | Énergie stockée; Énergie stockée : {n} |
| banner.biome.4; banner.new.rottenRock; skill.mangoRain.name; banner.new.gate; loadout.title; home.exportLog | Collines Rocheuses; Les mangues pourries deviennent des rochers !; Pluie de mangues; Les portails s'ouvrent et se ferment; Choisis 2 compétences; Exporter le journal | Rocky Hills; Rotten mangoes turn to rock!; Mango Rain; Gates open and close; Pick 2 skills; Export log | Length 1.64x, 1.61x, 1.60x, 1.80x, 1.62x, 1.90x (>1.5x). | Collines Rocheuses; Les mangues pourries deviennent des rochers !; Pluie de mangues; Les portails s'ouvrent et se ferment; Choisis 2 compétences; Exporter log |
| banner.checkpoint; results.newBest; pause.quit; loadout.titleOne; home.loadoutOne; home.loadoutTwo | La prochaine partie commence à N{level} !; Nouveau record !; Quitter la partie; Choisis une compétence; Choisis 1 compétence; Choisis 2 compétences | Next run starts at L{level}!; New best!; Quit run; Pick a skill; Pick 1 skill; Pick 2 skills | Length 1.59x, 1.78x, 2.12x, 1.83x, 1.67x, 1.62x (>1.5x). | La prochaine partie commence à N{level} !; Record !; Quitter; Choisis une compétence; Choisis 1 compétence; Choisis 2 compétences |
| results.nextRunAt; results.home; results.d4.newBest; results.skills; banner.skillNew; banner.biomeTagline.4 | La prochaine partie commence à N{level} !; Accueil; NOUVEAU RECORD !; Compétences; Nouvelle compétence : {skill}; Les noix de coco roulent, les pointes surgissent. | Next run starts at L{level}!; Home; NEW BEST!; Skills; New skill: {skill}; Coconuts roll and spikes pop. | Length 1.59x, 1.75x, 1.78x, 1.83x, 1.92x, 1.69x (>1.5x). | La prochaine partie commence à N{level} !; Accueil; RECORD !; Compétences; Nouvelle compétence : {skill}; Les noix de coco roulent, les pointes surgissent. |
| characters.buy; characters.soon; marble.push; marble.odds.title; bar.challenge.5; bar.challenge.10 | ACHETER {n}; Bientôt; POUSSER; Probabilités; Pluie de rochers !; Champ de clôtures ! | BUY {n}; Soon; PUSH; Odds; Rock rain!; Fence field! | Length 1.80x, 1.75x, 1.75x, 3.00x, 1.80x, 1.58x (>1.5x). | POUR {n}; Bientôt; POUSSER; Chances; Pluie de rochers !; Champ de clôtures ! |
| bar.tip.stolen; bar.new.maze; bar.new.ice; bar.new.coconut; bar.new.spike; bar.new.bird | Un oiseau a volé une mangue !; Labyrinthes de haies; La glace te fait glisser; Noix de coco qui roulent !; Des pointes surgissent !; Un oiseau veut ta mangue ! | Bird stole a mango!; Hedge mazes; Ice slides you; Coconuts roll!; Spikes pop up!; Bird wants mango! | Length 1.53x, 1.82x, 1.71x, 1.86x, 1.71x, 1.53x (>1.5x). | Mangue volée !; Labyrinthes de haies; Ça glisse !; Noix de coco qui roulent !; Pointes !; Un oiseau veut ta mangue ! |

## de
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| banner.new.maze; skill.tailSnip.name; home.play; results.newBest; home.playBig; home.settings | Heckenlabyrinthe freigeschaltet; Schwanzschnitt; Spielen; Neuer Bestwert!; SPIELEN; Einstellungen | Hedge mazes unlocked; Tail Snip; Play; New best!; PLAY; Settings | Length 1.55x, 1.56x, 1.75x, 1.67x, 1.75x, 1.62x (>1.5x). | Heckenlabyrinthe freigeschaltet; Schwanzschnitt; Start; Rekord!; START; Optionen |
| settings.title; settings.dpad; settings.autosave; results.eatenLabel; results.d4.newBest; pause.settings | Einstellungen; Steuerkreuz auf dem Bildschirm; Änderungen werden automatisch gespeichert; GEFRESSEN; NEUER BESTWERT!; Einstellungen | Settings; On-screen D-pad; Changes save automatically; EATEN; NEW BEST!; Settings | Length 1.62x, 2.00x, 1.58x, 1.80x, 1.67x, 1.62x (>1.5x). | Optionen; Steuerkreuz; Wird automatisch gespeichert; GEFRESSEN; REKORD!; Optionen |
| characters.owned; characters.equip; characters.buy; marble.push; marble.odds.title; marble.odds.close | Im Besitz; AUSRÜSTEN; {n} KAUFEN; SCHIEBEN; Chancen; Schließen | In possession; EQUIP; BUY {n}; PUSH; Odds; Close | Length 1.80x, 1.80x, 1.60x, 2.00x, 1.75x, 1.80x (>1.5x). | Besitz; AUSRÜSTEN; {n} KAUFEN; DRÜCKEN; Chancen; Zu |
| marble.reveal.equip; marble.reveal.owned; bar.shrinks; bar.skillNew; bar.new.ice; bar.new.spike | Ausrüsten; IM BESITZ; Geschrumpft auf {n}; {skill} freigeschaltet!; Eis lässt dich rutschen; Stacheln schnellen hoch! | Equip; IN POSSESSION; Shrunk to {n}; {skill} unlocked!; Ice slides you; Spikes pop up! | Length 1.80x, 1.80x, 1.55x, 1.55x, 1.64x, 1.71x (>1.5x). | Ausrüsten; BESITZ; Nun {n} lang; {skill} neu!; Eis lässt dich rutschen; Stacheln hoch! |
| bar.new.npc; text.play | Haustiere auf Patrouille; Spielen | Pets on patrol; Play | Length 1.71x, 1.75x (>1.5x). | Tierpatrouille; Start |

## ja
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| banner.terrain; banner.freshStart; skill.tailSnip.name; skill.shield.name; skill.mangoRain.name; loadout.title | マップ: {name}; 新たなスタート!; テイルカット; シールド; マンゴーレイン; スキルを2つ選ぼう | Map: {name}; Fresh start!; Tail Snip; Shield; Mango Rain; Pick 2 skills | Length 1.50x, 1.25x, 1.33x, 1.33x, 1.40x, 1.31x (>1.2x). | 地図:{name}; 再出発!; 尾切り; 盾; マンゴー雨; スキル2つ選択 |
| loadout.back; loadout.slot1; loadout.slot2; home.play; home.carry; home.exportLog | もどる; スロット1; スロット2; プレイ; スタートエナジー: {e}; ログを書き出す | Back; Slot 1; Slot 2; Play; Starting energy: {e}; Export log | Length 1.50x, 1.50x, 1.50x, 1.50x, 1.27x, 1.40x (>1.2x). | 戻る; 枠1; 枠2; 開始; 初期エナジー:{e}; ログ出力 |
| home.exportDone; hud.nextCheckpointClear; hud.ramp; hud.chipShort; results.best; results.newBest | ログをコピーしました; 次のチェックポイント: Lv{level}クリア; ウォームアップ {n}; Lv{level}; ベスト {best}; ベスト更新! | Log copied; Next checkpoint: clear L{level}; Warming up {n}; L{level}; Best {best}; New best! | Length 2.00x, 1.24x, 1.33x, 1.50x, 1.33x, 1.22x (>1.2x). | コピー済み; 次のチェックポイント: Lv{level}クリア; 準備 {n}; L{level}; ベスト {best}; ベスト更新! |
| loadout.picked; home.best; home.playBig; home.loadoutOne; home.startAt; home.startEnergy | スロット{n}; ベスト {n}; プレイ; スキルを1つ選ぶ; Lv{level}からスタート; スタートエナジー {e} | Slot {n}; Best {n}; Play; Pick 1 skill; Start at L{level}; Starting energy {e} | Length 1.50x, 1.33x, 1.50x, 1.25x, 1.36x, 1.29x (>1.2x). | 枠{n}; ベスト {n}; 開始; スキル1つ選択; Lv{level}から; 初期エナジー {e} |
| home.bubble.first; home.status.nextClear; home.status.startsAt; settings.on; settings.off; settings.sound | いただきます!; 次のチェックポイント: Lv{level}クリア; Lv{level}からスタート; オン; オフ; サウンド | Let's eat!; Next checkpoint: clear L{level}; Starts at L{level}; On; Off; Sound | Length 1.30x, 1.24x, 1.25x, 2.00x, 1.33x, 1.60x (>1.2x). | 食べよう!; 次のチェックポイント: Lv{level}クリア; Lv{level}から; オン; オフ; 音 |
| results.eatenLabel; results.biomeLabel; results.nextCp; results.gameOver; results.home; results.d4.newBest | 食べた数; ステージ; Lv{level}; ゲームオーバー; ホーム; ベスト更新! | Number eaten; STAGE; L{level}; GAME OVER; Home; NEW BEST! | Length 1.60x, 1.60x, 1.50x, 1.56x, 1.50x, 1.22x (>1.2x). | 個数; 地域; L{level}; ゲームオーバー; 戻る; ベスト更新! |
| results.d4.gameOver; banner.biomeLabel; banner.checkpointSaved; banner.biomeTagline.4; characters.buy; marble.back | ゲームオーバー; ステージ {n}; チェックポイント保存; ココナッツが転がり、トゲが飛び出す。; {n}で購入; もどる | GAME OVER; STAGE {n}; Checkpoint saved; Coconuts roll and spikes pop.; BUY {n}; Back | Length 1.56x, 1.43x, 1.25x, 1.24x, 1.40x, 1.50x (>1.2x). | ゲームオーバー; 地域 {n}; チェックポイント保存; ココナッツが転がり、トゲが飛び出す。; 購入:{n}; 戻る |
| marble.push; marble.odds.mystery; marble.reveal.nice; marble.reveal.owned; bar.challenge.25; bar.terrain | プッシュ; ミステリースキン; やった!; 所持済み; ペット大騒ぎ!; マップ: {name} | PUSH; Mystery skin; Nice!; Already owned; Pet chaos!; Map: {name} | Length 2.00x, 1.33x, 1.40x, 1.60x, 1.30x, 1.50x (>1.2x). | 押す; 謎のスキン; よし!; 所持; ペット大騒ぎ!; 地図:{name} |
| bar.new.coconut; bar.new.npc; bar.new.bomb; text.play; text.resume; text.paused | ココナッツ転がる!; ペットがパトロール; ばくだん! +を避けて; プレイ; つづける; 一時停止 | Coconuts roll!; Pets on patrol; Bombs! Avoid +; Play; Resume; Paused | Length 1.21x, 1.29x, 1.36x, 1.50x, 1.33x, 1.33x (>1.2x). | ココナッツ転がる!; ペット巡回; 爆弾! +注意; 開始; 再開; 一時停止 |
| text.over; hud.skillSeconds | ゲームオーバー; {n}秒 | Game over; {n} seconds | Length 1.56x, 1.50x (>1.2x). | ゲームオーバー; {n}秒 |

## ko
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| bar.new.gate | 문이 열고 닫혀요 | The door opens [transitive] and closes | 열고 incorrectly makes the door the agent opening something. | 문이 열리고 닫혀요 |
| bar.new.mud | 진흙은 느려요 | Mud is slow | Assigns slowness to mud instead of saying it slows the snake. | 진흙에선 느려져요 |
| skill.reject.noTarget; loadout.go; home.play; home.exportLog; home.playBig; home.loadoutOne | 너무 짧아서 못 잘라요; 출발!; 플레이; 로그 내보내기; 플레이; 스킬 1개 고르기 | Too short to snip; Start!; Play; Export log; PLAY; Pick 1 skill | Length 1.24x, 1.67x, 1.50x, 1.30x, 1.50x, 1.25x (>1.2x). | 너무 짧아요; 출발!; 시작; 로그 출력; 시작; 스킬 1개 선택 |
| settings.on; settings.off; results.eatenLabel; countdown.go; characters.soon; marble.reveal.nice | 켜짐; 꺼짐; 먹은 수; 출발!; 준비 중; 좋아요! | On; Off; Number eaten; START!; In preparation; Nice! | Length 2.00x, 1.33x, 1.40x, 1.67x, 1.75x, 1.40x (>1.2x). | 켜짐; 꺼짐; 먹음; 출발!; 곧; 좋아! |
| marble.reveal.owned; bar.shrinks; bar.reject.noTarget; bar.new.ice; text.play; text.paused | 보유 중; {n}칸으로 줄었어요; 너무 짧아서 못 잘라요; 얼음은 미끄러워요; 플레이; 일시정지 | Owned; Shrunk to {n}; Too short to snip; Ice is slippery; Play; Paused | Length 1.40x, 1.45x, 1.24x, 1.21x, 1.50x, 1.33x (>1.2x). | 보유; {n}칸으로 축소; 너무 짧아요; 얼음은 미끄러워요; 시작; 일시정지 |
| hud.skillSeconds | {n}초 | {n} seconds | Length 1.50x (>1.2x). | {n}초 |

## zh-Hans
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| skill.shield.desc | 抵消下一次撞到的障碍 · 持续 {s} 秒 | Cancels the next obstacle collided with | Omits destruction of the obstacle; can imply only damage negation. | 撞碎下一个碰到的障碍 · 持续 {s} 秒 |
| banner.new.ice | 冰面!会一直滑到离开冰面为止。 | Ice! You keep sliding until you leave the ice | Omits straight movement, the restriction on steering. | 冰面!会一直直线滑行,直到离开冰面。 |
| loadout.go; loadout.locked; countdown.go; characters.soon; marble.reveal.nice; hud.skillSeconds | 出发!; 到 L{level} 解锁; 出发!; 敬请期待; 太棒了!; {n}秒 | Set off!; Reach L{level}; SET OFF!; Please look forward to it; Nice!; {n} seconds | Length 1.67x, 1.25x, 1.67x, 2.00x, 1.40x, 1.50x (>1.2x). | 出发!; L{level}解锁; 出发!; 敬请期待; 好!; {n}秒 |

## id
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| banner.new.rock; banner.new.fence; banner.new.terrain; banner.new.maze | Batu terbuka; Pagar terbuka; Tanah naik terbuka; Labirin semak terbuka | Open rock; open fence; open rising ground; open hedge maze | Literal terbuka is unnatural for hazards becoming available; fence can sound physically open. | Batu mulai muncul; Pagar mulai muncul; Tanah mulai naik; Labirin semak mulai muncul |
| banner.new.bird | Ada burung mau mangamu! | A bird wants your manga | Mangamu drops a g from mangga (mango). | Ada burung mau manggamu! |
| bar.tip.skillNext | Skill baru nanti | New skill later | Loses next-run timing. | Skill baru di putaran berikutnya |
| countdown.ramp | Kecepatan naik selama {n} mangga | Speed rises during {n} mangoes | Selama treats a mango count as a duration without an eating action. | Makin cepat saat makan {n} mangga |
| banner.biome.5; skill.slowmo.name; skill.reject.noTarget; loadout.back; hud.wait.touch; settings.on | Halaman Belakang; Gerak Lambat; Terlalu pendek untuk dipotong; Kembali; Geser untuk mengarahkan!; Nyala | Backyard; Slow-mo; Too short to snip; Back; Swipe to steer!; Lit/on | Length 2.00x, 1.71x, 1.71x, 1.75x, 1.60x, 2.50x (>1.5x). | Halaman Belakang; Gerak Lambat; Terlalu pendek; Balik; Geser untuk belok!; Nyala |
| results.nextCpClear; results.home; characters.owned; marble.back; marble.odds.title; marble.reveal.owned | Selesaikan L{level}; Beranda; Dimiliki; Kembali; Peluang; DIMILIKI | Clear L{level}; Home; Owned; Back; Odds; OWNED | Length 1.62x, 1.75x, 1.60x, 1.75x, 1.75x, 1.60x (>1.5x). | Lulus L{level}; Menu; Punya; Balik; Peluang; PUNYA |
| settings.language.auto | Otomatis (perangkat) | Auto (device) | Length 1.54x (>1.5x). | Auto (perangkat) |

## vi
Verdict: needs fixes
| key | current | back-translation | problem | suggested fix |
| --- | --- | --- | --- | --- |
| bar.tip.orb | Cầu = nhiên liệu kỹ năng! | Sphere/bridge = skill fuel | Bare cầu is ambiguous and unnatural for the energy pickup. | Cầu năng lượng = nhiên liệu kỹ năng! |
| skill.slowmo.desc | Rắn chậm lại {s} giây · đồng hồ vẫn chạy thật | Snake slows {s} seconds; clock still runs for real | Chạy thật is not natural wording for timers keeping real time. | Rắn chậm lại {s} giây · bộ đếm vẫn theo thời gian thực |
| loadout.go; loadout.back; results.best; skill.ready; home.best; settings.sound | Đi nào!; Quay lại; Cao nhất {best}; Sẵn sàng; Cao nhất {n}; Âm thanh | Go!; Back; Best {best}; Ready; Best {n}; Sound | Length 2.33x, 2.00x, 1.67x, 1.60x, 1.67x, 1.60x (>1.5x). | Đi!; Về; Kỷ lục {best}; Sẵn sàng; Kỷ lục {n}; Âm thanh |
| settings.dpad; results.home; hud.quotaMax; characters.equip; marble.back; marble.reveal.equip | Nút mũi tên trên màn hình; Trang chủ; Tối đa; TRANG BỊ; Quay lại; Trang bị | On-screen D-pad; Home; Max; EQUIP; Back; Equip | Length 1.67x, 2.25x, 2.00x, 1.60x, 2.00x, 1.60x (>1.5x). | Phím mũi tên; Về; Max; TRANG BỊ; Về; Trang bị |
| bar.challenge.25; bar.new.fence; skill.loadoutTitle | Thú cưng náo loạn!; Hàng rào phía trước; CHỌN KỸ NĂNG | Pet chaos!; Fences ahead; CHOOSE SKILLS | Length 1.80x, 1.58x, 1.71x (>1.5x). | Thú náo loạn!; Sắp có rào; KỸ NĂNG |

