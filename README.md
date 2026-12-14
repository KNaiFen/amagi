# Amagi

供 karin-plugin-kkk 内部使用的抖音、B 站、快手和小红书解析库。

- 构建：`pnpm run build`
- 类型检查：`pnpm run typecheck`
- 测试：`pnpm test`

小红书 `fetchNoteComments` 和 `fetchSubComments` 默认只取一页。提供 `number` 可按目标条数翻页；后续页失败时返回已经取得的评论和最后成功页的游标。`fetchSubComments` 另需传入 `root_comment_id`。
