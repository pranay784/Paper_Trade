// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Minimal Aave V3 + Uniswap V2 interfaces for a real flash-loan arb.

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

interface IPool {
    function flashLoanSimple(
        address receiverAddress,
        address asset,
        uint256 amount,
        bytes calldata params,
        uint16 referralCode
    ) external;
}

interface IFlashLoanSimpleReceiver {
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external returns (bool);
}

interface IUniswapV2Router02 {
    function getAmountsOut(uint256 amountIn, address[] calldata path)
        external
        view
        returns (uint256[] memory amounts);

    function swapExactTokensForTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external returns (uint256[] memory amounts);
}

/// @notice Executes a flash-loan-funded arbitrage between two Uniswap V2 routers.
///         This is a DEMO contract: it assumes the two routers share the same token pair
///         (WETH<->USDC on the fork) and that the caller knows a profitable route.
contract FlashArb is IFlashLoanSimpleReceiver {
    address public immutable owner;
    IPool public immutable pool;

    struct Route {
        address routerBuy;   // router to swap USDC -> WETH
        address routerSell;  // router to swap WETH -> USDC
        address weth;
        uint256 minProfit;   // minimum USDC profit (0 = allow break-even for demo)
    }

    event FlashArbExecuted(
        address indexed asset,
        uint256 amount,
        uint256 premium,
        uint256 grossBack,
        uint256 profit
    );

    error NotOwner();
    error NotPool();
    error BadInitiator();
    error NoProfit(uint256 grossBack, uint256 owed, uint256 minProfit);

    constructor(address pool_) {
        owner = msg.sender;
        pool = IPool(pool_);
    }

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    function execute(address asset, uint256 amount, Route calldata route) external onlyOwner {
        pool.flashLoanSimple(address(this), asset, amount, abi.encode(route), 0);
    }

    /// Called by Aave Pool during flashLoanSimple.
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external override returns (bool) {
        if (msg.sender != address(pool)) revert NotPool();
        if (initiator != address(this)) revert BadInitiator();

        Route memory route = abi.decode(params, (Route));
        uint256 owed = amount + premium;

        // 1) USDC -> WETH on the cheaper venue
        _approve(asset, route.routerBuy, amount);
        address[] memory pathBuy = new address[](2);
        pathBuy[0] = asset;
        pathBuy[1] = route.weth;
        uint256 wethOut = IUniswapV2Router02(route.routerBuy).swapExactTokensForTokens(
            amount,
            0,
            pathBuy,
            address(this),
            block.timestamp
        )[1];

        // 2) WETH -> USDC on the dearer venue
        _approve(route.weth, route.routerSell, wethOut);
        address[] memory pathSell = new address[](2);
        pathSell[0] = route.weth;
        pathSell[1] = asset;
        uint256 grossBack = IUniswapV2Router02(route.routerSell).swapExactTokensForTokens(
            wethOut,
            0,
            pathSell,
            address(this),
            block.timestamp
        )[1];

        // 3) Profit check. If this fails, Aave's pull of `owed` fails too and the
        //    whole transaction reverts atomically (loan never happened).
        if (grossBack < owed + route.minProfit) {
            revert NoProfit(grossBack, owed, route.minProfit);
        }

        // 4) Approve Aave to pull principal + premium. Keep profit on this contract.
        _approve(asset, address(pool), owed);

        emit FlashArbExecuted(asset, amount, premium, grossBack, grossBack - owed);
        return true;
    }

    function withdraw(address token, address to) external onlyOwner {
        uint256 bal = IERC20(token).balanceOf(address(this));
        require(bal > 0, "no balance");
        IERC20(token).transfer(to, bal);
    }

    function _approve(address token, address spender, uint256 amount) internal {
        IERC20 t = IERC20(token);
        if (t.allowance(address(this), spender) < amount) {
            // reset-to-zero then set for tokens that require it
            if (t.allowance(address(this), spender) != 0) {
                t.approve(spender, 0);
            }
            t.approve(spender, type(uint256).max);
        }
    }

    receive() external payable {}
}
