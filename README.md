# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/wukongzhou/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/wukongzhou/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar (radar-2) ranks every protocol the snapshot can honestly call pre-token by the implied value of the token it may one day issue, and gives each one a farm plan with costs and times. The board covers all 40 watchlist protocols plus every other rankable pre-token protocol in the snapshot — 197 rows — scored by one function of the snapshot's own figures: TVL times a category multiple, times a growth multiplier, times a maturity multiplier, times a chain-reach multiplier. Live-token protocols are set aside with their market caps. The dashboard is a static page with no network: search, category and chain filters, a watchlist-only view, sortable columns, a fastest-growers strip, a per-protocol detail view that recomputes the row's arithmetic, and the full model with its category table.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=ybjw7avp&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
