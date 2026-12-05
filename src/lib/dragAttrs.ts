import type { CategoryView } from '../types'

/**
 * 预览拖拽用的数据标记。
 *
 * 模板只负责把条目坐标写到 DOM 上，指针手势、落点判断与 store 更新都交给
 * `PreviewDrag` 统一处理——否则每套模板都要各写一遍拖拽逻辑。
 */
export function appDragAttrs(
  categoryId: string,
  app: CategoryView['apps'][number],
  index: number,
) {
  return {
    'data-app-id': app.id,
    'data-app-category': categoryId,
    'data-app-index': index,
    'data-app-name': app.name,
  }
}

/** 分类容器上的落点标记：拖到空白处时追加到该分类末尾。 */
export function categoryDragAttrs(categoryId: string) {
  return { 'data-category-id': categoryId }
}
