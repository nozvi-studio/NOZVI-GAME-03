#!/bin/bash
# tools/qa/localeSweep.sh - I18N-R9 layout sweep: real DOM screens in every locale, screenshots + overflow report.
# Usage: bash tools/qa/localeSweep.sh <outDir> [width height] [locales...]
#   Needs a dev server on http://localhost:5186 (npx vite --port 5186 --strictPort). Never port 5173.
#   Per locale: home, chars, marble, settings, pause, death, results, loadout -> <outDir>/<locale>/<screen>.png
#   and <outDir>/<locale>/overflow.jsonl (one JSON array per screen: text elements wider / taller than their box or off screen).
set -u
OUT="$1"; W="${2:-360}"; H="${3:-640}"; shift 3 2>/dev/null || shift $#
LOCALES=("$@"); [ ${#LOCALES[@]} -eq 0 ] && LOCALES=(en vi de es fr id ja ko pt zh-Hans)
BASE="http://localhost:5186/?skipSplash=1"

OVER='(()=>{const out=[];const roots=document.querySelectorAll(".d4-screen, .d4-overlay, [class*=overlay], .mm-screen");const seen=new Set();for(const r of roots)for(const e of r.querySelectorAll("*")){if(seen.has(e))continue;seen.add(e);const txt=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join("").trim();if(!txt)continue;const cs=getComputedStyle(e);if(cs.display==="none"||cs.visibility==="hidden"||cs.opacity==="0")continue;const b=e.getBoundingClientRect();if(b.width<2||b.height<2||e.closest(".d4-sr-only"))continue;const wide=e.clientWidth>0&&e.scrollWidth>e.clientWidth+1;const tall=e.clientHeight>0&&e.scrollHeight>e.clientHeight+2;const off=b.left<-1||b.right>innerWidth+1;let clip=false;for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const pc=getComputedStyle(p);if(pc.overflow!=="visible"||pc.overflowX!=="visible"){const pb=p.getBoundingClientRect();if(b.left<pb.left-1||b.right>pb.right+1||b.top<pb.top-1||b.bottom>pb.bottom+1)clip=true;break}}if(wide||tall||off||clip)out.push({text:txt.slice(0,60),cls:String(e.className).slice(0,60),qa:e.dataset.qa||"",wide,tall,off,clip,sw:e.scrollWidth,cw:e.clientWidth,sh:e.scrollHeight,ch:e.clientHeight,font:cs.fontFamily.split(",")[0],size:cs.fontSize})}return out})()'
DEATH='new Promise(r=>{const t=Date.now();const f=()=>{const c=document.querySelector("[data-qa=death-continue]");if(c){r(true);return}if(Date.now()-t>30000){r(false);return}setTimeout(f,250)};f()})'
RESULT='new Promise(r=>{const t=Date.now();const f=()=>{const c=document.querySelector("[data-qa=death-continue]");if(c&&!/\d/.test(c.textContent)){c.click();r(true);return}if(Date.now()-t>40000){r(false);return}setTimeout(f,300)};f()})'

for L in "${LOCALES[@]}"; do
  D="$OUT/$L"; mkdir -p "$D"
  SAVE="{\"version\":6,\"data\":{\"bestScore\":240,\"bestLevel\":12,\"unlockedCheckpoints\":[6,11],\"carriedEnergy\":30,\"lastLoadout\":[\"slowmo\",\"tailSnip\"],\"coins\":1250,\"ownedSkins\":[\"snake\",\"ginger\",\"capy\"],\"equippedSkin\":\"snake\",\"marbles\":46,\"marbleUnlocked\":true,\"settings\":{\"musicVolume\":0,\"sfxVolume\":0,\"haptics\":true,\"dpad\":false,\"reducedMotion\":true,\"boardTheme\":null,\"language\":\"$L\"}}}"
  CL() { echo "eval:document.querySelector('[data-qa=$1]')?.click(); 1"; }
  node tools/qa/shot.mjs "size:$W,$H,2" "go:$BASE" wait:1500 "eval:localStorage.setItem('mango-snake.save', JSON.stringify($SAVE)); 1" "go:$BASE" wait:9000 \
    "shot:$D/home.png" "eval:$OVER" \
    "$(CL home-characters)" wait:3000 "shot:$D/chars.png" "eval:$OVER" "$(CL chars-back)" wait:1500 \
    "$(CL home-marble)" wait:4000 "shot:$D/marble.png" "eval:$OVER" "$(CL marble-back)" wait:1500 \
    "$(CL home-settings)" wait:2000 "shot:$D/settings.png" "eval:$OVER" "$(CL settings-back)" wait:1500 \
    "$(CL home-play)" wait:4500 "swipe:180,420,300,420" wait:250 "key:Escape" wait:900 "shot:$D/pause.png" "eval:$OVER" "$(CL pause-resume)" wait:4000 \
    "eval:$DEATH" wait:900 "shot:$D/death.png" "eval:$OVER" "eval:$RESULT" wait:3500 "shot:$D/results.png" "eval:$OVER" \
    "$(CL results-skills)" wait:3000 "shot:$D/loadout.png" "eval:$OVER" > "$D/steps.log" 2>&1
  grep -E '^\[' "$D/steps.log" > "$D/overflow.jsonl"
  echo "$L: $(wc -l < "$D/overflow.jsonl") screens measured, $(ls "$D"/*.png 2>/dev/null | wc -l) shots"
done
