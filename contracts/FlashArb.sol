// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

interface IUniswapV2Pair {
    function swap(uint amount0Out, uint amount1Out, address to, bytes calldata data) external;
    function token0() external view returns (address);
    function token1() external view returns (address);
    function getReserves() external view returns (uint112 r0, uint112 r1, uint32 ts);
}

interface IUniswapV2Router {
    function swapExactTokensForTokens(
        uint amountIn,
        uint amountOutMin,
        address[] calldata path,
        address to,
        uint deadline
    ) external returns (uint[] memory amounts);
}

contract FlashArb is Ownable {

    // Approved routers: PancakeSwap V2, BiSwap, MDEX
    mapping(address => bool) public approvedRouters;

    event ArbExecuted(address indexed tokenBorrow, address indexed tokenProfit, uint256 profit);

    constructor() Ownable(msg.sender) {
        approvedRouters[0x10ED43C718714eb63d5aA57B78B54704E256024E] = true; // PancakeSwap V2
        approvedRouters[0x3a6d8cA21D1CF76F653A67577FA0D27453350dD8] = true; // BiSwap
        approvedRouters[0x7dae51bd3e3376b8c7c4900e9107f12be3af1ba8] = true; // MDEX
    }

    // ─── Entry point ─────────────────────────────────────────────────────────
    function executeArb(
        address flashLoanPair,
        address tokenBorrow,
        address tokenProfit,
        uint256 borrowAmount,
        address buyRouter,
        address sellRouter,
        uint256 minProfit
    ) external onlyOwner {
        require(approvedRouters[buyRouter],  "FlashArb: buyRouter not approved");
        require(approvedRouters[sellRouter], "FlashArb: sellRouter not approved");

        IUniswapV2Pair pair = IUniswapV2Pair(flashLoanPair);
        address t0 = pair.token0();

        uint amount0Out = (tokenBorrow == t0) ? borrowAmount : 0;
        uint amount1Out = (tokenBorrow == t0) ? 0 : borrowAmount;

        bytes memory data = abi.encode(tokenBorrow, tokenProfit, borrowAmount, buyRouter, sellRouter, minProfit);
        pair.swap(amount0Out, amount1Out, address(this), data);
    }

    // ─── Flash loan callback ──────────────────────────────────────────────────
    function pancakeCall(address /*sender*/, uint /*amount0*/, uint /*amount1*/, bytes calldata data) external {
        _handleCallback(data);
    }

    function BiswapCall(address /*sender*/, uint /*amount0*/, uint /*amount1*/, bytes calldata data) external {
        _handleCallback(data);
    }

    function uniswapV2Call(address /*sender*/, uint /*amount0*/, uint /*amount1*/, bytes calldata data) external {
        _handleCallback(data);
    }

    function _handleCallback(bytes calldata data) internal {
        (
            address tokenBorrow,
            address tokenProfit,
            uint256 borrowAmount,
            address buyRouter,
            address sellRouter,
            uint256 minProfit
        ) = abi.decode(data, (address, address, uint256, address, address, uint256));

        // Step 1: buy tokenProfit with borrowed tokenBorrow
        IERC20(tokenBorrow).approve(buyRouter, borrowAmount);
        address[] memory pathBuy = new address[](2);
        pathBuy[0] = tokenBorrow;
        pathBuy[1] = tokenProfit;
        uint[] memory bought = IUniswapV2Router(buyRouter).swapExactTokensForTokens(
            borrowAmount, 1, pathBuy, address(this), block.timestamp + 60
        );
        uint profitTokenAmount = bought[bought.length - 1];

        // Step 2: sell tokenProfit back to tokenBorrow
        IERC20(tokenProfit).approve(sellRouter, profitTokenAmount);
        address[] memory pathSell = new address[](2);
        pathSell[0] = tokenProfit;
        pathSell[1] = tokenBorrow;
        uint[] memory received = IUniswapV2Router(sellRouter).swapExactTokensForTokens(
            profitTokenAmount, 1, pathSell, address(this), block.timestamp + 60
        );
        uint receivedAmount = received[received.length - 1];

        // Step 3: repay flash loan (borrowAmount + 0.04% fee)
        uint repayAmount = (borrowAmount * 10004) / 10000;
        require(receivedAmount > repayAmount, "FlashArb: not profitable");
        require(receivedAmount - repayAmount >= minProfit, "FlashArb: below minProfit");

        IERC20(tokenBorrow).transfer(msg.sender, repayAmount);

        uint profit = receivedAmount - repayAmount;
        emit ArbExecuted(tokenBorrow, tokenProfit, profit);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────
    function withdraw(address token) external onlyOwner {
        uint bal = IERC20(token).balanceOf(address(this));
        require(bal > 0, "FlashArb: nothing to withdraw");
        IERC20(token).transfer(owner(), bal);
    }

    function setRouter(address router, bool approved) external onlyOwner {
        approvedRouters[router] = approved;
    }

    receive() external payable {}
}
