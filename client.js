window.__ModuleLoader__.load({
  id: '@local/dsh-lan-access',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const dictionaries = {
      zh: {
        title: '家庭局域网访问', host: '监听地址', port: '局域网端口', save: '保存端口',
        reload: '刷新状态和链接', copy: '复制完整网址', token: 'Token 登录网址',
        hint: '仅限可信家庭网络。HTTP 未加密；持有下方链接的人拥有主机权限，请勿公开分享。链接仅存于本页内存，Host 重启后需要刷新。',
        portHint: '允许 1024–65535。保存只重载局域网监听器，不重启 Desktop。旧端口的远程页面会断开，请用新地址重连；防火墙规则需同步调整。',
        saved: '端口已保存。请刷新链接，并确认新端口可达。', copied: '完整登录网址已复制，请妥善保管。',
        copyFailed: '自动复制不可用：请选中完整网址手动复制。', failed: '读取或保存失败，请刷新后重试。',
        invalid: '请输入 1024–65535 的整数端口。', loading: '正在读取…', unavailable: '连接或配置未就绪；请稍后刷新。',
        tokenUnavailable: '原生 Token 链接暂不可用，请刷新，或使用 DSH 原生配对。',
        address: '不含凭据的访问地址', local: '更换监听 IP 时，还需在 Connection 配置的 trustedHosts 中加入该 IP。',
      },
      en: {
        title: 'Home LAN access', host: 'Listen address', port: 'LAN port', save: 'Save port',
        reload: 'Refresh status and link', copy: 'Copy full URL', token: 'Token login URL',
        hint: 'Trusted home networks only. HTTP is unencrypted. Anyone holding this link has owner access. Keep it private. The URL lives only in page memory; refresh after a Host restart.',
        portHint: '1024–65535. Saving reloads only the LAN listener, not Desktop. Clients on the old port disconnect; reconnect at the new address and update firewall rules.',
        saved: 'Port saved. Refresh the link and verify the new port is reachable.', copied: 'Full login URL copied. Keep it private.',
        copyFailed: 'Automatic copy unavailable. Select the full URL and copy it manually.', failed: 'Read or save failed. Refresh and try again.',
        invalid: 'Enter an integer port from 1024 to 65535.', loading: 'Loading…', unavailable: 'Connection or settings not ready. Try refreshing.',
        tokenUnavailable: 'Native Token URL unavailable. Refresh or use native DSH pairing.',
        address: 'Access address without credentials', local: 'When changing the listen IP, also add it to Connection trustedHosts.',
      },
    }
    const css = '.lan-access{max-width:760px;color:var(--dsw-alias-label-primary);padding:20px;display:grid;gap:16px}.lan-access h2,.lan-access p{margin:0}.lan-access p{line-height:1.6;color:var(--dsw-alias-label-secondary)}.lan-access label{display:grid;gap:8px}.lan-access input,.lan-access button{font:inherit;color:inherit;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1);padding:8px 12px;min-width:0}.lan-access button{cursor:pointer}.lan-access button:disabled{opacity:.5;cursor:default}.lan-access input[type=number]{width:150px}.lan-access .lan-buttons{display:flex;flex-wrap:wrap;gap:8px}.lan-access .lan-error{color:var(--dsw-alias-state-error-primary)}.lan-access .lan-notice{color:var(--dsw-alias-state-success-primary)}.lan-access code{overflow-wrap:anywhere}'
    return {
      inject: ['slots', 'locale', 'remote', 'connection'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register('lanAccess', dictionaries))
        ctx.inject(['remote.settings', 'remote.remoteConnection'], scope => {
          function Page({t}) {
            const [config, setConfig] = React.useState(null)
            const [port, setPort] = React.useState('')
            const [url, setUrl] = React.useState('')
            const [busy, setBusy] = React.useState(false)
            const [notice, setNotice] = React.useState('')
            const [error, setError] = React.useState('')
            const input = React.useRef(null)
            const generation = React.useRef(0)
            const live = React.useRef(false)
            async function load() {
              const g = ++generation.current
              setUrl(''); setError(''); setNotice(''); setBusy(true)
              try {
                const result = await scope.remote.settings.describe()
                if (!result.ok) throw Error()
                const own = result.value.namespaces.find(d => d.ns === 'dsh-lan-access' || d.ns.endsWith(':dsh-lan-access'))
                if (!own) throw Error()
                if (!live.current || g !== generation.current) return
                setConfig({...own, writable: result.value.writable !== false})
                setPort(String(own.value.port))
                const link = await scope.remote.remoteConnection.loginUrl()
                if (!live.current || g !== generation.current) return
                if (!link.ok) { setError(t('tokenUnavailable')); return }
                const lan = new URL(link.value)
                if (!lan.searchParams.get('token') || !['http:', 'https:'].includes(lan.protocol)) throw Error()
                lan.protocol = 'http:'; lan.hostname = own.value.host; lan.port = String(own.value.port)
                lan.pathname = '/'; lan.hash = ''; lan.username = ''; lan.password = ''
                setUrl(lan.href)
              } catch { if (live.current && g === generation.current) setError(t('failed')) }
              finally { if (live.current && g === generation.current) setBusy(false) }
            }
            React.useEffect(() => {
              live.current = true
              void load()
              const off = scope.on('connection/reset', () => {
                ++generation.current; setUrl(''); setConfig(null); setBusy(false); setError(t('unavailable'))
              })
              return () => { live.current = false; ++generation.current; off() }
            }, [])
            async function save() {
              const value = Number(port)
              if (!/^\d+$/.test(port) || !Number.isInteger(value) || value < 1024 || value > 65535) { setError(t('invalid')); return }
              setBusy(true); setUrl(''); setError(''); setNotice(''); const g = ++generation.current
              try {
                const result = await scope.remote.settings.mutate(config.ns, [{op:'set',path:['port'],value}], config.revision)
                if (!result.ok) throw Error()
                if (live.current && g === generation.current) { setConfig(null); setNotice(t('saved')) }
              } catch { if (live.current && g === generation.current) setError(t('failed')) }
              finally { if (live.current && g === generation.current) setBusy(false) }
            }
            async function copy() {
              setError(''); setNotice('')
              try {
                if (navigator.clipboard?.writeText && window.isSecureContext) await navigator.clipboard.writeText(url)
                else {
                  input.current.focus(); input.current.select()
                  if (!document.execCommand('copy')) throw Error()
                }
                if (live.current) setNotice(t('copied'))
              } catch { if (live.current) { input.current?.select(); setError(t('copyFailed')) } }
            }
            const clean = config ? `http://${config.value.host}:${config.value.port}/` : ''
            return h('section', {className:'lan-access'},
              h('style', null, css), h('h2', null, t('title')), h('p', null, t('hint')),
              config && h('label', null, t('host'), h('code', null, config.value.host)),
              h('label', null, t('port'), h('input', {type:'number',min:1024,max:65535,value:port,disabled:busy || !config?.writable,onChange:e=>setPort(e.target.value)})),
              h('p', null, t('portHint')),
              h('div', {className:'lan-buttons'},
                h('button', {type:'button',disabled:busy || !config?.writable || Number(port)===config.value.port,onClick:save}, t('save')),
                h('button', {type:'button',disabled:busy,onClick:load}, busy?t('loading'):t('reload'))),
              clean && h('label', null, t('address'), h('code', null, clean)),
              h('label', null, t('token'), h('input', {ref:input,type:'text',readOnly:true,value:url,autoComplete:'off',spellCheck:false,'data-lan-token':'true',onFocus:e=>e.target.select()})),
              h('button', {type:'button',disabled:busy || !url,onClick:copy}, t('copy')),
              notice && h('p', {role:'status',className:'lan-notice'}, notice),
              error && h('p', {role:'alert',className:'lan-error'}, error),
              h('p', null, t('local')))
          }
          scope.slots.inject('settings.section', () => scope.slots.register({
            name:'settings.section',id:'lan-access',order:42,
            label:()=>scope.locale.bind('lanAccess')('title'),locale:'lanAccess',
            inject:()=>({t:scope.locale.bind('lanAccess')}),
          }, Page))
        })
      },
    }
  },
})
