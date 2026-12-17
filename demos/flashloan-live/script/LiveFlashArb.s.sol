// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "../src/FlashArb.sol";

/// @dev Forge script (no forge-std dependency). Uses vm.* cheatcodes via the
///      default script runner. Run with:
///        forge script script/LiveFlashArb.s.sol --rpc-url http://127.0.0.1:8545 --broadcast -vvv
interface Vm {
    function envAddress(string calldata name) external returns (address);
    function envUint(string calldata name) external returns (uint256);
    function envOr(string calldata name, uint256 defaultValue) external returns (uint256);
    function startBroadcast() external;
    function stopBroadcast() external;
    function addr(uint256 privateKey) external returns (address);
}

interface IERC20Decimals {
    function decimals() external view returns (uint8);
    function balanceOf(address) external view returns (uint256);
}

interface IPoolFee {
    function FLASHLOAN_PREMIUM_TOTAL() external view returns (uint128);
}

contract LiveFlashArbScript {
    // Mainnet addresses (valid on a mainnet fork)
    address constant AAVE_POOL = 0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2;
    address constant USDC      = 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48;
    address constant WETH      = 0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2;
    address constant UNI_V2    = 0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D; // Uniswap V2
    address constant SUSHI_V2  = 0xd9e1cE17f2641f24aE83637ab66a2cca9C378B9F; // SushiSwap V2

    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function run() external {
        uint256 loanAmount = vm.envOr("LOAN_USDC", 1_000_000) * 1e6; // USDC has 6 decimals
        uint256 minProfit  = vm.envOr("MIN_PROFIT_USDC", 0) * 1e6;

        vm.startBroadcast();

        // 1) Deploy the flash-loan receiver
        FlashArb arb = new FlashArb(AAVE_POOL);

        // 2) Quote both directions on-chain (real router math, real reserves)
        (address buyRouter, address sellRouter, uint256 quotedOut, uint256 quotedProfit) =
            _bestDirection(loanAmount);

        // 3) Execute the real flash loan. If it's not profitable, this reverts atomically.
        FlashArb.Route memory route = FlashArb.Route({
            routerBuy: buyRouter,
            routerSell: sellRouter,
            weth: WETH,
            minProfit: minProfit
        });

        // This is the REAL transaction: Aave lends USDC -> we swap -> we repay.
        arb.execute(USDC, loanAmount, route);

        // 4) Withdraw realized profit to the broadcaster
        uint256 bal = IERC20(USDC).balanceOf(address(arb));
        if (bal > 0) {
            arb.withdraw(USDC, msg.sender);
        }

        vm.stopBroadcast();

        // Log summary (visible with -vvv)
        // quotedOut/quotedProfit are pre-trade quotes; actual profit is bal.
        quotedOut; quotedProfit; bal; // silence unused warnings in some solc setups
    }

    function _bestDirection(uint256 amountIn)
        internal
        view
        returns (address buyRouter, address sellRouter, uint256 bestOut, uint256 profit)
    {
        (uint256 outUniFirst,) = _quoteRoute(UNI_V2, SUSHI_V2, amountIn);
        (uint256 outSushiFirst,) = _quoteRoute(SUSHI_V2, UNI_V2, amountIn);
        uint256 premium = (amountIn * IPoolFee(AAVE_POOL).FLASHLOAN_PREMIUM_TOTAL()) / 10000;
        uint256 owed = amountIn + premium;

        if (outUniFirst >= outSushiFirst) {
            buyRouter = UNI_V2; sellRouter = SUSHI_V2; bestOut = outUniFirst;
        } else {
            buyRouter = SUSHI_V2; sellRouter = UNI_V2; bestOut = outSushiFirst;
        }
        profit = bestOut > owed ? bestOut - owed : 0;
    }

    function _quoteRoute(address buyRouter, address sellRouter, uint256 amountIn)
        internal
        view
        returns (uint256 outUsdc, uint256 wethOut)
    {
        address[] memory pathBuy = new address[](2);
        pathBuy[0] = USDC; pathBuy[1] = WETH;
        wethOut = IUniswapV2Router02(buyRouter).getAmountsOut(amountIn, pathBuy)[1];

        address[] memory pathSell = new address[](2);
        pathSell[0] = WETH; pathSell[1] = USDC;
        outUsdc = IUniswapV2Router02(sellRouter).getAmountsOut(wethOut, pathSell)[1];
    }
}
