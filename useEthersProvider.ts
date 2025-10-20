import { Web3Provider } from '@ethersproject/providers'
// 从 ethers 项目导入 Web3Provider 类，用于与以太坊及兼容区块链进行交互。

import { useAccount } from 'hooks/useAccount'
// 从自定义 hooks 中导入 useAccount，获取当前用户的钱包账户信息。

import { useMemo } from 'react'
// 从 React 中导入 useMemo，用于优化性能，避免不必要的重复计算。

import type { Chain, Client, Transport } from 'viem'
// 从 viem 包中导入类型 Chain、Client 和 Transport，用于定义 TypeScript 类型。

import { useClient, useConnectorClient } from 'wagmi'
// 从 wagmi 库中导入 useClient 和 useConnectorClient hooks，用于与链客户端交互。

const providers = new WeakMap<Client, Web3Provider>()
// 创建一个 WeakMap，存储 viem Client 到 Web3Provider 的映射关系，便于管理 Web3Provider 实例。

export function clientToProvider(client?: Client<Transport, Chain>, chainId?: number) {
  // 定义一个函数，该函数将 viem Client 转换为 ethers.js 的 Web3Provider。
  
  if (!client) {
    return undefined
  }
  // 如果客户端未定义，返回 undefined。

  const { chain, transport } = client
  // 从 client 中提取链信息和传输信息。

  const ensAddress = chain.contracts?.ensRegistry?.address
  // 获取链上 ENS 合约地址，如果存在的话。

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
  const network = chain
    ? {
        chainId: chain.id,
        name: chain.name,
        ensAddress,
      }
    : chainId
      ? { chainId, name: 'Unsupported' }
      : undefined
  // 构建网络信息对象，如果 chain 存在，则使用它的信息；否则，如果 chainId 存在，则使用 'Unsupported' 作为链名。

  if (!network) {
    return undefined
  }
  // 如果 network 信息未定义，返回 undefined。

  if (providers.has(client)) {
    // 如果 providers 已存在该 client
    return providers.get(client)
    // 返回该 client 关联的 Web3Provider。
  } else {
    const provider = new Web3Provider(transport, network)
    // 创建新的 Web3Provider 实例，使用传输和网络信息。
    
    providers.set(client, provider)
    // 将新的 Web3Provider 存入 providers 映射中。
    
    return provider
    // 返回新创建的 Web3Provider。
  }
}

/** Hook to convert a viem Client to an ethers.js Provider with a default disconnected Network fallback. */
export function useEthersProvider({ chainId }: { chainId?: number } = {}) {
  // 定义一个 hook，将 viem Client 转换为 ethers.js 的 Web3Provider。
  
  const account = useAccount()
  // 获取当前用户的账户信息。

  const { data: client } = useConnectorClient({ chainId })
  // 获取与当前链 ID 关联的 viem Client 实例。

  const disconnectedClient = useClient({ chainId })
  // 获取未连接状态下的 Client 实例。

  return useMemo(
    () => clientToProvider(account.chainId !== chainId ? disconnectedClient : (client ?? disconnectedClient), chainId),
    // 使用 useMemo 来避免不必要的重新计算，根据账户的链 ID 判断使用哪个 Client，返回相应的 Web3Provider。
    [account.chainId, chainId, client, disconnectedClient],
    // 仅在这些依赖项变化时才重新计算。
  )
}

/** Hook to convert a connected viem Client to an ethers.js Provider. */
export function useEthersWeb3Provider({ chainId }: { chainId?: number } = {}) {
  // 定义一个 hook，将连接的 viem Client 转换为 ethers.js 的 Web3Provider。

  const { data: client } = useConnectorClient({ chainId })
  // 获取与当前链 ID 关联的 viem Client 实例。

  return useMemo(() => clientToProvider(client, chainId), [chainId, client])
  // 使用 useMemo 返回 Web3Provider，根据 client 和 chainId 变化进行重新计算。
}
