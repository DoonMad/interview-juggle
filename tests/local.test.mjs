import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

test('local startup rejects unsafe or inconsistent .env settings before launching services',
  {skip:process.platform !== 'win32'}, t => {
    const cwd = mkdtempSync(join(tmpdir(),'juggle-settings-'))
    t.after(() => rmSync(cwd,{recursive:true,force:true}))
    const env = {...process.env}
    for (const k of Object.keys(env)) if (/^(PORT$|RECRUITER_|EVE_AGENT_URL)/i.test(k)) delete env[k]
    for (const [setting, message] of [
      ['PORT=2000', /distinct ports/],
      ['RECRUITER_MODEL_PORT=99999', /distinct ports/],
      ['EVE_AGENT_URL=https://example.com', /local EVE_AGENT_URL/],
      ['RECRUITER_DB=:memory:', /shared SQLite/],
      ['RECRUITER_MODE=typo', /demo or pilot/],
      ['RECRUITER_LOCAL_MODEL=0', /LOCAL_MODEL=1/],
    ]) {
      writeFileSync(join(cwd,'.env'),setting)
      const result = spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/local.mjs',import.meta.url))],
        {cwd,env,encoding:'utf8',timeout:5000})
      assert.equal(result.status,1,setting)
      assert.match(result.stderr,message)
    }
    const script = fileURLToPath(new URL('../scripts/local.mjs',import.meta.url))
    writeFileSync(join(cwd,'.env'),'RECRUITER_LOCAL_MODEL=1\nRECRUITER_MODEL_PORT=4173')
    const check = (...flags) => spawnSync(process.execPath,[script,'--chatgpt',...flags],
      {cwd,env,encoding:'utf8',timeout:5000}).stderr
    assert.match(check(),/Install dependencies/)
    assert.match(check('--reuse-model'),/either ChatGPT/)
  })
