# Arbitrage Research: GitHub Projects, Dark-Web Boundaries, and Dark-Pool Mechanics

- **Date:** 2026-12-18
- **Method:** GitHub public REST API searches (`arbitrage in:name`, `flash loan arbitrage`, `statistical arbitrage`) plus web search of public, reputable sources.
- **Scope:** Educational research only. No operational guidance for illegal activity, no market access, no credentials, no live trading.

## 1. GitHub arbitrage project landscape

GitHub API counts at query time:

| Query | Repositories |
|---|---:|
| `arbitrage in:name` | ~15,042 |
| `flash loan arbitrage` | ~747 |
| `statistical arbitrage` | ~2,014 |

Star counts below are approximate, captured at query time.

### Centralized-exchange (CEX) crypto arbitrage

| Repository | Stars | Description |
|---|---:|---|
| [`maxme/bitcoin-arbitrage`](https://github.com/maxme/bitcoin-arbitrage) | 2,591 | Bitcoin arbitrage opportunity detector |
| [`manu354/cryptocurrency-arbitrage`](https://github.com/manu354/cryptocurrency-arbitrage) | 1,282 | Opportunity calculator, 800+ currencies / 50 markets |
| [`bmino/binance-triangle-arbitrage`](https://github.com/bmino/binance-triangle-arbitrage) | 1,172 | In-market triangular arbitrage on Binance |
| [`ericjang/cryptocurrency_arbitrage`](https://github.com/ericjang/cryptocurrency_arbitrage) | 862 | Pairwise and triangular arbitrage across exchanges |
| [`kelvinau/crypto-arbitrage`](https://github.com/kelvinau/crypto-arbitrage) | 857 | Triangular/exchange arbitrage bot |

### DeFi / DEX atomic arbitrage and flash loans

| Repository | Stars | Description |
|---|---:|---|
| [`flashbots/simple-arbitrage`](https://github.com/flashbots/simple-arbitrage) | 2,125 | Example arbitrage bot using Flashbots bundles |
| [`ccyanxyz/uniswap-arbitrage-analysis`](https://github.com/ccyanxyz/uniswap-arbitrage-analysis) | 2,122 | Uniswap arbitrage math and gas optimization analysis |
| [`paco0x/amm-arbitrageur`](https://github.com/paco0x/amm-arbitrageur) | 1,987 | Uniswap AMM arbitrage contract (archived) |
| [`johngrantuk/aaveFlashLoan`](https://github.com/johngrantuk/aaveFlashLoan) | 741 | Aave hackathon winner; Uniswap arbitrage via flash loan |
| [`pedrobergamini/flashloaner-contract`](https://github.com/pedrobergamini/flashloaner-contract) | 549 | Simple on-chain arbitrage with flash loan |
| [`AleRapchan/flash-swap-arbitrage-bot`](https://github.com/AleRapchan/flash-swap-arbitrage-bot) | 239 | Flash loans and Uniswap flash swaps |
| [`KenatSF/Flash_Loans_V3`](https://github.com/KenatSF/Flash_Loans_V3) | 100 | Aave V3 flash loans with Uniswap V2/V3 routes |
| [`0xNineteen/solana-arbitrage-bot`](https://github.com/0xNineteen/solana-arbitrage-bot) | 813 | Multi-DEX spot arbitrage on Solana |

### Statistical arbitrage / pairs trading

| Repository | Stars | Description |
|---|---:|---|
| [`JerBouma/AlgorithmicTrading`](https://github.com/JerBouma/AlgorithmicTrading) | 1,102 | Dual listing, options, and statistical arbitrage; collaboration reviewed by Optiver staff |
| [`bradleyboyuyang/Statistical-Arbitrage`](https://github.com/bradleyboyuyang/Statistical-Arbitrage) | 291 | High-frequency statistical arbitrage, OU spread models |
| [`gregzanotti/dlsa-public`](https://github.com/gregzanotti/dlsa-public) | 288 | Deep learning statistical arbitrage |
| [`John-Slye/statarb`](https://github.com/John-Slye/statarb) | — | PCA-based market-neutral stat arb on S&P 500 |
| [`noterminusgit/statarb`](https://github.com/noterminusgit/statarb) | — | Production-style stat arb framework, 20+ alpha strategies |
| [`abailey81/Crypto-Statistical-Arbitrage`](https://github.com/abailey81/Crypto-Statistical-Arbitrage) | — | Cointegration-based crypto stat arb across 32 CEX/DEX venues |
| [`Daniel730/bot-trading`](https://github.com/Daniel730/bot-trading) | — | Open-source statistical arbitrage / pairs framework |
| [`XanderRobbins/Universal-Pairs-Trading-System`](https://github.com/XanderRobbins/Universal-Pairs-Trading-System) | — | Cointegration pairs trading with ATR risk management |

### Curated indexes

- [`paperswithbacktest/awesome-systematic-trading`](https://github.com/paperswithbacktest/awesome-systematic-trading) — 136 libraries, 55 books, published strategy replications.
- [Awesome list projects tagged `arbitrage`](https://awesome.ecosyste.ms/projects?keyword=arbitrage) — aggregator of arbitrage-tagged projects.

**Reality check:** most public repositories are educational demos or research code, and many are dormant. Production cross-venue arbitrage is dominated by professional searchers using private relays, co-location, optimized gas/MEV bundles, and routes across V3/V4, Curve, Balancer, and aggregators — not simple V2 pair comparisons.

## 2. Dark-web “arbitrage” — educational boundary

**I will not provide operational help for illegal dark-web activity.** This section summarizes what reputable sources report, not how to do it.

The dark web consists of Tor hidden services used for anonymous marketplaces. Academic, security, and law-enforcement sources report illicit markets trading:

- controlled substances
- stolen personal data, credentials, and account numbers
- hacking tools and malware services
- counterfeit goods and stolen property
- weapons
- money-laundering / cash-out services

In that context, “arbitrage” usually means buying illicit goods or stolen data cheaply in one venue and reselling elsewhere, or moving value between illicit markets and crypto/fiat channels. This is illegal and dangerous:

- [DOJ: dark-web marketplace co-creator sentenced to 40 years](https://www.justice.gov/usao-ndil/pr/co-creator-dark-web-marketplace-sentenced-40-years-federal-prison)
- [NYU: Cybercrime and the Dark Web](https://confluence.gallatin.nyu.edu/context/interdisciplinary-seminar/cybercrime-and-the-dark-web)
- [Rapid7: What is the Dark Web?](https://rapid7.com/fundamentals/what-is-the-dark-web)
- [Springer: Cryptocurrency misuse by criminal organizations — systematic review](https://link.springer.com/article/10.1007/s42521-025-00148-1)
- [Nature: identifying key players in dark web marketplaces](https://nature.com/articles/s41598-023-50409-5)

**Boundary:** safe work here is academic/OSINT research (market structure, harm measurement, law-enforcement analysis), not buying, selling, laundering, or evading detection.

## 3. Dark-pool arbitrage — legitimate mechanics and legal lines

A **dark pool** is a broker-dealer-operated alternative trading system (ATS) that does not display pre-trade orders. Institutions use them to execute large blocks, commonly at the **NBBO midpoint**, reducing market impact.

### Legitimate concepts

1. **Midpoint / block execution savings** — both sides meet at the midpoint of the public best bid and offer, saving part of the lit-market spread.
2. **Venue and routing decisions** — smart routers weigh fill probability, price improvement, and information leakage across lit and dark venues. Regulated broker-dealer activity.
3. **Dark-print signals** — researchers study dark-pool trade prints as inputs to statistical models of future lit-market moves.
4. **Latency / stale-reference arbitrage** — some venues historically priced midpoint orders from slower consolidated feeds. Faster participants could identify a stale reference versus direct exchange feeds and transact against resting midpoint orders before cancellation.

### Evidence and enforcement

- [BIS Working Paper 1115 — *Sharks in the dark: quantifying HFT dark pool latency arbitrage*](https://bis.org/publications/working-paper-1115-sharks-dark-quantifying-hft-dark-pool-latency-arbitrage.pdf): finds substantial stale trading and costs imposed on passive dark liquidity.
- [FCA OP16-21 — *Asymmetries in Dark Pool Reference Prices*](https://www.fca.org.uk/publication/op16-21.pdf): discusses midpoint execution benefits and execution uncertainty/disadvantages.
- [SEC 2016-16 — Barclays and Credit Suisse dark-pool charges](https://sec.gov/news/pressrelease/2016-16.html): over $150M in penalties; findings included misrepresented data feeds used to deter latency arbitrage, failure to police toxic flow, confidential order information leakage, and acceptance of illegal sub-penny orders.

### Legal boundaries

Legitimate dark-pool activity is institutional and compliance-heavy: Reg ATS, Reg NMS, MiFID II/MiFIR, broker-dealer registration, best-execution duties, surveillance, and audit trails. Retail access is indirect through brokers.

Manipulative or unauthorized variants — spoofing, layering, misuse of confidential order data, unauthorized access, or feed misrepresentation — are illegal and out of scope for implementation help.

**Safe learning path:** read SEC/FCA/BIS/FCA sources, study ATS market-structure rules, and use paper/simulated environments. Do not attempt live dark-pool strategies without the required registrations and compliance infrastructure.

## 4. Relation to Paper_Trade

Paper_Trade remains a paper-trading/quant research platform with PostgreSQL as the authoritative store. Nothing in this document authorizes mainnet execution, dark-web activity, or live dark-pool trading. The existing [`demos/arbscope/index.html`](../../demos/arbscope/index.html) is a read-only, fail-closed monitor; it explicitly reports no edge for the sampled Uniswap/SushiSwap route and never synthesizes data.
