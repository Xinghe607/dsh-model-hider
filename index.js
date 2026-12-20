import z from '@deepseek-ai/schemastery'

export const name = 'dsh-model-hider'

export const inject = ['llm']

/**
 * Provider route ids whose whole group is hidden from the model list.
 * The value is the display name shown on the management page, so a hidden
 * group can still be listed and restored after it leaves the provider
 * directory.
 */
export const Config = z.object({
  hidden: z.dict(z.string()).default({}).volatile(),
})

/**
 * Filter the LLM registry's provider directory without touching the
 * configured provider profiles: all credentials, models and base URLs stay
 * exactly as the user configured them, they are just not listed while hidden.
 */
export function apply(ctx, config) {
  const llm = ctx.llm
  if (llm === undefined) return

  // `ctx.llm` is a traceable proxy. Patch the raw target so the Typert gateway
  // (which reads the original service instance) sees the filtered methods too.
  const raw = llm[Symbol.for('cordis.original')] ?? llm

  const readHidden = () => {
    const value = config?.hidden
    const snapshot = value && typeof value.get === 'function' ? value.get() : value
    return snapshot && typeof snapshot === 'object' ? snapshot : {}
  }
  const hiddenIds = () => new Set(Object.keys(readHidden()))

  const filterProviders = (value) => {
    if (!Array.isArray(value)) return value
    const hidden = hiddenIds()
    if (hidden.size === 0) return value
    return value.filter((item) => {
      const id = item && typeof item === 'object' ? (item.id ?? item.provider) : undefined
      return typeof id !== 'string' || !hidden.has(id)
    })
  }

  const originalListProviders = raw.listProviders
  const originalListConfigurableProviders = raw.listConfigurableProviders

  const listProviders = function (...args) {
    return filterProviders(Reflect.apply(originalListProviders, raw, args))
  }
  const listConfigurableProviders = function (...args) {
    return filterProviders(Reflect.apply(originalListConfigurableProviders, raw, args))
  }

  raw.listProviders = listProviders
  raw.listConfigurableProviders = listConfigurableProviders

  ctx.effect(() => () => {
    if (raw.listProviders === listProviders) delete raw.listProviders
    if (raw.listConfigurableProviders === listConfigurableProviders) delete raw.listConfigurableProviders
  })

  // 其他插件（如 vision-router 的「+ 自动识图」孪生组）会从 llm.listProviders()
  // 推导要暴露的 provider；隐藏状态一变就发一次 adapters-updated，让它们按新
  // 目录重算并撤掉对应孪生组。
  const announce = () => {
    try { ctx.emit('llm/adapters-updated') } catch {}
  }
  ctx.on('settings/document-updated', (ns) => {
    if (ns === 'dsh-model-hider') announce()
  })
  // 启动时插件顺序在我们之后才生效：先通知一次，补偿启动早期基于未过滤目录
  // 建立起来的派生 provider（尤其是孪生组）。
  Promise.resolve().then(announce)

  // Keep our own settings namespace out of the auto-generated settings form;
  // the dedicated "模型组管理" page in the browser half is the editor.
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
