import { escape as e } from './shared'
export async function admin(host, base, api) {
  const config = await api('config')
  if (!config.discord) {
    host.innerHTML =
      '<h2>Discord setup</h2><p>This site runs in website-only mode. You can use every lookup here without signing in.</p><div class="actions"><a href="#home">Back to search</a><a href="./setup.txt">Self-host</a></div>'
    return
  }
  const invite =
    'https://discord.com/oauth2/authorize?' +
    new URLSearchParams({
      client_id: config.discord,
      scope: 'bot applications.commands',
      permissions: '536871936',
      integration_type: '0',
    })
  if (location.hash !== '#admin') {
    host.innerHTML = `<h2>Connect your server</h2><p>Use slash commands for lookups. Choose channels for Baro, weekly resets, and patch notes.</p><div class="actions"><a href="${invite}">Add to Discord</a><a href="${base}/auth/login">Manage servers</a><a href="./setup.txt">Self-host</a></div>`
    return
  }
  const guilds = await api('admin/guilds')
  host.innerHTML = `<label>Server<select id="guild"><option value="">Choose a server</option>${guilds.map((g) => '<option value="' + e(g.id) + '">' + e(g.name) + '</option>').join('')}</select></label><div id="settings"></div>`
  const select = host.querySelector('#guild')
  const area = host.querySelector('#settings')
  select.onchange = async () => {
    const guild = select.value
    area.replaceChildren()
    if (!guild) return
    const path = '?guild=' + guild
    try {
      const {
        channels,
        config: c,
        history,
      } = await api('admin/settings' + path)
      if (guild !== select.value) return
      const feeds = {
        baro: 'Baro arrivals',
        updates: 'PC patch notes',
        weekly: 'Weekly reset',
      }
      area.innerHTML = `<form class="editor panel">${Object.entries(feeds)
        .map(
          ([key, label]) =>
            '<label>' +
            label +
            '<select name="' +
            key +
            '"><option value="">Off</option>' +
            channels
              .map(
                (x) =>
                  '<option value="' +
                  x.id +
                  '" ' +
                  (c[key] === x.id ? 'selected' : '') +
                  '>#' +
                  e(x.name) +
                  '</option>',
              )
              .join('') +
            '</select></label>',
        )
        .join('')}
 <label>Accent<input type="color" name="color" value="${e(c.color || '#e8c387')}"></label><label><input type="checkbox" name="art" ${c.art === false ? '' : 'checked'}> Show artwork</label><label><input type="checkbox" name="compact" ${c.compact ? 'checked' : ''}> Compact view</label>
 <div id="preview"></div><div class="actions"><button>Save changes</button><button type="button" id="test">Test first enabled channel</button></div><output></output></form>
 <h2>Delivery history</h2>${history.map((h) => '<p>' + e(new Date(h.sent).toLocaleString()) + ' · ' + e(h.event) + ' · ' + e(h.state) + '</p>').join('') || '<p>No alerts sent yet.</p>'}`
      const form = area.querySelector('form')
      function preview() {
        const f = form.elements
        area.querySelector('#preview').innerHTML =
          '<div style="border-left:4px solid ' +
          f.color.value +
          ';padding:12px">' +
          (f.art.checked
            ? '<img src="./TennoCon2020BaroCropped.png" style="float:right;width:58px" alt="">'
            : '') +
          '<b>Test · Baro Ki’Teer</b><br>Larunda Relay' +
          (f.compact.checked ? '' : ' · Mercury<br>Departs in 2 days') +
          '</div>'
      }
      preview()
      form.oninput = preview
      async function save(test) {
        const out = form.querySelector('output')
        try {
          await api('admin/' + (test ? 'test' : 'settings') + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(Object.fromEntries(new FormData(form))),
          })
          out.textContent = test ? 'Test sent.' : 'Changes saved.'
        } catch (err) {
          out.textContent = err.message
        }
      }
      form.onsubmit = (ev) => {
        ev.preventDefault()
        save(false)
      }
      area.querySelector('#test').onclick = () => save(true)
    } catch (err) {
      area.textContent = err.message + ' Check that the app is installed.'
    }
  }
}
