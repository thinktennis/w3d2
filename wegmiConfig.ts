import { getWagmiConnectorV2 } from '@binance/w3w-wagmi-connector-v2'
// 从 Binance 的 w3w-wagmi 连接器包导入 getWagmiConnectorV2 函数，用于创建 Binance 连接器。

import { PLAYWRIGHT_CONNECT_ADDRESS } from 'components/Web3Provider/constants'
// 从常量文件导入 PLAYWRIGHT_CONNECT_ADDRESS，用作 Playwright 环境中的连接地址。

import { WC_PARAMS } from 'components/Web3Provider/walletConnect'
// 从 WalletConnect 配置文件导入 WC_PARAMS，这些参数用于 WalletConnect 连接。

import { embeddedWallet } from 'connection/EmbeddedWalletConnector'
// 导入内嵌钱包连接器，用于支持内置钱包连接。

import { porto } from 'porto/wagmi'
// 从 porto/wagmi 导入 porto 函数，用于创建 Porto 钱包连接器。

import { UNISWAP_LOGO } from 'ui/src/assets'
// 导入 Uniswap 的 logo 资源。

import { UNISWAP_WEB_URL } from 'uniswap/src/constants/urls'
// 导入 Uniswap 的基本网址，用于生成应用logo的URL。

import { getChainInfo, ORDERED_EVM_CHAINS } from 'uniswap/src/features/chains/chainInfo'
// 导入获取链信息的函数和已排序的 EVM 链列表。

import { isTestnetChain } from 'uniswap/src/features/chains/utils'
// 导入一个函数，用于判断当前链是否为测试链。

import { isPlaywrightEnv, isTestEnv } from 'utilities/src/environment/env'
// 导入两个环境检查函数，用于判断代码是否在 Playwright 或测试环境中运行。

import { logger } from 'utilities/src/logger/logger'
// 导入日志记录工具，用于记录错误和警告信息。

import { getNonEmptyArrayOrThrow } from 'utilities/src/primitives/array'
// 导入一个函数，确保返回的数组非空，否则抛出错误。

import { Chain, createClient } from 'viem'
// 从 viem 库导入 Chain 类型和创建客户端的函数。

import { Config, createConfig, fallback, http } from 'wagmi'
// 从 wagmi 导入配置类型、创建配置的函数、后备方法和 HTTP 方法。

import { coinbaseWallet, mock, safe, walletConnect } from 'wagmi/connectors'
// 从 wagmi 中导入不同的连接器，包括 Coinbase 钱包、mock 连接器、安全连接器和 WalletConnect。

const BinanceConnector = getWagmiConnectorV2()
// 使用 getWagmiConnectorV2 函数创建 BinanceConnector，用于与 Binance 钱包进行连接。

export const orderedTransportUrls = (chain: ReturnType<typeof getChainInfo>): string[] => {
  // 定义一个函数，接收链的信息，返回一个有序的 RPC URL 数组。

  const orderedRpcUrls = [
    // 使用展开运算符从链的 RPC URL 中提取接口、默认、公共和回退 HTTP URL。
    ...(chain.rpcUrls.interface?.http ?? []),
    ...(chain.rpcUrls.default?.http ?? []),
    ...(chain.rpcUrls.public?.http ?? []),
    ...(chain.rpcUrls.fallback?.http ?? []),
  ]

  return Array.from(new Set(orderedRpcUrls.filter(Boolean)))
  // 过滤掉空值，去重并返回有序的RPC URL数组。
}

function createWagmiConnectors(params: {
  /** If `true`, appends the wagmi `mock` connector. Used in Playwright. */
  includeMockConnector: boolean
}): any[] {
  // 创建一个函数，用于生成钱包连接器的数组，接受一个参数，指示是否包括 mock 连接器。

  const { includeMockConnector } = params

  const baseConnectors = [
    porto(),
    // 添加 Porto 钱包连接器。

    BinanceConnector({
      showQrCodeModal: true,
    }),
    // 添加 Binance 连接器并显示二维码模态。

    ...(isTestEnv() && !isPlaywrightEnv() ? [] : [walletConnect(WC_PARAMS)]),
    // 在非 Playwright 测试环境中添加 WalletConnect 连接器。

    embeddedWallet(),
    // 添加内嵌钱包连接器。

    coinbaseWallet({
      appName: 'Uniswap',
      // 设置应用名称为 Uniswap。

      appLogoUrl: `${UNISWAP_WEB_URL}${UNISWAP_LOGO}`,
      // 使用 Uniswap URL 和 Logo 生成应用的 logo URL。

      reloadOnDisconnect: false,
      // 用户断开连接时不自动重新加载页面。
    }),

    safe(),
    // 添加安全连接器。
  ]

  return includeMockConnector
    ? [
        ...baseConnectors,
        mock({
          features: {},
          accounts: [PLAYWRIGHT_CONNECT_ADDRESS],
        }),
      ]
    // 如果需要 mock 连接器，则将其添加到数组中。

    : baseConnectors
  // 返回基础连接器数组。
}

function createWagmiConfig(params: {
  /** The connector list to use. */
  connectors: any[],
  /** Optional custom `onFetchResponse` handler – defaults to `defaultOnFetchResponse`. */
  onFetchResponse?: (response: Response, chain: Chain, url: string) => void
}): Config<typeof ORDERED_EVM_CHAINS> {
  // 创建一个函数，接受连接器列表和可选的响应处理器，返回 wagmi 配置。

  const { connectors, onFetchResponse = defaultOnFetchResponse } = params

  return createConfig({
    chains: getNonEmptyArrayOrThrow(ORDERED_EVM_CHAINS),
    // 确保链数组非空。

    connectors,
    // 使用提供的连接器列表。

    client({ chain }) {
      return createClient({
        chain,
        // 创建客户端配置，传递当前链信息。

        batch: { multicall: true },
        pollingInterval: 12_000,
        // 设置轮询间隔。

        transport: fallback(
          orderedTransportUrls(chain).map((url) =>
            http(url, { onFetchResponse: (response) => onFetchResponse(response, chain, url) }),
          ),
        ),
        // 设置传输方式为后备，处理各个 RPC URL。
      })
    },
  })
}

// eslint-disable-next-line max-params
const defaultOnFetchResponse = (response: Response, chain: Chain, url: string) => {
  // 默认的响应处理函数，对 RPC 响应进行检查。

  if (response.status !== 200) {
    const message = `RPC provider returned non-200 status: ${response.status}`

    // 仅对测试链发出警告
    if (isTestnetChain(chain.id)) {
      logger.warn('wagmiConfig.ts', 'client', message, {
        extra: {
          chainId: chain.id,
          url,
        },
      })
    } else {
      // 为主网链记录错误以便修复
      logger.error(new Error(message), {
        extra: {
          chainId: chain.id,
          url,
        },
        tags: {
          file: 'wagmiConfig.ts',
          function: 'client',
        },
      })
    }
  }
}

const defaultConnectors = createWagmiConnectors({
  includeMockConnector: isPlaywrightEnv(),
})
// 创建默认连接器配置，根据当前环境决定是否包含 mock 连接器。

export const wagmiConfig = createWagmiConfig({ connectors: defaultConnectors })
// 创建 wagmi 配置，使用默认连接器。

declare module 'wagmi' {
  // 扩展 wagmi 模块声明。
  interface Register {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    config: typeof wagmiConfig
  }
}