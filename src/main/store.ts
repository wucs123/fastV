/**
 * 持久化配置存储
 * 使用 electron-store 管理应用配置和订阅数据
 * @AIGenerated
 */
import Store from 'electron-store'
import { AppConfig, DEFAULT_CONFIG, Subscription, ProxyNode } from '@shared/types'

interface StoreSchema {
  config: AppConfig
  subscriptions: Subscription[]
}

/**
 * 配置存储管理器
 * 封装 electron-store，提供类型安全的配置读写
 */
export class ConfigStore {
  private store: Store<StoreSchema>

  constructor() {
    this.store = new Store<StoreSchema>({
      name: 'fastv-config',
      defaults: {
        config: DEFAULT_CONFIG,
        subscriptions: []
      }
    })
  }

  /** 获取应用配置 */
  getConfig(): AppConfig {
    return this.store.get('config')
  }

  /** 更新应用配置 */
  setConfig(partial: Partial<AppConfig>): AppConfig {
    const current = this.getConfig()
    const updated = { ...current, ...partial }
    this.store.set('config', updated)
    return updated
  }

  /** 重置配置为默认值 */
  resetConfig(): AppConfig {
    this.store.set('config', DEFAULT_CONFIG)
    return DEFAULT_CONFIG
  }

  /** 获取所有订阅 */
  getSubscriptions(): Subscription[] {
    return this.store.get('subscriptions')
  }

  /** 添加订阅 */
  addSubscription(sub: Subscription): void {
    const subs = this.getSubscriptions()
    subs.push(sub)
    this.store.set('subscriptions', subs)
  }

  /** 更新订阅 */
  updateSubscription(sub: Subscription): void {
    const subs = this.getSubscriptions()
    const index = subs.findIndex((s) => s.id === sub.id)
    if (index >= 0) {
      subs[index] = sub
      this.store.set('subscriptions', subs)
    }
  }

  /** 删除订阅 */
  deleteSubscription(id: string): void {
    const subs = this.getSubscriptions().filter((s) => s.id !== id)
    this.store.set('subscriptions', subs)
  }

  /** 获取所有节点（来自所有订阅） */
  getAllNodes(): ProxyNode[] {
    return this.getSubscriptions().flatMap((s) => s.nodes)
  }

  /** 根据 ID 查找节点 */
  findNode(nodeId: string): ProxyNode | undefined {
    return this.getAllNodes().find((n) => n.id === nodeId)
  }
}
