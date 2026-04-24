/**
 * 节点管理页面
 * 展示订阅列表和节点列表，支持添加订阅、测速、选择节点
 * @AIGenerated
 */
import { useState } from 'react'
import {
  Plus,
  RefreshCw,
  Trash2,
  Zap,
  Check,
  Signal,
  Globe,
  ChevronDown,
  ChevronRight,
  Link
} from 'lucide-react'
import { useAppStore } from '../stores/app-store'
import type { ProxyNode, Subscription } from '@shared/types'

/**
 * 节点管理页面组件
 */
function Servers(): JSX.Element {
  const subscriptions = useAppStore((s) => s.subscriptions)
  const config = useAppStore((s) => s.config)
  const setSubscriptions = useAppStore((s) => s.setSubscriptions)
  const setNodes = useAppStore((s) => s.setNodes)
  const [showAddModal, setShowAddModal] = useState(false)
  const [expandedSubs, setExpandedSubs] = useState<Set<string>>(new Set())
  const [testingNodes, setTestingNodes] = useState<Set<string>>(new Set())

  /** 展开/折叠订阅 */
  const toggleSubscription = (id: string): void => {
    const next = new Set(expandedSubs)
    if (next.has(id)) {
      next.delete(id)
    } else {
      next.add(id)
    }
    setExpandedSubs(next)
  }

  /** 更新订阅 */
  const handleUpdateSubscription = async (id: string): Promise<void> => {
    try {
      await window.api.updateSubscription(id)
      const [subs, nodes] = await Promise.all([
        window.api.getSubscriptions(),
        window.api.getNodes()
      ])
      setSubscriptions(subs)
      setNodes(nodes)
    } catch (e) {
      console.error('Update subscription failed:', e)
    }
  }

  /** 删除订阅 */
  const handleDeleteSubscription = async (id: string): Promise<void> => {
    try {
      await window.api.deleteSubscription(id)
      const [subs, nodes] = await Promise.all([
        window.api.getSubscriptions(),
        window.api.getNodes()
      ])
      setSubscriptions(subs)
      setNodes(nodes)
    } catch (e) {
      console.error('Delete subscription failed:', e)
    }
  }

  /** 选择节点 */
  const handleSelectNode = async (nodeId: string): Promise<void> => {
    try {
      await window.api.selectNode(nodeId)
      const config = await window.api.getConfig()
      useAppStore.getState().setConfig(config)
    } catch (e) {
      console.error('Select node failed:', e)
    }
  }

  /** 测试全部延迟 */
  const handleTestAllLatency = async (): Promise<void> => {
    try {
      await window.api.testLatency()
    } catch (e) {
      console.error('Test latency failed:', e)
    }
  }

  /** 测试单个节点延迟 */
  const handleTestNodeLatency = async (nodeId: string): Promise<void> => {
    setTestingNodes((prev) => new Set(prev).add(nodeId))
    try {
      await window.api.testLatency(nodeId)
    } catch (e) {
      console.error('Test node latency failed:', e)
    } finally {
      setTestingNodes((prev) => {
        const next = new Set(prev)
        next.delete(nodeId)
        return next
      })
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* 页头 */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">节点管理</h1>
        <div className="flex items-center gap-2">
          <button onClick={handleTestAllLatency} className="btn-secondary flex items-center gap-1.5 text-sm">
            <Zap size={14} />
            测速
          </button>
          <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-1.5 text-sm">
            <Plus size={14} />
            添加订阅
          </button>
        </div>
      </div>

      {/* 订阅列表 */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {subscriptions.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400 dark:text-white">
            <Link size={48} className="mb-4 opacity-50" />
            <p className="text-lg mb-2">暂无订阅</p>
            <p className="text-sm">点击右上角添加订阅链接</p>
          </div>
        ) : (
          subscriptions.map((sub) => (
            <SubscriptionGroup
              key={sub.id}
              subscription={sub}
              expanded={expandedSubs.has(sub.id)}
              selectedNodeId={config?.selectedNodeId || null}
              testingNodes={testingNodes}
              onToggle={() => toggleSubscription(sub.id)}
              onUpdate={() => handleUpdateSubscription(sub.id)}
              onDelete={() => handleDeleteSubscription(sub.id)}
              onSelectNode={handleSelectNode}
              onTestNode={handleTestNodeLatency}
            />
          ))
        )}
      </div>

      {/* 添加订阅弹窗 */}
      {showAddModal && <AddSubscriptionModal onClose={() => setShowAddModal(false)} />}
    </div>
  )
}

/** 订阅分组组件 Props */
interface SubscriptionGroupProps {
  subscription: Subscription
  expanded: boolean
  selectedNodeId: string | null
  testingNodes: Set<string>
  onToggle: () => void
  onUpdate: () => void
  onDelete: () => void
  onSelectNode: (nodeId: string) => void
  onTestNode: (nodeId: string) => void
}

/**
 * 订阅分组组件
 */
function SubscriptionGroup({
  subscription,
  expanded,
  selectedNodeId,
  testingNodes,
  onToggle,
  onUpdate,
  onDelete,
  onSelectNode,
  onTestNode
}: SubscriptionGroupProps): JSX.Element {
  return (
    <div className="card overflow-hidden">
      {/* 订阅头部 */}
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-100/80 dark:hover:bg-white/3 transition-colors"
        onClick={onToggle}
      >
        {expanded ? (
          <ChevronDown size={16} className="text-slate-500 dark:text-white" />
        ) : (
          <ChevronRight size={16} className="text-slate-500 dark:text-white" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-700 dark:text-white truncate">{subscription.name}</p>
          <p className="text-xs text-slate-400 dark:text-white">
            {subscription.nodes.length} 个节点 · 更新于{' '}
            {new Date(subscription.updatedAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={onUpdate}
            className="p-1.5 rounded-lg hover:bg-slate-200/80 dark:hover:bg-white/5 text-slate-400 dark:text-white hover:text-slate-700 dark:hover:text-white transition-colors"
            title="更新订阅"
          >
            <RefreshCw size={14} />
          </button>
          <button
            onClick={onDelete}
            className="p-1.5 rounded-lg hover:bg-red-500/10 text-slate-400 dark:text-white hover:text-red-400 transition-colors"
            title="删除订阅"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* 节点列表 */}
      {expanded && (
        <div className="border-t border-slate-200 dark:border-white/5">
          {subscription.nodes.map((node) => (
            <NodeItem
              key={node.id}
              node={node}
              isSelected={node.id === selectedNodeId}
              isTesting={testingNodes.has(node.id)}
              onSelect={() => onSelectNode(node.id)}
              onTestLatency={() => onTestNode(node.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

/** 节点项 Props */
interface NodeItemProps {
  node: ProxyNode
  isSelected: boolean
  isTesting: boolean
  onSelect: () => void
  onTestLatency: () => void
}

/**
 * 单个节点项组件
 */
function NodeItem({ node, isSelected, isTesting, onSelect, onTestLatency }: NodeItemProps): JSX.Element {
  /** 延迟颜色 */
  const getLatencyColor = (ms: number): string => {
    if (ms < 0) return 'text-red-400'
    if (ms < 100) return 'text-green-400'
    if (ms < 300) return 'text-yellow-400'
    return 'text-orange-400'
  }

  return (
    <div
      className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
        isSelected ? 'bg-accent/10' : 'hover:bg-slate-100/90 dark:hover:bg-white/3'
      }`}
      onClick={onSelect}
    >
      {/* 选中标记 */}
      <div
        className={`w-5 h-5 rounded-full flex items-center justify-center border transition-colors ${
          isSelected
            ? 'bg-accent border-accent'
            : 'border-slate-300 dark:border-white/20'
        }`}
      >
        {isSelected && <Check size={12} className="text-white" />}
      </div>

      {/* 协议图标 */}
      <Globe size={14} className="text-slate-400 dark:text-white shrink-0" />

      {/* 节点名称 */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-slate-600 dark:text-white truncate">{node.name}</p>
        <p className="text-[11px] text-slate-400 dark:text-white">{node.protocol.toUpperCase()}</p>
      </div>

      {/* 延迟 */}
      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {node.latency !== undefined && (
          <span className={`text-xs font-mono ${getLatencyColor(node.latency)}`}>
            {node.latency < 0 ? '超时' : `${node.latency}ms`}
          </span>
        )}
        <button
          onClick={onTestLatency}
          className="p-1 rounded hover:bg-slate-200/80 dark:hover:bg-white/5 text-slate-400 dark:text-white hover:text-slate-700 dark:hover:text-white transition-colors"
          title="测速"
        >
          {isTesting ? (
            <Signal size={12} className="animate-pulse" />
          ) : (
            <Signal size={12} />
          )}
        </button>
      </div>
    </div>
  )
}

/** 添加订阅弹窗 Props */
interface AddSubscriptionModalProps {
  onClose: () => void
}

/**
 * 添加订阅弹窗
 */
function AddSubscriptionModal({ onClose }: AddSubscriptionModalProps): JSX.Element {
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const setSubscriptions = useAppStore((s) => s.setSubscriptions)
  const setNodes = useAppStore((s) => s.setNodes)

  const handleSubmit = async (): Promise<void> => {
    if (!name.trim() || !url.trim()) return
    setError('')
    setLoading(true)
    try {
      await window.api.addSubscription(name.trim(), url.trim())
      const [subs, nodes] = await Promise.all([
        window.api.getSubscriptions(),
        window.api.getNodes()
      ])
      setSubscriptions(subs)
      setNodes(nodes)
      onClose()
    } catch (e) {
      console.error('Add subscription failed:', e)
      setError(e instanceof Error ? e.message : '添加失败，请检查订阅地址格式')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="card w-[420px] p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">添加订阅</h2>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-slate-500 dark:text-white mb-1.5">名称</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例：我的订阅"
              className="input-field w-full"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm text-slate-500 dark:text-white mb-1.5">订阅地址</label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://... 或 hysteria2://..."
              className="input-field w-full"
            />
          </div>
        </div>

        {error && <p className="mt-3 text-xs text-red-400/90">{error}</p>}

        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="btn-secondary text-sm">
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading || !name.trim() || !url.trim()}
            className="btn-primary text-sm"
          >
            {loading ? '添加中...' : '添加'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default Servers
