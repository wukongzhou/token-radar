// Token Radar's model, radar-2: one snapshot of the protocol universe in, one ranked board out.
//
// The board ranks every protocol the snapshot can honestly call pre-token: it records no token
// (no market cap, no CoinGecko id, no symbol) and it is not a wrapped, staked or bridged product
// of a token that already trades. That is the house's own watchlist rule, applied to the whole
// snapshot instead of only the $50M floor: the watchlist is the floor, never the ceiling, and the
// board is the floor plus every protocol below it that passes the same test. Live-token protocols
// are kept apart and shown with the market's own values, never mixed into the ranked board.
//
// Implied value follows only from the snapshot's own figures, through four multipliers:
//
//   base     = tvl_usd x category_multiple          (what a dollar of TVL is worth in this business)
//   growth   = clamp(change_7d, -80, 150) per cent
//   growth   = 1 + (growth / 100) x 0.7 up, x 1.0 down (a falling TVL hurts more than a rising one helps)
//   maturity = 0.6 + 0.4 x (1 - e^(-age_days / 365)) (durability credit, most of it earned in year one)
//   chains   = 1 + 0.015 x min(chains - 1, 10)      (multi-chain reach, at most +15%)
//   implied  = max(1, round(base x growth x maturity x chains))
//
// The category multiple is the model's claim about fee capture: a venue that takes a cut of every
// trade (a DEX, a derivatives exchange, a prediction market) earns more per dollar of TVL than a
// lender earns on a spread, and a chain token is a claim on the whole economy built on the chain,
// so chains sit highest and pegged products lowest. The table is stated in full in the dashboard's
// model panel and in dashboard/model.js, which recomputes every row the page shows. No protocol
// name is ever special-cased: the same function scores every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the page recomputes them. */
export interface ModelConstants {
  growth_weight_up: number;
  growth_weight_down: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  chain_step: number;
  chain_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight_up: 0.7,
  growth_weight_down: 1.0,
  growth_floor: -80,
  growth_cap: 150,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 365,
  unknown_age_days: 365,
  chain_step: 0.015,
  chain_cap: 10,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-2';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/**
 * What one dollar of TVL is worth, by what the protocol does with it. A venue that takes a cut of
 * every trade earns more per dollar locked than a lender earns on a spread; a curator or allocator
 * earns a fee on the capital it routes; a chain token is a claim on the whole economy built on the
 * chain, so chains sit highest; a pegged product earns only a thin spread, so it sits lowest.
 * The table is the model's own claim, stated in full in the dashboard's model panel.
 */
export const CATEGORY_MULTIPLE: Record<string, number> = {
  Chain: 0.45,
  Derivatives: 0.4,
  'Basis Trading': 0.4,
  'Interest Rate Derivatives': 0.4,
  'Options Vault': 0.4,
  Dexs: 0.38,
  'Prediction Market': 0.38,
  RWA: 0.32,
  'Risk Curators': 0.32,
  'Onchain Capital Allocator': 0.32,
  Payments: 0.3,
  'Crypto Card Issuer': 0.3,
  CeDeFi: 0.3,
  'OTC Marketplace': 0.3,
  Lending: 0.28,
  CDP: 0.28,
  'CDP Manager': 0.28,
  'Uncollateralized Lending': 0.28,
  'Collateral Markets': 0.28,
  Yield: 0.26,
  'Yield Aggregator': 0.26,
  'Liquidity Manager': 0.26,
  'Leveraged Farming': 0.26,
  Farm: 0.26,
  Insurance: 0.24,
  'Governance Incentives': 0.24,
  Indexes: 0.24,
  'Staking Pool': 0.22,
  Restaking: 0.22,
  'Stablecoin Wrapper': 0.2,
  'Dual-Token Stablecoin': 0.2,
  'Anchor BTC': 0.2,
  'Decentralized BTC': 0.2,
};

/** The multiple for a category, or the default for one the table does not name. */
export function categoryMultiple(category: string | null): number {
  if (category === null) return 0.25;
  return CATEGORY_MULTIPLE[category] ?? 0.25;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    chain_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  category_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  chain_multiplier: number;
  watchlist: boolean;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The four multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): { implied: number; categoryMult: number; growthPct: number; growthMult: number; maturityMult: number; chainMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * (growthPct >= 0 ? model.growth_weight_up : model.growth_weight_down);
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + model.maturity_range * (1 - Math.exp(-Math.max(ageForModel, 0) / model.maturity_days));
  const chainCount = protocol.chains.length;
  const chainMult = 1 + model.chain_step * Math.min(Math.max(chainCount - 1, 0), model.chain_cap);
  const categoryMult = categoryMultiple(protocol.category);
  const base = protocol.tvl_usd * categoryMult;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult * chainMult));
  return { implied, categoryMult, growthPct, growthMult, maturityMult, chainMult, age };
}

/** Categories the house's watchlist rule keeps off the list: a product of a token that trades. */
const EXCLUDED_CATEGORY = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** A name that begins with an exchange's name is that exchange's product, not its own protocol. */
const EXCHANGE_PREFIX = /^(Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

/** A name carrying a whole word wrapped, staked or staking is a wrapped or staked product. */
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Whether a protocol is one the board may rank: pre-token, and not a wrapped, staked or bridged
 * product of a token that already trades. This is the watchlist's own rule, word for word, applied
 * to the whole snapshot: a bridge by category or by name, a liquid-staking or restaked product, a
 * versioned pool, a wrapped or staked name, or an exchange's own product never ranks as a launch.
 */
export function isRankable(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (EXCLUDED_CATEGORY.has(p.category ?? '')) return false;
  if ((p.category ?? '').toLowerCase().includes('bridge')) return false;
  if (VERSIONED.test(p.name)) return false;
  if (WRAPPED_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIX.test(p.name)) return false;
  return true;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug it names, whether or not it passes the board's own test.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every other rankable pre-token protocol in the snapshot, whatever its TVL.
  // A chosen protocol stays chosen; the board is the whole honest universe, not a hand-picked top.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      category_multiple: s.categoryMult,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      chain_multiplier: round4(s.chainMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A cheap layer-2, where a transaction costs cents. */
const CHEAP_L2 = new Set([
  'Arbitrum', 'Optimism', 'Base', 'zkSync Era', 'Linea', 'Scroll', 'Blast', 'Mode', 'Unichain', 'Ink',
  'World Chain', 'Manta', 'Kroma', 'Taiko', 'Zora', 'Fraxtal', 'Soneium', 'Abstract', 'opBNB', 'BOB',
]);

/** A cheap layer-1, where a transaction costs well under a dollar. */
const CHEAP_L1 = new Set([
  'Polygon', 'Binance', 'Avalanche', 'Tron', 'Fantom', 'Celo', 'Gnosis', 'Cronos', 'Kava', 'Metis',
  'Moonbeam', 'Sei', 'Sui', 'Aptos', 'Near', 'Starknet', 'Injective', 'Osmosis', 'Cosmos', 'Cardano',
]);

/** What one transaction costs on a chain, in whole dollars: an estimate, never a quote. */
export function gasPerTx(chain: string): number {
  if (chain === 'Ethereum') return 5;
  if (chain === 'Solana') return 0.1;
  if (chain === 'Bitcoin') return 2;
  if (CHEAP_L2.has(chain)) return 0.1;
  if (CHEAP_L1.has(chain)) return 0.5;
  return 1;
}

/** The gas figure as the farm plan states it. */
function gasText(chain: string): string {
  const g = gasPerTx(chain);
  if (g <= 0.1) return 'under $0.10 of gas';
  if (g < 1) return `about $${g.toFixed(2)} of gas`;
  return `about $${g} of gas`;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis') || c.includes('options')) {
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge on ${chain}.`;
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized')) {
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  }
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('dex')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain') || c.includes('risk')) {
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  }
  if (c.includes('stable') || c.includes('anchor') || c.includes('decentralized btc')) {
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  }
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC to ${chain} through its official bridge and use two of its native apps.`;
  if (c.includes('payment') || c.includes('card')) return `Top up $${capital} through ${name} and spend it once.`;
  if (c.includes('otc')) return `Request one $${capital} quote on ${name} and compare it with the open market.`;
  if (c.includes('governance')) return `Deposit $${capital} into ${name} on ${chain} and vote in one proposal.`;
  if (c.includes('index')) return `Buy $${capital} of the ${name} index on ${chain} and hold it.`;
  if (c.includes('yield') || c.includes('farm') || c.includes('liquidity')) {
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  }
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The one action to repeat each week, by what the protocol does. */
function weeklyFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis') || c.includes('options')) {
    return 'Open and close one small hedge a week, keeping leverage under 2x.';
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized')) {
    return 'Borrow a small amount against your supply and repay it once a week.';
  }
  if (c.includes('prediction')) return 'Place one small market position a week.';
  if (c.includes('dex')) return 'Swap a small amount through the pool once a week.';
  if (c.includes('staking') || c.includes('restak')) return 'Check the staking rewards and restake or claim once a week.';
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain') || c.includes('risk')) {
    return "Check the vault's allocation and add or remove a small amount once a week.";
  }
  if (c.includes('stable') || c.includes('anchor') || c.includes('decentralized btc')) {
    return 'Mint or redeem a small amount of the stable asset once a week.';
  }
  if (c.includes('rwa')) return "Check the yield asset's accrual and add a small amount once a week.";
  if (c.includes('insurance')) return "Check the policy's coverage and expiry once a week.";
  if (c.includes('chain')) return 'Use one native app on the chain each week, such as a swap or a deposit.';
  if (c.includes('payment') || c.includes('card')) return 'Spend through the card or payment app once a week.';
  if (c.includes('otc')) return 'Request one quote a week and compare it with the market price.';
  if (c.includes('governance')) return 'Vote in one proposal or discussion each week.';
  if (c.includes('index')) return "Check the index's composition and add a small amount once a week.";
  if (c.includes('yield') || c.includes('farm') || c.includes('liquidity')) return 'Harvest or compound the yield once a week.';
  return 'Make one qualifying action each week, such as a deposit, a swap or a vote.';
}

/** The one risk to watch, by what the protocol does. */
function riskFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('basis') || c.includes('options')) {
    return 'Perpetuals can liquidate: keep leverage under 2x and never risk money you need back.';
  }
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral') || c.includes('uncollateralized')) {
    return 'A borrow can liquidate if collateral falls: keep the health factor above 2 and watch it weekly.';
  }
  if (c.includes('dex')) {
    return 'Liquidity pools lose to impermanent loss when prices move apart: size the position so a 20% move is affordable.';
  }
  if (c.includes('prediction')) return 'Prediction markets can resolve against you: never stake more than the position states.';
  if (c.includes('staking') || c.includes('restak')) return 'Staked assets can take days to unstake: check the lock-up before you stake.';
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain') || c.includes('risk')) {
    return "A curator's vault follows its strategy, not yours: read what it holds before you deposit.";
  }
  if (c.includes('stable') || c.includes('anchor') || c.includes('decentralized btc')) {
    return 'A stable asset can depeg: check what backs it and how redemptions work.';
  }
  if (c.includes('rwa')) return 'The yield asset tracks off-chain assets: read the custodian and redemption terms first.';
  if (c.includes('insurance')) return 'Cover pays only on its stated terms: read the exclusions before you buy.';
  if (c.includes('chain')) return "A new chain's apps are audited less often than old ones: use only the chain's own official apps.";
  if (c.includes('payment') || c.includes('card')) return 'Card and payment balances are custodial: keep only spending money there.';
  if (c.includes('otc')) return 'OTC quotes can hide a spread: compare every quote with the open market before you accept.';
  if (c.includes('governance')) return 'Governance votes are public and final: read the proposal before you vote.';
  if (c.includes('index')) return "An index follows its basket: check what it holds and its fee before you buy.";
  if (c.includes('yield') || c.includes('farm') || c.includes('liquidity')) {
    return 'Farmed yields fall as more capital arrives: the rate you see today is not the rate you keep.';
  }
  return 'Smart contracts can fail: never deposit more than you can afford to lose.';
}

/**
 * A protocol's farm plan: eight steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names. Gas is the model's estimate for the protocol's first chain, and the last step totals the
 * whole plan's cost so a reader can see the budget before starting.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasPerTx(chain);
  const weeks = Math.max(1, Math.ceil(hold / 7));
  const totalGas = Math.max(1, Math.ceil(gas + gas * weeks));
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and ${gasText(chain)} for the transaction`,
      time: '15 minutes to set up',
    },
    {
      text: weeklyFor(p),
      cost: `${gasText(chain)} a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: riskFor(p),
      cost: 'nothing but attention',
      time: '5 minutes a week',
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
    {
      text: `All in, the plan needs $${capital} of capital, about $${totalGas} of gas over ${weeks} weeks, and about 10 minutes a week. Gas is an estimate for ${chain}; fees move with congestion, so check before you transact.`,
      cost: `about $${totalGas} of gas in total`,
      time: `${weeks} weeks, about 10 minutes a week`,
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    category_multiple: row.model.category_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    chain_multiplier: row.model.chain_multiplier,
    watchlist: watchlist.has(row.slug),
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, new Set(snapshot.watchlist))),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
