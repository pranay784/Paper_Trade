// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/FlashArb.sol";

interface Vm2 {
    function addr(uint256) external returns (address);
    function startBroadcast() external;
    function stopBroadcast() external;
}

/// A fixed, known-profitable route on the skewed fork: borrow USDC, buy WETH on
/// Uniswap, sell WETH on SushiSwap. The gap is artificial (fork-only).
contract ForceProfitScript {
    address constant AAVE_POOL = 0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2;
    address constant USDC      = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address constant WETH      = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;
    address constant UNI_V2    = 0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D;
    address constant SUSHI_V2  = 0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F;

    Vm2 constant VM = Vm2(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external {
        uint256 amount = 1_000 * 1e6;
        // Explicit broadcast so the deployment and flash loan become real fork txs.
        VM.startBroadcast();
        FlashArb arb = new FlashArb(AAVE_POOL);
        FlashArb.Route memory route = FlashArb.Route({
            routerBuy: UNI_V2,
            routerSell: SUSHI_V2,
            weth: WETH,
            minProfit: 0
        });
        // real Aave flashLoanSimple; succeeds only if arb is profitable
        arb.execute(USDC, amount, route);
        uint256 bal = IERC20(USDC).balanceOf(address(arb));
        arb.withdraw(USDC, msg.sender);
        // assert approximate profit (2% gap minus premium/fees)
        require(bal > 5_000_000, "no profit"); // >5 USDC
        VM.stopBroadcast();
    }
}
