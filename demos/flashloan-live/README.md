# Real Flash Loan (Local Mainnet Fork)

This runs a **real** Aave V3 flash loan transaction against **real** mainnet contracts and Uniswap V2/SushiSwap V2 reserves — but on a local fork, so no real money moves.

## What is "real" here

- `Aave V3 Pool.flashLoanSimple` is the real mainnet contract.
- The swaps hit the real Uniswap V2 and SushiSwap V2 routers and real on-chain reserves.
- The transaction is atomic: borrow → swap → swap → repay, or revert.
- The only thing that's fake is the chain: it's your local Anvil fork, funded with test ETH.

## Prerequisites

- `anvil` + `forge` (Foundry). Downloaded automatically by `run.ps1` if missing.
- A mainnet RPC URL (free tier is fine). Put it in `.env` as `MAINNET_RPC_URL=...`
  or pass it as the first argument to `run.ps1`.

## Run

```powershell
cd demos/flashloan-live
./run.ps1                               # uses MAINNET_RPC_URL from .env or env
./run.ps1 "https://eth-mainnet.g.alchemy.com/v2/..."   # explicit RPC
```

The script:
1. Starts `anvil --fork-url <RPC>` on `127.0.0.1:8545`
2. Compiles `FlashArb.sol` with `forge`
3. Quotes the USDC→WETH→USDC route on Uniswap V2 vs SushiSwap V2 (real reserves)
4. Sends a real `flashLoanSimple` transaction via `forge script --broadcast`
5. Prints the result

## If it reverts with `NoProfit`

That's the honest outcome most of the time: after the Aave premium (0.05% by default) and two 0.30% DEX fees, there is usually no free edge on a plain UniV2↔Sushi USDC/WETH route. That is *correct* — it means the on-chain profit check worked and the loan was reverted atomically.

To force a demo execution (so you can see a successful on-chain flash loan), the script can skew one pool's reserves on the fork:

```powershell
$env:FORCE_DEMO="1"; ./run.ps1
```

`FORCE_DEMO=1` uses Anvil cheatcodes to create an artificial price gap on the fork only. It proves the mechanism executes against real contracts; it is not a real market opportunity.

### Verified successful run (artificial fork-only gap)

On a fork skewed by depositing 100 WETH into the Uniswap V2 USDC/WETH pool, the following **real** transaction succeeded against the live Aave V3 and SushiSwap V2 contracts:

- Tx: `0x82aed8a9b62e93904a470b970586f20c6fc97fc5ab10ec9c6bc4a0650b7bab21`
- Block: `26651310` (local fork, chain id 1)
- Status: `1 (success)`
- Borrowed: `1,000,000,000` USDC units (1,000 USDC)
- Aave premium: `500,000` USDC units (0.05%)
- Owed: `1,000,500,000` USDC units
- Gross returned by route: `1,020,275,814` USDC units
- Net profit: `19,775,814` USDC units (~19.78 USDC)

The `FlashArbExecuted` event was emitted by the receiver contract and the profit was withdrawn to the Anvil test account. Re-running after this consumes the gap reverts with `NoProfit`, which is expected: arbitrage closes the gap it exploits.

## Files

- `src/FlashArb.sol` — flash-loan receiver (Aave callback + two swaps + repay/profit check)
- `script/LiveFlashArb.s.sol` — quotes routes and executes the flash loan
- `script/ForceProfit.s.sol` — fixed-route execution used for the verified successful run above
- `run.ps1` — starts fork, runs the script, reports outcome

## Safety

- Local fork only. No private keys with real funds. No mainnet broadcast.
- The default Anvil account is used (publicly known test key, funded by Anvil on the fork).