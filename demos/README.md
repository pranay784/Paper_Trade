# Paper_Trade Demos

Arbitrage and flash-loan demos in this repository. This index exists so humans and AI tools can find them directly — they are on the `main` branch, added in commit [`d1c1d95`](https://github.com/pranay784/Paper_Trade/commit/d1c1d95117e120646cbf323c63c30d087702742e) ("Add arbitrage demo dashboard, local-fork flash-loan engine, and KDB-X assessment", 2026-12-17).

Repository: https://github.com/pranay784/Paper_Trade
Demos folder: https://github.com/pranay784/Paper_Trade/tree/main/demos

## 1. ArbScope — Flash Loan Route Visualizer

Path: [`demos/arbscope/index.html`](arbscope/index.html)
Direct link: https://github.com/pranay784/Paper_Trade/blob/main/demos/arbscope/index.html
Raw: https://raw.githubusercontent.com/pranay784/Paper_Trade/main/demos/arbscope/index.html

A single-file dashboard visualizing an ETH/USDC arbitrage route across Uniswap V2 and SushiSwap V2: price gap, bot scanner, and the five calls of one atomic flash-loan transaction (Aave borrow → buy → sell → repay → net).

How to run: no build step. Clone the repo and open `demos/arbscope/index.html` in a browser, or serve the folder with any static file server.

```bash
git clone https://github.com/pranay784/Paper_Trade.git
cd Paper_Trade
# then open demos/arbscope/index.html in your browser
```

## 2. Flash Loan Engine — Local Mainnet Fork

Path: [`demos/flashloan-live/`](flashloan-live/)
Direct link: https://github.com/pranay784/Paper_Trade/tree/main/demos/flashloan-live
Full instructions: [`demos/flashloan-live/README.md`](flashloan-live/README.md)
Raw README: https://raw.githubusercontent.com/pranay784/Paper_Trade/main/demos/flashloan-live/README.md

Runs a real Aave V3 flash loan against real mainnet contracts and Uniswap V2 / SushiSwap V2 reserves — on a local Anvil fork, so no real money moves.

Files:
- `demos/flashloan-live/src/FlashArb.sol` — flash-loan receiver (Aave callback + two swaps + repay/profit check)
- `demos/flashloan-live/script/LiveFlashArb.s.sol` — quotes routes and executes the flash loan
- `demos/flashloan-live/script/ForceProfit.s.sol` — fixed-route execution used for the verified successful fork run
- `demos/flashloan-live/run.ps1` — starts the fork, runs the script, reports the outcome
- `demos/flashloan-live/foundry.toml`

How to run (PowerShell, Foundry `anvil` + `forge`, a mainnet RPC URL):

```powershell
cd demos/flashloan-live
./run.ps1                               # uses MAINNET_RPC_URL from .env or env
./run.ps1 "https://eth-mainnet.g.alchemy.com/v2/..."   # explicit RPC
$env:FORCE_DEMO="1"; ./run.ps1          # artificial fork-only gap, see honesty note
```

## Honesty note

The successful profitable run happened only because a price gap was injected on a private local fork (`FORCE_DEMO=1` skews one pool's reserves with Anvil cheatcodes). Net profit was ~19.78 USDC on that fork. On mainnet, a plain UniV2↔Sushi USDC/WETH gap like that would normally be gone in the same block, and after the Aave premium (0.05%) plus two 0.30% DEX fees the honest outcome is usually a `NoProfit` revert — which means the on-chain profit check worked and the loan reverted atomically. This proves the mechanism executes against real contracts; it is not a real market opportunity, and no real funds or private keys are involved (default Anvil test account only).
