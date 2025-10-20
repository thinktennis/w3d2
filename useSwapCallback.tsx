import { BigNumber } from "@ethersproject/bignumber";
// 从 ethers 项目导入 BigNumber，用于处理大数值的数学运算。

import type { Percent } from "@uniswap/sdk-core";
// 从 Uniswap SDK 导入 Percent 类型，用于表示百分比。

import { TradeType } from "@uniswap/sdk-core";
// 从 Uniswap SDK 导入 TradeType，用于定义交易类型。

import type { FlatFeeOptions } from "@uniswap/universal-router-sdk";
// 从 Uniswap Universal Router SDK 导入 FlatFeeOptions 类型，用于描述扁平费用选项。

import type { FeeOptions } from "@uniswap/v3-sdk";
// 从 Uniswap V3 SDK 导入 FeeOptions 类型，用于定义费用选项。

import { useAccount } from "hooks/useAccount";
// 从 hooks 中导入 useAccount，获取当前用户的账户信息。

import type { PermitSignature } from "hooks/usePermitAllowance";
// 从 hooks 中导入 PermitSignature 类型，用于表示允许签名。

import useSelectChain from "hooks/useSelectChain";
// 从 hooks 中导入 useSelectChain，用于选择链。

import { useUniswapXSwapCallback } from "hooks/useUniswapXSwapCallback";
// 从 hooks 中导入 useUniswapXSwapCallback，用于处理 UniswapX 的交换逻辑。

import { useUniversalRouterSwapCallback } from "hooks/useUniversalRouter";
// 从 hooks 中导入 useUniversalRouterSwapCallback，用于处理 Universal Router 的交换逻辑。

import { useCallback } from "react";
// 从 React 导入 useCallback，用于优化性能，避免不必要的函数重建。

import { useMultichainContext } from "state/multichain/useMultichainContext";
// 从状态管理中导入 useMultichainContext，用于处理多链上下文。

import type { InterfaceTrade } from "state/routing/types";
// 从状态管理的类型中导入 InterfaceTrade 类型，用于表示接口交易。

import { OffchainOrderType, TradeFillType } from "state/routing/types";
// 从状态管理中导入 OffchainOrderType 和 TradeFillType，用于处理离链订单类型和交易填充类型。

import { isClassicTrade, isUniswapXTrade } from "state/routing/utils";
// 从状态管理的工具中导入判断函数，判断是否为经典交易或 UniswapX 交易。

import { useAddOrder } from "state/signatures/hooks";
// 从状态管理的签名逻辑中导入 useAddOrder，用于添加订单。

import type { UniswapXOrderDetails } from "state/signatures/types";
// 从状态管理的签名类型中导入 UniswapXOrderDetails 类型，用于表示 UniswapX 订单的详细信息。

import { useTransaction, useTransactionAdder } from "state/transactions/hooks";
// 从状态管理的交易操作中导入 useTransaction 和 useTransactionAdder，用于管理交易状态和添加交易。

import type { TransactionInfo } from "state/transactions/types";
// 从状态管理的交易类型中导入 TransactionInfo 类型，用于表示交易信息。

import { useSupportedChainId } from "uniswap/src/features/chains/hooks/useSupportedChainId";
// 从 Uniswap 中导入使用支持的链 ID 的 hook，用于获取当前账户连接的链 ID。

import { UniverseChainId } from "uniswap/src/features/chains/types";
// 从 Uniswap 中导入 UniverseChainId 类型，用于表示支持的链的类型。

import { isEVMChain } from "uniswap/src/features/platforms/utils/chains";
// 从 Uniswap 中导入 isEVMChain 函数，用于判断链是否为 EVM 兼容链（以太坊虚拟机链）。

import {
  TransactionStatus,
  TransactionType,
} from "uniswap/src/features/transactions/types/transactionDetails";
// 从 Uniswap 中导入 TransactionStatus 和 TransactionType 类型，用于表示交易状态和交易类型。

import { currencyId } from "uniswap/src/utils/currencyId";
// 从 Uniswap 中导入 currencyId 函数，用于获取货币ID（如在交易中使用）。

export type SwapResult = Awaited<
  ReturnType<ReturnType<typeof useSwapCallback>>
>;
// 定义 SwapResult 类型，表示调用 useSwapCallback 返回的异步结果类型。

type UniversalRouterFeeField =
  | { feeOptions: FeeOptions }
  | { flatFeeOptions: FlatFeeOptions };
// 定义 UniversalRouterFeeField 类型，表示费用字段的类型，可以是标准费用选项或扁平费用选项。

function getUniversalRouterFeeFields(
  trade?: InterfaceTrade
): UniversalRouterFeeField | undefined {
  // 定义函数，该函数接受一个交易并返回用于 Universal Router 的费用字段，或者 undefined。

  if (!isClassicTrade(trade)) {
    return undefined;
  }
  // 如果不是经典交易，则返回 undefined。

  if (!trade.swapFee) {
    return undefined;
  }
  // 如果交易没有费用，则返回 undefined。

  if (trade.tradeType === TradeType.EXACT_INPUT) {
    // 如果交易类型是精确输入:
    return {
      feeOptions: {
        fee: trade.swapFee.percent,
        recipient: trade.swapFee.recipient,
      },
    };
    // 返回包含费用选项的对象。
  } else {
    // 否则：
    return {
      flatFeeOptions: {
        amount: BigNumber.from(trade.swapFee.amount),
        recipient: trade.swapFee.recipient,
      },
    };
    // 返回包含扁平费用选项的对象。
  }
}

// Returns a function that will execute a swap, if the parameters are all valid
// and the user has approved the slippage adjusted input amount for the trade
export function useSwapCallback({
  trade,
  fiatValues,
  allowedSlippage,
  permitSignature,
}: {
  trade?: InterfaceTrade; // trade to execute
  fiatValues: { amountIn?: number; amountOut?: number; feeUsd?: number }; // usd values for amount in and out, and the fee value, logged for analytics
  allowedSlippage: Percent; // in bips
  permitSignature?: PermitSignature;
}) {
  // 定义一个 hook，接受交易参数并返回一个交换回调函数。

  const addTransaction = useTransactionAdder();
  // 获取添加交易的函数。

  const addOrder = useAddOrder();
  // 获取添加订单的函数。

  const account = useAccount();
  // 获取当前用户的账户信息。

  const supportedConnectedChainId = useSupportedChainId(account.chainId);
  // 获取与当前账户连接的支持链的链 ID。

  const { chainId: swapChainId } = useMultichainContext();
  // 从多链上下文中获取交换链 ID。

  const uniswapXSwapCallback = useUniswapXSwapCallback({
    trade: isUniswapXTrade(trade) ? trade : undefined,
    allowedSlippage,
    fiatValues,
  });
  // 获取 UniswapX 交换回调函数，如果该交易是 UniswapX 交易，否则为 undefined。

  const universalRouterSwapCallback = useUniversalRouterSwapCallback({
    trade: isClassicTrade(trade) ? trade : undefined,
    fiatValues,
    options: {
      slippageTolerance: allowedSlippage,
      permit: permitSignature,
      ...getUniversalRouterFeeFields(trade),
    },
  });
  // 获取 Universal Router 交换回调函数，如果该交易是经典交易，否则为 undefined，并包括配置选项。

  const selectChain = useSelectChain();
  // 获取选择链的函数。

  const swapCallback = isUniswapXTrade(trade)
    ? uniswapXSwapCallback
    : universalRouterSwapCallback;
  // 根据交易类型选择使用的交换回调函数。

  return useCallback(async () => {
    // 使用 useCallback 返回一个处理交换的异步函数。

    if (!trade) {
      throw new Error("missing trade");
    }
    // 如果缺少交易，则抛出错误。
    else if (!account.isConnected || !account.address) {
      throw new Error("wallet must be connected to swap");
    }
    // 如果用户钱包未连接或地址为空，则抛出错误。
    else if (!swapChainId) {
      throw new Error("missing swap chainId");
    }
    // 如果缺少交换链 ID，则抛出错误。
    else if (!isEVMChain(swapChainId)) {
      throw new Error("non EVM chain in legacy limits flow");
    }
    // 如果交换链不是 EVM 兼容链，则抛出错误。
    else if (
      !supportedConnectedChainId ||
      supportedConnectedChainId !== swapChainId
    ) {
      // 如果当前支持的链 ID 不存在或与交换链 ID 不同：
      const correctChain = await selectChain(swapChainId);
      // 选择正确的链。

      if (!correctChain) {
        throw new Error("wallet must be connected to correct chain to swap");
      }
      // 如果未连接到正确的链，则抛出错误。
    }

    const result = await swapCallback();
    // 调用交换回调函数并等待结果。

    const swapInfo: TransactionInfo = {
      type: TransactionType.Swap,
      inputCurrencyId: currencyId(trade.inputAmount.currency),
      outputCurrencyId: currencyId(trade.outputAmount.currency),
      isUniswapXOrder:
        result.type === TradeFillType.UniswapX ||
        result.type === TradeFillType.UniswapXv2,
      // 判断是否为 UniswapX 订单。

      ...(trade.tradeType === TradeType.EXACT_INPUT
        ? {
            tradeType: TradeType.EXACT_INPUT,
            inputCurrencyAmountRaw: trade.inputAmount.quotient.toString(),
            expectedOutputCurrencyAmountRaw:
              trade.outputAmount.quotient.toString(),
            minimumOutputCurrencyAmountRaw: trade
              .minimumAmountOut(allowedSlippage)
              .quotient.toString(),
          }
        : {
            tradeType: TradeType.EXACT_OUTPUT,
            maximumInputCurrencyAmountRaw: trade
              .maximumAmountIn(allowedSlippage)
              .quotient.toString(),
            outputCurrencyAmountRaw: trade.outputAmount.quotient.toString(),
            expectedInputCurrencyAmountRaw:
              trade.inputAmount.quotient.toString(),
          }),
      // 根据交易类型构建交易信息。
    };

    switch (result.type) {
      case TradeFillType.UniswapX:
      case TradeFillType.UniswapXv2:
        // 对于 UniswapX 交易类型：
        addOrder({
          offerer: account.address,
          orderHash: result.response.orderHash,
          chainId: supportedConnectedChainId as UniverseChainId, // 确保类型检查，通过上面检查已经确保合适的 chainId
          expiry: result.response.deadline,
          swapInfo: swapInfo as UniswapXOrderDetails["swapInfo"],
          encodedOrder: result.response.encodedOrder,
          offchainOrderType: isUniswapXTrade(trade)
            ? trade.offchainOrderType
            : OffchainOrderType.DUTCH_AUCTION, // 确保类型检查
        });
        break;
      default:
        // 对于其他交易类型：
        addTransaction(result.response, swapInfo, result.deadline?.toNumber());
    }

    return result;
    // 返回结果。
  }, [
    account.address,
    account.isConnected,
    addOrder,
    addTransaction,
    allowedSlippage,
    selectChain,
    supportedConnectedChainId,
    swapCallback,
    swapChainId,
    trade,
  ]);
  // 使用这些依赖项来避免不必要的计算。
}

export function useSwapTransactionStatus(
  swapResult: SwapResult | undefined
): TransactionStatus | undefined {
  // 定义一个 hook，根据交换结果返回相应交易的状态。

  const transaction = useTransaction(
    swapResult?.type === TradeFillType.Classic
      ? swapResult.response.hash
      : undefined
  );
  // 获取交易信息，如果是经典交易则传递交易哈希，其他情况则为 undefined。

  if (!transaction) {
    return undefined;
  }
  // 如果没有交易信息，则返回 undefined。

  return transaction.status;
  // 返回交易状态。
}
