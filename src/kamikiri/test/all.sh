#!/bin/bash
# 手元の検査を、1つずつ順に回す。 bash all.sh 結果を置く新しい場所 検査の名前…    消す物は何もない(前の結果とまざらないように、場所は毎回新しくする)
cd "$(dirname "$0")" || exit 1; O=$1; shift; mkdir -p "$O"; export U=${U:-http://127.0.0.1:4391}
run(){ n=$1; shift; s=$(date +%s); timeout ${T:-420} "$@" > "$O/$n.txt" 2>&1; c=$?; ng=$(grep -c "^×\|^NG\|PAGEERROR\|とまった" "$O/$n.txt"); echo "$n 終了$c NG$ng $(($(date +%s)-s))秒 | $(tail -1 "$O/$n.txt" | cut -c1-120)" >> "$O/_まとめ.txt"; }
for t in "$@"; do case $t in
 smoke) run smoke_pc node smoke.js pc; run smoke_sp node smoke.js sp;;
 monkey) run monkey node monkey.js; run monkey_race node monkey.js race; run monkey_modes node monkey.js modes;;
 smoke2) run smoke2_pc node smoke2.js pc; run smoke2_sp node smoke2.js sp;;
 title) S=360x640,1280x720 T=900 run title_a node title.js; S=390x780,800x370 T=900 run title_b node title.js; S=412x915,720x820 T=900 run title_c node title.js;;
 vscoop) for p in 1 2 3; do PART=$p run vscoop$p node vscoop.js; done;;
 *) run "$t" node "$t.js";; esac; done; echo おわり >> "$O/_まとめ.txt"
