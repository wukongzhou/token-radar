// Token Radar's model, radar-2, as the page runs it. This file is the same arithmetic
// lib/model.ts runs on the server: the page recomputes every row from the snapshot figures and
// checks the number board.json carries, so the page's code and the board's data are visibly the
// same model. No network, no framework, no name ever special-cased.
//
//   base     = tvl_usd x category_multiple          (what a dollar of TVL is worth here)
//   growth   = clamp(change_7d, -80, 150) per cent
//   growth   = 1 + (growth / 100) x 0.7 up, x 1.0 down
//   maturity = 0.6 + 0.4 x (1 - e^(-age_days / 365))
//   chains   = 1 + 0.015 x min(chains - 1, 10)
//   implied  = max(1, round(base x growth x maturity x chains))
//
// The category multiple is the model's claim about fee capture: a venue that takes a cut of every
// trade (a DEX, a derivatives exchange, a prediction market) earns more per dollar of TVL than a
// lender earns on a spread; a curator earns a fee on the capital it routes; a chain token is a
// claim on the whole economy built on the chain, so chains sit highest and pegged products lowest.
(function (global) {
  'use strict';

  var CATEGORY_MULTIPLE = {
    'Chain': 0.45,
    'Derivatives': 0.4,
    'Basis Trading': 0.4,
    'Interest Rate Derivatives': 0.4,
    'Options Vault': 0.4,
    'Dexs': 0.38,
    'Prediction Market': 0.38,
    'RWA': 0.32,
    'Risk Curators': 0.32,
    'Onchain Capital Allocator': 0.32,
    'Payments': 0.3,
    'Crypto Card Issuer': 0.3,
    'CeDeFi': 0.3,
    'OTC Marketplace': 0.3,
    'Lending': 0.28,
    'CDP': 0.28,
    'CDP Manager': 0.28,
    'Uncollateralized Lending': 0.28,
    'Collateral Markets': 0.28,
    'Yield': 0.26,
    'Yield Aggregator': 0.26,
    'Liquidity Manager': 0.26,
    'Leveraged Farming': 0.26,
    'Farm': 0.26,
    'Insurance': 0.24,
    'Governance Incentives': 0.24,
    'Indexes': 0.24,
    'Staking Pool': 0.22,
    'Restaking': 0.22,
    'Stablecoin Wrapper': 0.2,
    'Dual-Token Stablecoin': 0.2,
    'Anchor BTC': 0.2,
    'Decentralized BTC': 0.2
  };

  function categoryMultiple(category) {
    if (category === null || category === undefined) return 0.25;
    var v = CATEGORY_MULTIPLE[category];
    return v === undefined ? 0.25 : v;
  }

  function ageDays(asOf, listedAt) {
    if (listedAt === null || listedAt === undefined) return null;
    var a = Date.parse(asOf + 'T00:00:00Z');
    var b = Date.parse(listedAt + 'T00:00:00Z');
    if (!isFinite(a) || !isFinite(b)) return null;
    return Math.max(0, Math.floor((a - b) / 86400000));
  }

  // The four multipliers and the implied value one protocol gets. `p` is a row of the snapshot's
  // own figures; `model` is the constants data.js carries; nothing else enters the number.
  function impliedValue(p, asOf, model) {
    var age = ageDays(asOf, p.listed_at);
    var rawGrowth = (typeof p.change_7d === 'number' && isFinite(p.change_7d)) ? p.change_7d : 0;
    var growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
    var growthMult = 1 + (growthPct / 100) * (growthPct >= 0 ? model.growth_weight_up : model.growth_weight_down);
    var ageForModel = (age === null || age === undefined) ? model.unknown_age_days : age;
    var maturityMult = model.maturity_floor + model.maturity_range * (1 - Math.exp(-Math.max(ageForModel, 0) / model.maturity_days));
    var chainCount = (p.chains && p.chains.length) || 0;
    var chainMult = 1 + model.chain_step * Math.min(Math.max(chainCount - 1, 0), model.chain_cap);
    var categoryMult = categoryMultiple(p.category);
    var base = p.tvl_usd * categoryMult;
    var implied = Math.max(1, Math.round(base * growthMult * maturityMult * chainMult));
    return { implied: implied, categoryMult: categoryMult, growthPct: growthPct, growthMult: growthMult, maturityMult: maturityMult, chainMult: chainMult, age: age };
  }

  function chainOf(p) { return (p.chains && p.chains.length > 0) ? p.chains[0] : 'its main chain'; }

  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }

  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }

  var CHEAP_L2 = {
    'Arbitrum': 1, 'Optimism': 1, 'Base': 1, 'zkSync Era': 1, 'Linea': 1, 'Scroll': 1, 'Blast': 1,
    'Mode': 1, 'Unichain': 1, 'Ink': 1, 'World Chain': 1, 'Manta': 1, 'Kroma': 1, 'Taiko': 1,
    'Zora': 1, 'Fraxtal': 1, 'Soneium': 1, 'Abstract': 1, 'opBNB': 1, 'BOB': 1
  };
  var CHEAP_L1 = {
    'Polygon': 1, 'Binance': 1, 'Avalanche': 1, 'Tron': 1, 'Fantom': 1, 'Celo': 1, 'Gnosis': 1,
    'Cronos': 1, 'Kava': 1, 'Metis': 1, 'Moonbeam': 1, 'Sei': 1, 'Sui': 1, 'Aptos': 1, 'Near': 1,
    'Starknet': 1, 'Injective': 1, 'Osmosis': 1, 'Cosmos': 1, 'Cardano': 1
  };

  // What one transaction costs on a chain, in whole dollars: an estimate, never a quote.
  function gasPerTx(chain) {
    if (chain === 'Ethereum') return 5;
    if (chain === 'Solana') return 0.1;
    if (chain === 'Bitcoin') return 2;
    if (CHEAP_L2[chain]) return 0.1;
    if (CHEAP_L1[chain]) return 0.5;
    return 1;
  }

  function gasText(chain) {
    var g = gasPerTx(chain);
    if (g <= 0.1) return 'under $0.10 of gas';
    if (g < 1) return 'about $' + g.toFixed(2) + ' of gas';
    return 'about $' + g + ' of gas';
  }

  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('basis') >= 0 || c.indexOf('options') >= 0) {
      return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge on ' + chain + '.';
    }
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateralized') >= 0) {
      return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    }
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('dex') >= 0) return 'Provide $' + capital + " of liquidity to " + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Stake $' + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('onchain') >= 0 || c.indexOf('risk') >= 0) {
      return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    }
    if (c.indexOf('stable') >= 0 || c.indexOf('anchor') >= 0 || c.indexOf('decentralized btc') >= 0) {
      return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    }
    if (c.indexOf('rwa') >= 0) return 'Mint $' + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    if (c.indexOf('chain') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through its official bridge and use two of its native apps.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Top up $' + capital + ' through ' + name + ' and spend it once.';
    if (c.indexOf('otc') >= 0) return 'Request one $' + capital + ' quote on ' + name + ' and compare it with the open market.';
    if (c.indexOf('governance') >= 0) return 'Deposit $' + capital + ' into ' + name + ' on ' + chain + ' and vote in one proposal.';
    if (c.indexOf('index') >= 0) return 'Buy $' + capital + ' of the ' + name + ' index on ' + chain + ' and hold it.';
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('liquidity') >= 0) {
      return 'Provide $' + capital + " of liquidity to " + name + "'s main pool on " + chain + ' and keep the position open.';
    }
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }

  function weeklyFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('basis') >= 0 || c.indexOf('options') >= 0) {
      return 'Open and close one small hedge a week, keeping leverage under 2x.';
    }
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateralized') >= 0) {
      return 'Borrow a small amount against your supply and repay it once a week.';
    }
    if (c.indexOf('prediction') >= 0) return 'Place one small market position a week.';
    if (c.indexOf('dex') >= 0) return 'Swap a small amount through the pool once a week.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Check the staking rewards and restake or claim once a week.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('onchain') >= 0 || c.indexOf('risk') >= 0) {
      return "Check the vault's allocation and add or remove a small amount once a week.";
    }
    if (c.indexOf('stable') >= 0 || c.indexOf('anchor') >= 0 || c.indexOf('decentralized btc') >= 0) {
      return 'Mint or redeem a small amount of the stable asset once a week.';
    }
    if (c.indexOf('rwa') >= 0) return "Check the yield asset's accrual and add a small amount once a week.";
    if (c.indexOf('insurance') >= 0) return "Check the policy's coverage and expiry once a week.";
    if (c.indexOf('chain') >= 0) return 'Use one native app on the chain each week, such as a swap or a deposit.';
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Spend through the card or payment app once a week.';
    if (c.indexOf('otc') >= 0) return 'Request one quote a week and compare it with the market price.';
    if (c.indexOf('governance') >= 0) return 'Vote in one proposal or discussion each week.';
    if (c.indexOf('index') >= 0) return "Check the index's composition and add a small amount once a week.";
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('liquidity') >= 0) return 'Harvest or compound the yield once a week.';
    return 'Make one qualifying action each week, such as a deposit, a swap or a vote.';
  }

  function riskFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('basis') >= 0 || c.indexOf('options') >= 0) {
      return 'Perpetuals can liquidate: keep leverage under 2x and never risk money you need back.';
    }
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0 || c.indexOf('uncollateralized') >= 0) {
      return 'A borrow can liquidate if collateral falls: keep the health factor above 2 and watch it weekly.';
    }
    if (c.indexOf('dex') >= 0) {
      return 'Liquidity pools lose to impermanent loss when prices move apart: size the position so a 20% move is affordable.';
    }
    if (c.indexOf('prediction') >= 0) return 'Prediction markets can resolve against you: never stake more than the position states.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'Staked assets can take days to unstake: check the lock-up before you stake.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('onchain') >= 0 || c.indexOf('risk') >= 0) {
      return "A curator's vault follows its strategy, not yours: read what it holds before you deposit.";
    }
    if (c.indexOf('stable') >= 0 || c.indexOf('anchor') >= 0 || c.indexOf('decentralized btc') >= 0) {
      return 'A stable asset can depeg: check what backs it and how redemptions work.';
    }
    if (c.indexOf('rwa') >= 0) return 'The yield asset tracks off-chain assets: read the custodian and redemption terms first.';
    if (c.indexOf('insurance') >= 0) return 'Cover pays only on its stated terms: read the exclusions before you buy.';
    if (c.indexOf('chain') >= 0) return "A new chain's apps are audited less often than old ones: use only the chain's own official apps.";
    if (c.indexOf('payment') >= 0 || c.indexOf('card') >= 0) return 'Card and payment balances are custodial: keep only spending money there.';
    if (c.indexOf('otc') >= 0) return 'OTC quotes can hide a spread: compare every quote with the open market before you accept.';
    if (c.indexOf('governance') >= 0) return 'Governance votes are public and final: read the proposal before you vote.';
    if (c.indexOf('index') >= 0) return "An index follows its basket: check what it holds and its fee before you buy.";
    if (c.indexOf('yield') >= 0 || c.indexOf('farm') >= 0 || c.indexOf('liquidity') >= 0) {
      return 'Farmed yields fall as more capital arrives: the rate you see today is not the rate you keep.';
    }
    return 'Smart contracts can fail: never deposit more than you can afford to lose.';
  }

  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + " Hold the position and check the protocol's own page.";
    return s;
  }

  // A protocol's farm plan: eight steps, each an action with a cost and a time, derived from the
  // protocol's own record (category, chains, TVL, age). The last step totals the plan's budget.
  // `age` is the row's age_days, the days since it was first listed with no token.
  function farmSteps(p, age) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(age);
    var gas = gasPerTx(chain);
    var weeks = Math.max(1, Math.ceil(hold / 7));
    var totalGas = Math.max(1, Math.ceil(gas + gas * weeks));
    return [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and ' + gasText(chain) + ' for the transaction', time: '15 minutes to set up' },
      { text: weeklyFor(p), cost: gasText(chain) + ' a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: riskFor(p), cost: 'nothing but attention', time: '5 minutes a week' },
      { text: "Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' },
      { text: 'All in, the plan needs $' + capital + ' of capital, about $' + totalGas + ' of gas over ' + weeks + ' weeks, and about 10 minutes a week. Gas is an estimate for ' + chain + '; fees move with congestion, so check before you transact.', cost: 'about $' + totalGas + ' of gas in total', time: weeks + ' weeks, about 10 minutes a week' }
    ].map(stepText);
  }

  global.RadarModel = {
    CATEGORY_MULTIPLE: CATEGORY_MULTIPLE,
    categoryMultiple: categoryMultiple,
    ageDays: ageDays,
    impliedValue: impliedValue,
    gasPerTx: gasPerTx,
    capitalFor: capitalFor,
    holdDaysFor: holdDaysFor,
    farmSteps: farmSteps,
    stepText: stepText
  };
})(typeof window !== 'undefined' ? window : globalThis);
