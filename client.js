console.log('[dsh-model-hider] client module requested');
window.__ModuleLoader__.load({
  id: '@local/dsh-model-hider',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback } = React;
    const NS = 'dsh-model-hider';

    const zh = {
      section: '模型组管理',
      panel: '模型组管理',
      sectionDesc: '按「模型」页中的一块块分组临时隐藏整个模型组。隐藏后该组不再出现在「模型」设置页和对话的模型列表里；配置、密钥和模型都原样保留，随时可恢复。',
      hide: '隐藏',
      show: '恢复',
      hidden: '已隐藏',
      visible: '显示中',
      loading: '正在读取模型组…',
      empty: '没有可管理的模型组',
      failed: '操作失败',
      busy: '处理中…',
      noNamespace: '模型组插件的设置尚未就绪，请刷新页面后重试'
    };
    const en = {
      section: 'Model groups',
      panel: 'Model groups',
      sectionDesc: 'Temporarily hide a whole model group (one block on the Models page). A hidden group disappears from the Models settings page and the composer model list; its configuration, credentials and models stay untouched and can be restored at any time.',
      hide: 'Hide',
      show: 'Restore',
      hidden: 'Hidden',
      visible: 'Visible',
      loading: 'Loading model groups…',
      empty: 'No model groups to manage',
      failed: 'Operation failed',
      busy: 'Working…',
      noNamespace: 'The model-group settings are not ready yet; refresh the page and try again'
    };

    const styles = `
      .dsh-model-group-hider-root{font-family:var(--dsw-font-family);font-size:14px;color:var(--dsw-alias-label-primary);display:flex;flex-direction:column;gap:10px;padding:4px 2px}
      .dsh-model-group-hider-root *{box-sizing:border-box}
      .dsh-model-group-hider-title{font-size:15px;line-height:22px;font-weight:600;color:var(--dsw-alias-label-primary)}
      .dsh-model-group-hider-desc{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);margin:0}
      .dsh-model-group-hider-status{font-size:12px;line-height:18px;color:var(--dsw-alias-label-caption);min-height:18px}
      .dsh-model-group-hider-status.error{color:var(--dsw-alias-state-error-primary)}
      .dsh-model-group-hider-list{display:flex;flex-direction:column;gap:8px}
      .dsh-model-group-hider-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-layer-2)}
      .dsh-model-group-hider-row.is-hidden{opacity:.72}
      .dsh-model-group-hider-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
      .dsh-model-group-hider-name{font-size:13px;line-height:19px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .dsh-model-group-hider-row.is-hidden .dsh-model-group-hider-name{color:var(--dsw-alias-label-caption);text-decoration:line-through}
      .dsh-model-group-hider-meta{font-size:11px;line-height:16px;color:var(--dsw-alias-label-caption)}
      .dsh-model-group-hider-switch{flex:none;position:relative;width:34px;height:20px;border-radius:999px;border:0;background:var(--dsw-alias-border-l2);cursor:pointer;transition:background .18s ease;padding:0}
      .dsh-model-group-hider-switch[aria-checked="false"]{background:var(--dsw-alias-interactive-bg-success,var(--dsw-alias-state-success-primary))}
      .dsh-model-group-hider-switch-knob{position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-bg-layer-2);box-shadow:var(--dsw-elevation-panel);transition:transform .18s cubic-bezier(.2,.8,.2,1)}
      .dsh-model-group-hider-switch[aria-checked="false"] .dsh-model-group-hider-switch-knob{transform:translateX(14px)}
      .dsh-model-group-hider-switch:disabled{opacity:.5;cursor:default}
      .dsh-model-group-hider-switch:focus-visible{outline:2px solid var(--dsw-focus-ring-color);outline-offset:2px}
      .dsh-model-group-hider-empty{padding:12px 8px;font-size:12px;color:var(--dsw-alias-label-caption)}
    `;

    /** 左侧栏入口图标：闭眼/隐藏语义的 SVG。 */
    function Icon({ size }) {
      const s = size || 16;
      return h('svg', {
        width: s, height: s, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true', focusable: 'false'
      },
        h('path', { d: 'M2.5 12.5S6 6.5 12 6.5s9.5 6 9.5 6-3.5 6-9.5 6S2.5 18.5 2.5 18.5z' }),
        h('path', { d: 'M12 15.2a3.2 3.2 0 0 0 3.2-3.2' }),
        h('path', { d: 'M3.5 3.5l17 17' }));
    }

    function pickOk(response) {
      if (!response || response.ok === false) {
        throw new Error(response && response.error ? `${response.error.code}: ${response.error.message}` : 'remote call failed');
      }
      return response.value;
    }

    const listeners = new Set();
    function notify() {
      for (const fn of [...listeners]) {
        try { fn(); } catch {}
      }
    }

    function rank(id) {
      return id === 'deepseek-account' ? 0 : id === 'deepseek-official' ? 1 : 2;
    }

    function valueAt(value, path) {
      let current = value;
      for (const key of path) {
        if (current === null || current === undefined || typeof current !== 'object') return undefined;
        current = current[key];
      }
      return current;
    }

    async function fetchState(remote) {
      const results = await Promise.all([
        remote.settings.describe(),
        remote.llm.listProviders(),
        remote.llm.listConfigurableProviders()
      ]);
      const desc = pickOk(results[0]);
      const providers = pickOk(results[1]) || [];
      const directory = pickOk(results[2]) || [];
      const namespaces = new Map((desc.namespaces || []).map(view => [view.ns, view]));
      const ns = namespaces.get(NS);
      const hidden = (ns && ns.value && ns.value.hidden) || {};
      const hiddenIds = new Set(Object.keys(hidden));
      const active = new Set(providers.map(p => p.id));
      const rows = [];
      // 与「模型」设置页同一判据：只有配置了该 provider 的目录条目才会显示为一块。
      for (const entry of directory) {
        const view = namespaces.get(entry.settingsNs);
        const path = Array.isArray(entry.settingsPath) ? entry.settingsPath : [];
        const configured = view !== undefined && (path.length === 0 || valueAt(view.value, path) !== undefined);
        if (!configured) continue;
        rows.push({
          id: entry.provider,
          label: entry.displayName || entry.provider,
          active: active.has(entry.provider)
        });
      }
      const known = new Set(rows.map(row => row.id));
      // 已隐藏的组在过滤后的目录里已经不在了，从自己的记录恢复出来以便还原。
      for (const [id, label] of Object.entries(hidden)) {
        if (known.has(id)) continue;
        rows.push({ id, label: typeof label === 'string' && label ? label : id, active: false });
      }
      rows.sort((a, b) => rank(a.id) - rank(b.id));
      for (const row of rows) row.hidden = hiddenIds.has(row.id);
      return { rows, hasNamespace: !!ns };
    }

    function Section({ t, remoteRef }) {
      const [rows, setRows] = useState([]);
      const [status, setStatus] = useState('');
      const [busy, setBusy] = useState(false);
      const [loaded, setLoaded] = useState(false);

      const load = useCallback(async () => {
        try {
          const remote = remoteRef.current;
          if (!remote) return;
          const state = await fetchState(remote);
          if (!state.hasNamespace) throw new Error(t('noNamespace'));
          setRows(state.rows);
          setLoaded(true);
          setStatus('');
        } catch (error) {
          setStatus(String((error && error.message) || error));
        }
      }, [t]);
      useEffect(() => {
        const remote = remoteRef.current;
        const refresh = () => { load(); };
        listeners.add(refresh);
        // 事件订阅放在组件内：apply 阶段 remote 可能尚未挂载，这里等它就绪再订阅。
        if (remote) {
          const disposers = [
            remote.$on('settings/document-updated', () => notify()),
            remote.$on('llm/adapters-updated', () => notify()),
            remote.$on('llm/models-updated', () => notify())
          ];
          load();
          return () => {
            listeners.delete(refresh);
            for (const dispose of disposers) {
              try { dispose(); } catch {}
            }
          };
        }
        listeners.delete(refresh);
        return () => { listeners.delete(refresh); };
      }, [load, remoteRef]);

      const toggle = useCallback(async (row) => {
        if (busy) return;
        setBusy(true);
        setStatus('');
        try {
          const remote = remoteRef.current;
          if (!remote) return;
          const desc = pickOk(await remote.settings.describe());
          const ns = (desc.namespaces || []).find(n => n.ns === NS);
          if (!ns) throw new Error(t('noNamespace'));
          const hidden = Object.assign({}, (ns.value && ns.value.hidden) || {});
          if (row.hidden) delete hidden[row.id];
          else hidden[row.id] = row.label || row.id;
          pickOk(await remote.settings.replace(NS, { hidden }, ns.revision));
          await load();
        } catch (error) {
          setStatus(String((error && error.message) || error));
        } finally {
          setBusy(false);
        }
      }, [busy, load, t]);

      return h('div', { className: 'dsh-model-group-hider-root' },
        h('style', null, styles),
        h('div', { className: 'dsh-model-group-hider-title' }, t('panel')),
        h('p', { className: 'dsh-model-group-hider-desc' }, t('sectionDesc')),
        h('div', { className: 'dsh-model-group-hider-status', role: 'status' },
          busy ? t('busy') : (status ? '' : (!loaded ? t('loading') : ''))),
        h('div', { className: 'dsh-model-group-hider-list' },
          rows.length
            ? rows.map(row => h('div', {
                key: row.id,
                className: `dsh-model-group-hider-row${row.hidden ? ' is-hidden' : ''}`
              },
                h('div', { className: 'dsh-model-group-hider-main' },
                  h('span', { className: 'dsh-model-group-hider-name', title: row.id }, row.label),
                  h('span', { className: 'dsh-model-group-hider-meta' }, row.hidden ? t('hidden') : t('visible'))),
                h('button', {
                  type: 'button',
                  className: 'dsh-model-group-hider-switch',
                  role: 'switch',
                  'aria-checked': String(row.hidden),
                  'aria-label': `${row.label}: ${row.hidden ? t('show') : t('hide')}`,
                  title: row.hidden ? t('show') : t('hide'),
                  disabled: busy,
                  onClick: () => { toggle(row); }
                },
                  h('span', { className: 'dsh-model-group-hider-switch-knob' }))
              ))
            : h('div', { className: 'dsh-model-group-hider-empty' }, t('empty'))),
        status
          ? h('div', { className: 'dsh-model-group-hider-status error', role: 'alert' }, t('failed') + ': ' + status)
          : null);
    }

    return {
      inject: ['slots', 'locale', 'remote', 'remote.settings', 'remote.llm'],
      apply(ctx) {
        console.log('[dsh-model-hider] apply start');
        // apply(ctx) 的 ctx 不会进入组件作用域，远程服务通过模块级引用桥接。
        const remoteRef = { current: undefined };
        ctx.effect(() => { remoteRef.current = ctx.remote; });
        ctx.effect(() => ctx.locale.register(NS, { zh, en }));
        const t = ctx.locale.bind(NS);

        ctx.effect(() => {
          const disposers = [
            ctx.remote.$on('settings/document-updated', () => notify()),
            ctx.remote.$on('llm/adapters-updated', () => notify()),
            ctx.remote.$on('llm/models-updated', () => notify()),
            ctx.on('connection/reset', () => notify())
          ];
          return () => {
            for (const dispose of disposers) {
              try { dispose(); } catch {}
            }
          };
        });

        // 入口在左侧栏：main 面板页 + sidebar.panellist 图标行（同一 id）。
        ctx.slots.inject('main', () => { console.log('[dsh-model-hider] main registered'); return ctx.slots.register({
          name: 'main',
          key: 'model-groups',
          locale: NS,
          inject: () => ({ t, remoteRef })
        }, Section); });
        ctx.slots.inject('sidebar.panellist', () => { console.log('[dsh-model-hider] panellist registered'); return ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'model-groups',
          order: 20,
          locale: NS,
          label: () => t('panel')
        }, Icon); });
        // 兜底入口：设置页里的独立一节（已验证可用的注册面）。
        ctx.slots.inject('settings.section', () => { console.log('[dsh-model-hider] settings.section registered'); return ctx.slots.register({
          name: 'settings.section',
          id: 'model-groups',
          order: 11,
          label: () => t('section'),
          inject: () => ({ t, remoteRef })
        }, Section); });
      }
    };
  }
});
