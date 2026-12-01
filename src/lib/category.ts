import type { Category } from '../types'

/**
 * 判断一个分类是不是「信息站」。
 *
 * 名录模板会把这类分类渲染成底部信息站列表（名称 + 网址），内容面板也会把
 * 「备注」字段改名成「网址」。判断依据有两条，任一命中即可：
 *  1. 分类 id 以 `sites` 结尾（内置名录里的 `ai-sites`）；
 *  2. 用户自己新建分类时，名字里带「信息站 / 网站 / 网址」。
 *
 * 这个判断原先在 `ContentPanel` 与 `Index` 里各写了一份正则，改一处忘一处
 * 就会出现「面板显示备注、海报显示网址」的错位，因此集中到这里。
 */
export function isSiteCategory(category: Pick<Category, 'id' | 'name'>): boolean {
  return category.id.endsWith('sites') || /信息站|网站|网址/.test(category.name)
}
