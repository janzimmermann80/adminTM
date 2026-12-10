export function applyCtx(text: string, ctx: Record<string, string>) {
  let result = text
  for (const [key, value] of Object.entries(ctx)) result = result.split(`<+${key}+>`).join(value)
  return result
}

export function withRecipientContext(ctx: Record<string, string>, importance?: number | null) {
  return {
    ...ctx,
    acc_name: (importance != null && importance !== 0 ? ctx[`name${importance}`] : '') ?? '',
    acc_sex: (importance != null && importance !== 0 ? ctx[`sex${importance}`] : '') ?? '',
  }
}
