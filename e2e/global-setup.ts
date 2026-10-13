import { execFileSync } from 'node:child_process'
import path from 'node:path'

/** 테스트 시작 전 데이터·이력을 시드 기준으로 초기화한다. */
export default function globalSetup() {
  const root = path.join(__dirname, '..')
  const python = path.join(root, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  const out = execFileSync(python, ['-m', 'app.seed', '--reset'], {
    cwd: path.join(root, 'backend'),
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    encoding: 'utf-8',
  })
  process.stdout.write(out)
}
