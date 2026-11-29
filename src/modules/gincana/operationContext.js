import { AsyncLocalStorage } from 'node:async_hooks';
export const operationContext = new AsyncLocalStorage();
export function normalizeOperationId(id) {
  if (!id) return id;
  return String(id).replace(/^message:/,'msg:');
}
export const operation = (context, apply) => operationContext.run({ ...context, legacyOperationId: context?.legacyOperationId || (context?.operationId?.startsWith('message:') ? context.operationId : undefined), operationId: normalizeOperationId(context?.operationId) }, apply);
export const interactionOperationId = id => id ? `int:${id}` : undefined;
