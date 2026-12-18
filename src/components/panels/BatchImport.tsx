import { ClipboardPaste } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CONTENT_KINDS } from '../../data/contentKinds'
import { countBatchEntries, parseBatchInput } from '../../lib/batchImport'
import { usePosterStore } from '../../store/posterStore'
import { useUiStore } from '../../store/uiStore'
import type { ContentKind } from '../../types'

const PLACEHOLDERS: Partial<Record<ContentKind, string>> = {
  apps: 'Obsidian\nTypora | 写作主力\n# 效率\n飞书 | 团队文档',
  creators: '李继刚 | 公众号\n# 播客\n十字路口 | www.xiaoyuzhoufm.com',
  list: '换显示器 | 等 27 寸 5K 降价\n# 生活\n咖啡机 | 手冲还没喝明白',
  films: '沙丘 2 | 维伦纽瓦 | 声音设计值得再进一次影院\n# 补看\n悲情城市 | 侯孝贤',
  books: '百年孤独 | 马尔克斯 | 重读一遍\n# 社科\n乡土中国 | 费孝通',
  music: 'Kind of Blue | Miles Davis | 深夜写代码\n# 今年新发现\n随机存取记忆',
}

/**
 * 批量粘贴导入。
 *
 * 30 本书一本本加太慢，这里把「复制一列名字」变成一次导入：
 * 按行解析、自动匹配内置图标、`#` 分组复用或新建分类，整批只占一步撤销。
 */
export function BatchImport() {
  const doc = usePosterStore((state) => state.doc)
  const batchAddApps = usePosterStore((state) => state.batchAddApps)
  const showToast = useUiStore((state) => state.showToast)
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')

  const spec = CONTENT_KINDS[doc.kind]
  const defaultGroup = doc.categories[0]?.name ?? `新${spec.sectionLabel}`
  const { groups, issues } = useMemo(() => {
    const issues: string[] = []
    const groups = parseBatchInput(text, {
      defaultGroup,
      allowSubtitle: spec.showSubtitle,
      noteMax: spec.noteMax,
      issues,
    })
    return { groups, issues }
  }, [text, defaultGroup, spec])
  const total = countBatchEntries(groups)

  const close = () => {
    setOpen(false)
    setText('')
  }

  const submit = () => {
    if (!total || issues.length) return
    batchAddApps(groups)
    showToast(`已导入 ${total} 个${spec.entryLabel}，可 Ctrl+Z 撤销`)
    close()
  }

  return (
    <div className={open ? 'batch-open' : 'batch-trigger'}>
      {!open ? (
        <>
          <button className="btn w-full" type="button" onClick={() => setOpen(true)}>
            <ClipboardPaste size={13} />
            批量粘贴{spec.entryLabel}
          </button>
        </>
      ) : (
        <>
          <p className="panel-note">
            一行一个；「名称 | {spec.noteLabel}」两列
            {spec.showSubtitle && `，或「名称 | ${spec.subtitleLabel} | ${spec.noteLabel}」三列`}
            ；以 # 开头另起{spec.sectionLabel}。
          </p>
          <textarea
            className="text-input batch-input"
            rows={7}
            value={text}
            placeholder={PLACEHOLDERS[doc.kind] ?? '一行一个名称'}
            aria-label={`批量导入${spec.entryLabel}`}
            onChange={(event) => setText(event.target.value)}
          />
          {!!issues.length && (
            <p role="alert" className="panel-warning">
              请先修正 {issues.length} 处问题。{issues.slice(0, 4).join('，')}
            </p>
          )}
          <div className="batch-actions">
            <span className="panel-note">
              {total} 个{spec.entryLabel} · {groups.length} 个{spec.sectionLabel}
            </span>
            <button className="btn" type="button" onClick={close}>
              取消
            </button>
            <button
              className="btn btn-primary"
              type="button"
              disabled={!total || issues.length > 0}
              onClick={submit}
            >
              导入
            </button>
          </div>
        </>
      )}
    </div>
  )
}
