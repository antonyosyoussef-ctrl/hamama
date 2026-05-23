export function areLocalQueuesDisabled(): boolean {
  return process.env['LOCAL_DISABLE_QUEUES'] === 'true'
}